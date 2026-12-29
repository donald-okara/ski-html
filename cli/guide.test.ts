import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findBrowser } from './browser.mjs';
import { GUIDE, manualText } from './bundle.mjs';
import { editorPageFor, findTalk } from './talk.mjs';

// Does what the guide to themes says, in order, with the real command. If a line in the
// guide stops being true, this fails at that line.

const ski = fileURLToPath(new URL('../', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'ski-guide-'));
after(() => rmSync(home, { recursive: true, force: true }));
const at = (path: string) => join(home, path);
const guide = readFileSync(GUIDE, 'utf8');
const type = (line: string) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(ski, 'cli/ski.mjs'), ...line.split(' ').slice(1)], { cwd: home, encoding: 'utf8' });
  return { status, said: stdout + stderr };
};

/** Changes lines in one half of theme.css, as somebody with a text editor would. */
const change = (half: 'light' | 'dark', lines: string) => {
  const css = readFileSync(at('my-look/theme.css'), 'utf8');
  const middle = css.indexOf(' Dark slides ');
  assert.ok(middle > 0);
  const parts = { light: css.slice(0, middle), dark: css.slice(middle) };
  for (const line of lines.trim().split('\n')) {
    const old = new RegExp(`${line.split(':')[0]}: [^;]*;`);
    assert.match(parts[half], old, `the starter has no ${line.split(':')[0]} for ${half} slides`);
    parts[half] = parts[half].replace(old, () => line);
  }
  writeFileSync(at('my-look/theme.css'), parts.light + parts.dark);
};

const sections = guide.split(/^## /m).slice(1).map((text) => ({ title: text.split('\n')[0], blocks: [...text.matchAll(/^```(\w+)(?: (\S+))?\n([\s\S]*?)^```$/gm)].map(([, lang, about, code]) => ({ lang, about, code })) }));

const follow = async (title: string, commands: (line: string, result: ReturnType<typeof type>) => void) => {
  const section = sections.find((one) => one.title === title);
  assert.ok(section, title);
  for (const { lang, about, code } of section.blocks) {
    if (lang === 'sh') {
      for (const line of code.trim().split('\n')) {
        if (line.startsWith('ski edit ')) {
          const [, , talk, flag, theme] = line.split(' ');
          assert.ok(!flag || flag === '--theme');
          assert.match(await editorPageFor(findTalk(talk, { cwd: home, theme })), /id="ski-talk"/, line);
        } else if (line.startsWith('ski pictures ') && !findBrowser()) continue;
        else commands(line, type(line));
      }
    } else if (about === 'light' || about === 'dark') change(about, code);
    else if (about === 'add') {
      if (code.includes('./fonts/')) {
        mkdirSync(at('my-look/fonts'));
        copyFileSync(join(ski, 'themes/alpenglow/fonts/onest-latin.woff2'), at(`my-look/${code.match(/\.\/(fonts\/[\w-]+\.woff2)/)![1]}`));
        writeFileSync(at('my-look/fonts/OFL.txt'), 'the licence');
      }
      appendFileSync(at('my-look/theme.css'), `\n${code}`);
    } else if (about) {
      mkdirSync(dirname(at(about)), { recursive: true });
      // "Rename index.js to index.jsx"
      if (about.endsWith('index.jsx')) rmSync(at(about.replace('.jsx', '.js')), { force: true });
      writeFileSync(at(about), code);
    } else assert.ok(lang === 'text' || (lang === 'css' && !code.trim().includes('\n')), `nothing tries this: ${code}`);
  }
};
const works = (line: string, { status, said }: ReturnType<typeof type>) => {
  assert.equal(status, 0, `${line}\n${said}`);
  if (line.startsWith('ski check-theme')) assert.doesNotMatch(said, /To fix|look alike/, said);
};

test('before you start: a talk and a theme that knows about it', async () => {
  await follow('Before you start', works);
  assert.deepEqual(readdirSync(at('my-look')).sort(), ['README.md', 'index.js', 'theme.css']);
  assert.deepEqual(JSON.parse(readFileSync(at('my-talk/talk.json'), 'utf8')), { theme: '../my-look' });
});

test('level 1: every colour named is in the starter, and all of them can be read', async () => {
  await follow('Level 1: colours', (line, result) => {
    works(line, result);
    assert.match(result.said, /nothing to fix/);
  });
});

test('level 2: fonts and surfaces', async () => {
  await follow('Level 2: fonts and surfaces', works);
  if (findBrowser()) assert.ok(existsSync(at('my-talk-pictures/all.png')));
  assert.match(await editorPageFor(findTalk('my-talk', { cwd: home })), /My words.*data:font\/woff2/s);
});

test('level 3: a look that starts from nothing', async () => {
  await follow('Level 3: a look of your own', (line, result) => {
    // The guide says this talk has a theme already, and that Ski leaves it.
    if (line === 'ski new-theme my-poster --for my-talk') assert.match(result.said, /Ready: [\s\S]*left as it is/);
    else works(line, result);
  });
  if (findBrowser()) assert.ok(existsSync(at('my-talk-dark/all.png')));
});

test('a mascot of your own stands on a slide, and the lines for a talk are right', async () => {
  await follow('Who stands there', works);
  const [lines] = sections.find((one) => one.title === 'Who stands there')!.blocks.filter(({ lang }) => lang === 'text');
  appendFileSync(at('my-talk/talk.md'), `\n${lines.code}`);
  const { status, said } = type('ski check my-talk');
  assert.equal(status, 0, said);
  appendFileSync(at('my-talk/talk.md'), '\n:: pose sideways\n');
  assert.match(type('ski check my-talk').said, /"sideways" is not a pose\. Choose calm, wow or none/);
});

test('shared: a project lists it, a talk chooses it, and as a package it is the same theme', async () => {
  await follow('Use and share it', works);
  assert.deepEqual(JSON.parse(readFileSync(at('package.json'), 'utf8')).ski, { characters: { dot: { from: './my-dot' } }, themes: { 'my-look': { from: './my-look' } } });
  const [line] = sections.find((one) => one.title === 'Use and share it')!.blocks.filter(({ lang }) => lang === 'text');
  mkdirSync(at('second'));
  writeFileSync(at('second/talk.md'), `${line.code}\n:: scene Hello\nWords\n`);
  const { status, said } = type('ski check second');
  assert.equal(status, 0, said);
  works('ski check-theme my-look', type('ski check-theme my-look'));
});

test('its pictures are there, and none of them is in the manual', () => {
  const pictures = [...guide.matchAll(/^!\[([^\]]+)\]\(([^)]+)\)$/gm)];
  assert.equal(pictures.length, 3);
  for (const [, says, file] of pictures) assert.ok(says.length > 40 && existsSync(join(ski, file)), file);
  assert.doesNotMatch(manualText(), /images\/theme|\]\((MANUAL|THEMES|README)\.md/);
  assert.match(manualText(), /\]\(#before-you-start\)/);
});
