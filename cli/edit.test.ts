import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync, chmodSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { serveEditor } from './edit.mjs';
import { versionsFor } from './editVersions.mjs';
import { newTalk } from './new.mjs';
import { emptyPage } from './page.mjs';
import { openStore } from './store.mjs';
import { findTalk } from './talk.mjs';

const home = mkdtempSync(join(tmpdir(), 'ski-edit-'));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const START = ':: scene One\r\nHello\r\n';
const folderWith = (name: string, text: string | Buffer = START) => {
  mkdirSync(join(home, name), { recursive: true });
  writeFileSync(join(home, name, 'talk.md'), text);
  return join(home, name);
};
const storeAt = (folder: string) => openStore(findTalk(folder, { cwd: home }));

test('saves only over the version it started from', () => {
  const folder = folderWith('save');
  const store = storeAt(folder);
  const { text, version } = store.read();
  assert.equal(text, START);
  const saved = store.write('New', version);
  assert.ok(saved.ok);
  assert.equal(readFileSync(join(folder, 'talk.md'), 'utf8'), 'New');
  writeFileSync(join(folder, 'talk.md'), 'Someone else');
  assert.deepEqual(store.write('Mine', saved.version), { ok: false, ...store.read() });
  assert.equal(readFileSync(join(folder, 'talk.md'), 'utf8'), 'Someone else');
  rmSync(join(folder, 'talk.md'));
  assert.deepEqual(store.write('Mine', saved.version), { ok: false, text: null, version: null });
  assert.ok(store.write('Mine', null).ok, 'and a file that is gone can be put back');
});

test('saving keeps the permissions, leaves nothing behind, and writes nothing when nothing changed', () => {
  const folder = folderWith('tidy');
  chmodSync(join(folder, 'talk.md'), 0o640);
  const store = storeAt(folder);
  const before = statSync(join(folder, 'talk.md')).mtimeMs;
  assert.ok(store.write(START, store.read().version).ok);
  assert.equal(statSync(join(folder, 'talk.md')).mtimeMs, before);
  store.write('x', store.read().version);
  assert.equal(statSync(join(folder, 'talk.md')).mode & 0o777, 0o640);
  assert.deepEqual(readdirSync(folder), ['talk.md']);
});

test('every byte comes back, and a file that isn’t UTF-8 is refused', () => {
  const odd = '\uFEFF:: scene é\r\n\u0000 \u2028 🎿\rx';
  const store = storeAt(folderWith('odd', odd));
  assert.equal(store.read().text, odd);
  assert.throws(() => storeAt(folderWith('latin', Buffer.from([0x63, 0x61, 0x66, 0xe9]))).read(), /UTF-8/);
});

test('a talk file that leads out of its folder is refused', () => {
  writeFileSync(join(home, 'outside.md'), 'secret');
  mkdirSync(join(home, 'linked'));
  symlinkSync(join(home, 'outside.md'), join(home, 'linked', 'talk.md'));
  assert.throws(() => storeAt(join(home, 'linked')), /outside/);
  const folder = folderWith('linked-images');
  mkdirSync(join(home, 'elsewhere'));
  symlinkSync(join(home, 'elsewhere'), join(folder, 'images'));
  assert.throws(() => storeAt(folder).addPicture('a.png', PNG), /outside/);
  assert.deepEqual(readdirSync(join(home, 'elsewhere')), []);
});

test('pictures get a safe, new name', () => {
  const folder = folderWith('pictures');
  const store = storeAt(folder);
  assert.equal(store.addPicture('My Cat (1).PNG', PNG), 'images/my-cat-1.png');
  assert.equal(store.addPicture('my cat 1.png', PNG), 'images/my-cat-1.png', 'the same picture is kept once');
  assert.equal(store.addPicture('my cat 1.png', Buffer.concat([PNG, Buffer.from('x')])), 'images/my-cat-1-2.png');
  assert.equal(store.addPicture('../../evil.sh', PNG), 'images/evil.png', 'its kind comes from what is in it');
  assert.equal(store.addPicture('a.svg', Buffer.from('<?xml version="1.0"?>\n<svg xmlns="x"/>')), 'images/a.svg');
  assert.throws(() => store.addPicture('a.png', Buffer.from('#!/bin/sh')), /isn’t a picture/);
});

// ---------------------------------------------------------------- The server

const folder = folderWith('served');
writeFileSync(join(folder, 'secret.txt'), 'no');
const page = emptyPage({ js: '', css: '' });
const server = await serveEditor(findTalk(folder, { cwd: home }), { editor: page, talk: async () => page }, 0);
after(() => server.close());
const { port } = server.address() as AddressInfo;
const own = `http://127.0.0.1:${port}`;
const ask = (method: string, path: string, { body, headers = {} }: { body?: string | Buffer; headers?: Record<string, string> } = {}) =>
  new Promise<{ code: number; text: string; headers: Record<string, unknown> }>((done, failed) => {
    const sent = request({ host: '127.0.0.1', port, path, method, headers }, (reply) => {
      let text = '';
      reply.on('data', (part) => (text += part)).on('end', () => done({ code: reply.statusCode!, text, headers: reply.headers }));
    });
    sent.on('error', failed);
    sent.end(body);
  });
const state = async () => JSON.parse((await ask('GET', '/edit/state', { headers: { 'sec-fetch-site': 'same-origin' } })).text);
const { token } = await state();
const mine = { origin: own, 'sec-fetch-site': 'same-origin', 'x-ski-token': token, 'content-type': 'application/json' };

test('versions are only there for a talk in a repository', async () => {
  assert.equal((await ask('GET', '/edit/versions', { headers: mine })).code, 404);
  assert.equal((await ask('POST', '/edit/versions/save', { headers: mine, body: '{"message":""}' })).code, 405);
  assert.equal((await ask('GET', `/version/${'a'.repeat(40)}/`)).code, 404);
});

test('versions, and what a project adds to them', async () => {
  const root = join(home, 'project');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const at = folderWith('project/talks/plants', ':: scene Plants\nOne');
  git('init', '-q', '-b', 'main');
  writeFileSync(join(root, 'package.json'), JSON.stringify({ ski: { editor: './extra.mjs' } }));
  writeFileSync(join(root, 'extra.mjs'), `export const author = { name: 'Someone', email: 'someone@example.com' };
export default (talk, versions) => ({ title: 'The team', state: async () => ({ says: [versions.prefix], actions: [] }), run: async (id, answer) => ({ says: id + answer.seal + answer.field }) });`);
  const talk = findTalk(at, { cwd: root });
  const here = await serveEditor(talk, { editor: page, talk: async () => page }, 0, (await versionsFor(talk))!);
  after(() => here.close());
  const place = `http://127.0.0.1:${(here.address() as AddressInfo).port}`;
  const get = (path: string) => fetch(place + path, { headers: { origin: place } });
  const { token: key } = await (await get('/edit/state')).json();
  const post = (path: string, body: object, token = key) => fetch(place + path, { method: 'POST', headers: { origin: place, 'x-ski-token': token }, body: JSON.stringify(body) });

  assert.equal((await post('/edit/versions/save', { message: 'x' }, 'wrong')).status, 403);
  assert.equal((await fetch(`${place}/edit/versions`, { headers: { origin: 'http://elsewhere.example' } })).status, 403);
  assert.equal((await post('/edit/versions/save', {})).status, 400);
  assert.equal((await (await post('/edit/versions/save', { message: 'First' })).json()).saved.files, 1);
  assert.equal(git('log', '--format=%s %ae'), 'First someone@example.com');
  assert.equal(git('ls-files'), 'talks/plants/talk.md');
  writeFileSync(join(at, 'talk.md'), ':: scene Plants\nTwo </script>');
  const now = await (await get('/edit/versions')).json();
  assert.deepEqual([now.branch, now.host, now.versions.length, now.files], ['main', 'The team', 1, [{ path: 'talk.md', how: 'changed' }]]);

  // An earlier version is a talk's page, where no script in a slide can run.
  const old = await get(`/version/${now.versions[0].id}/`);
  assert.match(await old.text(), /Plants\\nOne/);
  assert.match(old.headers.get('content-security-policy')!, /^script-src 'nonce-/);
  assert.equal((await get(`/version/${now.versions[0].id}/talk.md`)).status, 404);
  assert.equal((await post('/edit/versions/back', { id: now.versions[0].id })).status, 200);
  assert.equal(readFileSync(join(at, 'talk.md'), 'utf8'), ':: scene Plants\nOne');

  assert.deepEqual(await (await get('/edit/host')).json(), { says: ['talks/plants/'], actions: [] });
  assert.deepEqual(await (await post('/edit/host', { id: 'a', seal: 'b', field: 'c' })).json(), { says: 'abc' });
});

test('a project file that is broken turns versions off, instead of using the wrong name', async () => {
  const at = folderWith('broken/talks/plants');
  const root = join(home, 'broken');
  execFileSync('git', ['init', '-q'], { cwd: root });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ ski: { editor: './extra.mjs' } }));
  writeFileSync(join(root, 'extra.mjs'), 'export const author = ;');
  await assert.rejects(versionsFor(findTalk(at, { cwd: root })));
});

test('the page may read and save the talk', async () => {
  const { text, version } = await state();
  assert.equal(text, START);
  const saved = await ask('PUT', '/edit/text', { headers: mine, body: JSON.stringify({ text: ':: scene Two', base: version }) });
  assert.equal(saved.code, 200);
  assert.equal(readFileSync(join(folder, 'talk.md'), 'utf8'), ':: scene Two');
  const late = await ask('PUT', '/edit/text', { headers: mine, body: JSON.stringify({ text: 'x', base: version }) });
  assert.equal(late.code, 409);
  assert.equal(JSON.parse(late.text).text, ':: scene Two');
  assert.equal(JSON.parse((await ask('GET', `/edit/state?version=${JSON.parse(saved.text).version}`)).text).text, undefined, 'the text is only sent when it changed');
});

test('another website, or another page on this computer, can do nothing', async () => {
  const before = readFileSync(join(folder, 'talk.md'), 'utf8');
  const body = JSON.stringify({ text: 'hacked', base: (await state()).version });
  const tries: Record<string, string>[] = [
    { ...mine, origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' },
    { ...mine, origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'same-site' },
    { ...mine, origin: 'null' },
    { ...mine, host: 'evil.example' },
    { ...mine, 'x-ski-token': 'wrong' },
    { 'x-ski-token': token },
    { origin: own, 'sec-fetch-site': 'same-origin' },
  ];
  for (const headers of tries) {
    for (const [method, path] of [['PUT', '/edit/text'], ['POST', '/edit/picture?name=a.png'], ['POST', '/edit/run'], ['POST', '/edit/pack']]) assert.equal((await ask(method, path, { headers, body })).code, 403, JSON.stringify([path, headers]));
  }
  for (const headers of tries.slice(0, 4)) assert.equal((await ask('GET', '/edit/state', { headers })).code, 403);
  const asked = await ask('OPTIONS', '/edit/text', { headers: { origin: 'https://evil.example', 'access-control-request-method': 'PUT' } });
  assert.notEqual(asked.code, 200);
  for (const reply of [asked, await ask('GET', '/edit'), await ask('GET', '/')]) assert.equal(reply.headers['access-control-allow-origin'], undefined);
  assert.equal(readFileSync(join(folder, 'talk.md'), 'utf8'), before);
});

test('its pages can’t be put in a frame, and scripts in a talk don’t run in the editor', async () => {
  // The talk's windows are on the same address, so they get the same rule.
  for (const page of ['/edit', '/']) {
    const { headers } = await ask('GET', page);
    const policy = String(headers['content-security-policy']);
    assert.match(policy, /frame-ancestors 'none'/, page);
    assert.match(policy, /script-src 'nonce-[\w+/=]+';/, page);
  }
});

test('a broken request or a huge one is refused and the server carries on', async () => {
  assert.equal((await ask('PUT', '/edit/text', { headers: mine, body: '{' })).code, 400);
  assert.equal((await ask('PUT', '/edit/text', { headers: mine, body: '{"text":5}' })).code, 400);
  assert.equal((await ask('PUT', '/edit/text', { headers: { ...mine, 'content-length': '999999999' }, body: '' }).catch(() => ({ code: 413 }))).code, 413);
  assert.equal((await ask('DELETE', '/edit/text', { headers: mine })).code, 405);
  assert.equal((await ask('GET', '/secret.txt')).code, 404);
  assert.equal((await ask('GET', '/edit')).code, 200);
});

test('a dropped picture is saved and can be shown', async () => {
  const reply = await ask('POST', '/edit/picture?name=Cat.png', { headers: { ...mine, 'content-type': 'application/octet-stream' }, body: PNG });
  assert.deepEqual(JSON.parse(reply.text), { address: 'images/cat.png' });
  assert.equal((await ask('GET', '/images/cat.png')).code, 200);
  assert.equal((await ask('POST', '/edit/picture?name=x', { headers: mine, body: 'words' })).code, 400);
});

test('the editor still answers when the file is gone', async () => {
  const file = join(folder, 'talk.md');
  const text = readFileSync(file, 'utf8');
  rmSync(file);
  const now = await state();
  assert.deepEqual([now.text, now.version], [null, null]);
  assert.equal((await ask('GET', '/edit')).code, 200);
  assert.equal((await ask('PUT', '/edit/text', { headers: mine, body: JSON.stringify({ text, base: null }) })).code, 200);
  assert.equal(readFileSync(file, 'utf8'), text);
});

test('each press of Present is a talk of its own', async () => {
  const idOf = async () => JSON.parse((await ask('GET', '/')).text.match(/id="ski-talk">([\s\S]*?)<\/script>/)![1]).id;
  const first = await idOf();
  const { id } = JSON.parse((await ask('POST', '/edit/run', { headers: mine })).text);
  assert.equal(await idOf(), id);
  assert.notEqual(id, first);
});

test('an offline copy goes in a new folder, without the notes when asked', async () => {
  writeFileSync(join(folder, 'talk.md'), ':: scene One\n![c](images/cat.png)\n![w](https://example.com/a.png)\n:: say\nSecret');
  const body = JSON.stringify({ text: ':: scene One\n![c](images/cat.png)\n![w](https://example.com/a.png)' });
  const reply = JSON.parse((await ask('POST', '/edit/pack', { headers: mine, body })).text);
  assert.deepEqual(reply, { folder: 'offline-copy', missing: ['https://example.com/a.png'] });
  assert.doesNotMatch(readFileSync(join(folder, 'offline-copy/index.html'), 'utf8'), /Secret/);
  assert.doesNotMatch(readFileSync(join(folder, 'offline-copy/READ ME.txt'), 'utf8'), /notes are in here/);
  assert.ok(existsSync(join(folder, 'offline-copy/images/cat.png')));
  assert.equal(JSON.parse((await ask('POST', '/edit/pack', { headers: mine, body })).text).folder, 'offline-copy-2');
  assert.match(readFileSync(join(folder, 'talk.md'), 'utf8'), /Secret/);
});

test('ski new makes a talk that has nothing to fix, and never writes over one', async () => {
  const { parseDeck } = await import('../src/format');
  const { cues } = await import('../themes/alpenglow/cues');
  const made = newTalk('my first talk', home);
  const text = readFileSync(join(made, 'talk.md'), 'utf8');
  const deck = parseDeck(text, { cues });
  assert.deepEqual(deck.problems, []);
  assert.ok(deck.scenes.length >= 4 && deck.time);
  assert.equal(deck.scenes[0].title, 'My first talk');
  assert.throws(() => newTalk('my first talk', home), /already/);
  assert.throws(() => newTalk('  ', home), /name/);
});
