import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { runInNewContext } from 'node:vm';
import type { Engine } from '../src/format/code/colours';
import { editorPage, talkPage } from './bundle.mjs';
import { pack } from './pack.mjs';
import { castOf, demosIn, emptyPage, fillPage, languagesOf, movePictures, picturesIn, withLanguages } from './page.mjs';
import { serve } from './serve.mjs';
import { findTalk, pageFor } from './talk.mjs';
import { zip } from './zip.mjs';

const home = mkdtempSync(join(tmpdir(), 'ski-'));
const talkFolder = (name: string, files: Record<string, string>) => {
  const folder = join(home, name);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(join(folder, file, '..'), { recursive: true });
    writeFileSync(join(folder, file), text);
  }
  return folder;
};
const PIECE = JSON.stringify({ name: 'list', title: 'List', alt: 'A list', width: 4, height: 3 });
const TEXT = ':: time 5\n:: scene Hello\n![a](/images/a.png) ![b](images/b.png)\n\n:: demo list live\n\n:: say\nSay </script> this';
const page = emptyPage({ js: 'run("</script>")', css: '' });
const dataOf = (html: string) => JSON.parse(html.match(/id="ski-talk">([\s\S]*?)<\/script>/)![1]);

const folder = talkFolder('one', {
  'talk.md': TEXT, 'talk.json': '{"title":"My talk","id":"mine"}', 'secret.txt': 'no', '.env': 'KEY=1', 'images/a.png': 'AAAA', 'images/b.png': '0123456789',
  'artifacts/list/artifact.json': PIECE, 'artifacts/list/still.png': 'S', 'artifacts/list/clip.mp4': 'C', 'artifacts/other/artifact.json': PIECE.replace('list', 'other'),
});

test('text in the page can’t break out of it', () => {
  const html = fillPage(page, { id: 'x', title: '$& $1', text: TEXT, artifacts: '.', pieces: [] });
  assert.equal(html.match(/<\/script>/g)?.length, 3);
  assert.equal(dataOf(html).text, TEXT);
  assert.equal(dataOf(html).title, '$& $1');
  assert.equal(dataOf(fillPage(html, { id: 'y', title: 't', text: 'new', artifacts: '.', pieces: [] })).text, 'new');
});

test('a page carries the languages of its talk, and nothing in them can end the script early', async () => {
  const { languageScript } = await import('./bundle.mjs');
  const code = await languageScript(['kotlin', 'xml']);
  // Those two together would hide the end of the script from a browser.
  assert.ok(code.js.includes('<!--'));
  const html = withLanguages(page, code);
  assert.deepEqual(languagesOf(html), ['kotlin', 'xml']);
  assert.ok(!html.includes('<!--'));
  assert.equal(html.match(/<\/script>/g)?.length, 3);
  assert.ok(html.indexOf('id="ski-code"') < html.indexOf('run('));
  const colours = (js: string) => (runInNewContext(`${js}; skiCode`) as Engine).colours('<!-- a --><b/>', 'xml');
  assert.deepEqual([...colours(html.match(/<script id="ski-code"[^>]*>([\s\S]*?)<\/script>/)![1])!], [...colours(code.js)!]);
  assert.equal(colours(code.js)![0], 'note');
  // Pages from before Ski had them, and talks without code.
  assert.equal(withLanguages('<p>old</p>', code), '<p>old</p>');
  assert.equal(languagesOf('<p>old</p>'), undefined);
  assert.equal((await languageScript([])).js, '');
});

test('the page of a talk gets the languages its text has now', async () => {
  const talk = findTalk(folder);
  assert.deepEqual(languagesOf(await pageFor(talk, ':: scene A\nhi')), []);
  const html = await pageFor(talk, ':: scene A\n```kt\nval a = 1\n```');
  assert.deepEqual(languagesOf(html), ['kotlin']);
  assert.ok(html.includes('typealias') && !html.includes('AUTO_INCREMENT'));
  assert.deepEqual(languagesOf(await pageFor(talk, ':: scene A\n```mysql\nSELECT 1\n```')), ['mysql']);
});

test('the code runs before there is anything to draw', () => {
  const [data, code, body] = ['id="ski-talk"', 'run(', '<body>'].map((part) => page.indexOf(part));
  assert.ok(data < code && code < body);
});

test('finds pictures, however they are written, but not the ones in code', () => {
  const text = '![a](one.png "Title") ![b][ref]\n\n<img alt="x" src="two.png">\n\n```\n![no](code.png)\n```\n\n[ref]: three.png';
  assert.deepEqual(picturesIn(text).sort(), ['one.png', 'three.png', 'two.png']);
  assert.equal(movePictures('![a](x/a.png) ![b](x/a.png?b)', new Map([['x/a.png', '1'], ['x/a.png?b', '2']])), '![a](1) ![b](2)');
});

test('finds demos', () => assert.deepEqual(demosIn(':: demo One live\n::demo two\n:: demo one'), ['one', 'two']));

test('finds a talk by folder or file, and says what is wrong', () => {
  assert.equal(findTalk(folder).id, 'mine');
  assert.equal(findTalk(join(folder, 'talk.md')).read().title, 'My talk');
  const single = talkFolder('single', { 'anything.md': ':: scene First words\nHi', 'README.md': 'x' });
  assert.equal(findTalk(single).read().title, 'First words');
  assert.throws(() => findTalk(join(home, 'nowhere')), /There is nothing at/);
  assert.throws(() => findTalk(talkFolder('two', { 'a.md': '', 'b.md': '' })), /2 text files/);
  assert.throws(() => findTalk(talkFolder('none', { 'a.txt': '' })), /has no talk\.md/);
});

test('the code comes from a flag, then the talk, then the page beside it, then the project', () => {
  const project = talkFolder('project', { 'package.json': '{"ski":{"theme":"./look","artifacts":"pieces"}}', 'pieces/x/artifact.json': PIECE });
  const plain = talkFolder('plain', { 'talk.md': 'x' });
  assert.equal(findTalk(plain, { cwd: project }).code.theme, './look');
  assert.equal(findTalk(plain, { cwd: project }).pieces().length, 1);
  const packed = talkFolder('packed', { 'talk.md': 'x', 'index.html': page });
  assert.ok(findTalk(packed, { cwd: project }).code.packed);
  assert.equal(findTalk(packed, { cwd: project, theme: 'other' }).code.theme, 'other');
  writeFileSync(join(packed, 'talk.json'), '{"theme":"./own"}');
  assert.equal(findTalk(packed, { cwd: project }).code.theme, './own');
});

const server = await serve(findTalk(folder, { cwd: home }), page, 0);
after(() => server.close());
const { port, address } = server.address() as AddressInfo;
const get = (path: string, headers: Record<string, string> = {}) =>
  new Promise<{ code: number; text: string; type: string }>((done) => {
    request({ host: '127.0.0.1', port, path, headers }, (reply) => {
      let text = '';
      reply.on('data', (part) => (text += part)).on('end', () => done({ code: reply.statusCode!, text, type: String(reply.headers['content-type']) }));
    }).end();
  });

test('listens on this computer only', async () => {
  assert.equal(address, '127.0.0.1');
  assert.equal((await get('/', { host: 'evil.example' })).code, 403);
});

test('serves the talk, its pictures and its demos', async () => {
  const { text } = await get('/?slides');
  assert.deepEqual({ ...dataOf(text), pieces: dataOf(text).pieces.length }, { id: 'mine', title: 'My talk', text: TEXT, artifacts: '/artifacts', pieces: 2 });
  assert.deepEqual(await get('/images/a.png'), { code: 200, text: 'AAAA', type: 'image/png' });
  assert.equal((await get('/artifacts/list/clip.mp4')).type, 'video/mp4');
});

test('a video can be read in pieces', async () => {
  assert.deepEqual(await get('/images/b.png', { range: 'bytes=2-4' }), { code: 206, text: '234', type: 'image/png' });
  assert.equal((await get('/images/b.png', { range: 'bytes=-3' })).text, '789');
  assert.equal((await get('/images/b.png', { range: 'bytes=99-' })).code, 416);
});

test('nothing else on the computer can be read', async () => {
  symlinkSync('/etc/hosts', join(folder, 'images/link.png'));
  for (const path of ['/.env', '/secret.txt', '/images', '/images/link.png', '/../two/a.md', '/%2e%2e/two/a.md', '/images/..%2f..%2ftwo%2fa.md', '/artifacts/../talk.json', '/talk.md', '/artifacts/..%2ftalk.md', '/%00']) {
    assert.equal((await get(path)).code, 404, path);
  }
  assert.equal((await get('/%')).code, 400);
});

test('packs a folder that needs nothing else', async () => {
  const out = join(home, 'out');
  assert.deepEqual(await pack(findTalk(folder), page, out), []);
  const data = dataOf(readFileSync(join(out, 'index.html'), 'utf8'));
  assert.equal(data.text, TEXT.replace('/images/a.png', 'images/a.png'));
  assert.equal(data.artifacts, './artifacts');
  assert.deepEqual(data.pieces.map((piece: { name: string }) => piece.name), ['list'], 'only the demos it uses');
  for (const file of ['talk.md', 'images/a.png', 'images/b.png', 'artifacts/list/clip.mp4', 'artifacts/list/still.png', 'READ ME.txt']) assert.ok(existsSync(join(out, file)), file);
  assert.equal(findTalk(out).id, 'mine', 'so both copies share a place and a clock');
  await assert.rejects(pack(findTalk(folder), page, out), /already has something/);
  assert.deepEqual(await pack(findTalk(out), page, out), [], 'and it can be packed again in place');
});

test('a demo without a clip is packed without one, and nothing is missing', async () => {
  const stills = talkFolder('stills', { 'talk.md': ':: scene Hi\n:: demo list', 'artifacts/list/still.png': 'S', 'artifacts/list/artifact.json': JSON.stringify({ ...JSON.parse(PIECE), video: { available: false, chosen: false } }) });
  const out = join(home, 'stills-out');
  assert.deepEqual(await pack(findTalk(stills), page, out), []);
  assert.ok(!existsSync(join(out, 'artifacts/list/clip.mp4')));
});

test('the page has all its code, styles and fonts inside', async () => {
  const theme = talkFolder('theme', { 'index.ts': 'export default { name: "t", accents: ["rebeccapurple"] }', 'theme.css': '@font-face { font-family: A; src: url(./a.woff2) } .mine { color: red }', 'a.woff2': 'font' });
  const html = await talkPage({ theme });
  assert.match(html, /rebeccapurple/);
  assert.match(html, /\.mine\{/);
  assert.match(html, /url\("?data:font\/woff2/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+stylesheet|@import/);
});

test('a look beside a talk can start from Ski’s own, with no packages installed', async () => {
  const theme = talkFolder('my-look', {
    'index.js': "import { useState } from 'react';\nimport { alpenglow } from 'ski-html/alpenglow';\nexport default { ...alpenglow, name: 'mine', useState };",
    'talk.css': "@import 'ski-html/alpenglow/talk.css';\n.mine { color: red }",
  });
  const html = await talkPage({ theme });
  assert.match(html, /\.mine\{/);
  assert.match(html, /--sunguch-coat/);
  assert.equal(html.match(/react\.transitional\.element/g)?.length, (await talkPage()).match(/react\.transitional\.element/g)?.length, 'one React, not two');
});

test('a character chosen in the text comes with its code and styles, in any theme', async () => {
  const project = talkFolder('cast', {
    'package.json': JSON.stringify({ ski: { theme: 'plain', characters: { fox: { from: './fox', words: ['hat'] } } } }),
    'fox/index.js': "export default { id: 'fox', name: 'Fox', Component: () => 'a fox called Rowan', shows: () => true };", 'fox/character.css': '.fox-tail { color: red }',
    'talk/talk.md': ':: character fox\n:: scene A\nHi', 'other/talk.md': ':: theme ski\n:: scene A\nHi',
  });
  const html = await pageFor(findTalk(join(project, 'talk'), { cwd: project }));
  assert.deepEqual(castOf(html), ['fox']);
  assert.match(html, /a fox called Rowan/);
  assert.match(html, /\.fox-tail\{/);
  const usual = await pageFor(findTalk(join(project, 'other'), { cwd: project }));
  assert.deepEqual(castOf(usual), []);
  assert.doesNotMatch(usual, /Rowan|fox-tail/);
  // A page packed beside the talk is used again only while it has the right character.
  writeFileSync(join(project, 'talk/index.html'), html);
  const talk = findTalk(join(project, 'talk'), { cwd: project });
  assert.equal(await pageFor(talk), html);
  writeFileSync(join(project, 'talk/talk.md'), ':: character sunguch\n:: scene A\nHi');
  assert.deepEqual(castOf(await pageFor(findTalk(join(project, 'talk'), { cwd: project }))), ['sunguch']);
  // Two who meet on one slide are both in the page, whoever is named first.
  writeFileSync(join(project, 'talk/talk.md'), ':: scene A\n:: character sunguch, fox\nHi');
  const both = await pageFor(findTalk(join(project, 'talk'), { cwd: project }));
  assert.deepEqual(castOf(both), ['fox', 'sunguch']);
  assert.match(both, /a fox called Rowan/);
  assert.match(both, /--sunguch-coat/);
});

test('a character nobody here has leaves Sunguch, and the page says nothing about it', async () => {
  const alone = talkFolder('alone', { 'talk.md': ':: character rowan\n:: scene A\nHi' });
  const html = await pageFor(findTalk(alone, { cwd: alone }));
  assert.deepEqual(castOf(html), []);
  assert.match(html, /--sunguch-coat/);
  assert.doesNotMatch(html, /rowan/i);
});

test('other programs can open the zip', () => {
  const file = join(home, 'a.zip');
  writeFileSync(file, Buffer.concat(zip([{ name: 'talk/a.txt', data: 'héllo' }, { name: 'talk/é.bin', data: new Uint8Array(1000) }])));
  assert.match(execFileSync('unzip', ['-t', file], { encoding: 'utf8' }), /No errors detected/);
  assert.equal(execFileSync('unzip', ['-p', file, 'talk/a.txt'], { encoding: 'utf8' }), 'héllo');
});

test('a look made from Ski (classic) comes after it on the page and changes only itself', async () => {
  const look = (id: string, colour: string) => talkFolder(id, {
    'index.js': `import { alpenglow } from 'ski-html/alpenglow';\nimport 'ski-html/alpenglow/talk.css';\nexport default { ...alpenglow, id: '${id}', base: 'ski', name: '${id}' };`,
    'theme.css': `[data-ski-look='${id}'] { --alp-tail: ${colour}; }`,
  });
  const themes = { ski: { from: 'alpenglow' }, pink: { from: look('pink', '#d6336c') }, teal: { from: look('teal', '#0d4f4f') } };
  const css = (await editorPage({ theme: look('blue', '#123456'), themes })).match(/<style>([\s\S]*?)<\/style>/)![1];
  const at = (part: RegExp) => css.search(part);
  assert.equal(css.match(/--alp-tail:\s*#e0521b/g)?.length, 1, 'classic is there once');
  const last = css.lastIndexOf('[data-ski-theme=ski]');
  for (const [id, colour] of [['blue', '#123456'], ['pink', '#d6336c'], ['teal', '#0d4f4f']]) assert.ok(at(new RegExp(`\\[data-ski-look=${id}\\]\\{--alp-tail:\\s*${colour}\\}`)) > last, id);
});
