import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkTheme } from './checkTheme.mjs';
import { addToProject, newTheme, useFor } from './newTheme.mjs';

const ski = fileURLToPath(new URL('../', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'ski-themes-'));
after(() => rmSync(home, { recursive: true, force: true }));
const read = (file: string) => readFileSync(join(home, file), 'utf8');
const put = (file: string, text: string) => {
  mkdirSync(join(home, file, '..'), { recursive: true });
  writeFileSync(join(home, file), text);
};

test('the starter has the colours Ski (classic) has, so a new theme changes nothing', () => {
  const values = (css: string) => {
    const [light, dark] = [css.slice(0, css.search(/\.ski-dark/)), css.slice(css.search(/\.ski-dark/))].map((half) => new Map([...half.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.toLowerCase()] as const).reverse()));
    return { light, dark };
  };
  const [own, classic, talk] = ['starter-theme/theme.css', 'themes/alpenglow/theme.css', 'themes/alpenglow/talk.css'].map((file) => values(readFileSync(join(ski, file), 'utf8')));
  assert.ok(own.light.size > 35 && own.dark.size > 30);
  for (const half of ['light', 'dark'] as const) {
    const has = new Map([...talk[half], ...classic[half]]);
    for (const [name, value] of own[half]) if (has.has(name)) assert.equal(value, has.get(name), `${name}, ${half}`);
    // Colours only: "dark only" is the dark half written twice, so nothing may be missing from the light one.
    for (const name of own.dark.keys()) assert.ok(own.light.has(name), name);
  }
});

test('a new theme has its own name everywhere, and never lands on another folder', () => {
  const { folder, id } = newTheme('Night Shift', home);
  assert.equal(id, 'night-shift');
  assert.equal(folder, join(home, 'Night Shift'));
  assert.match(read('Night Shift/index.js'), /id: 'night-shift'[\s\S]*name: 'Night Shift'/);
  assert.match(read('Night Shift/theme.css'), /\[data-ski-look="night-shift"\]/);
  for (const file of ['index.js', 'theme.css', 'README.md']) assert.doesNotMatch(read(`Night Shift/${file}`), /\b(NAME|FOLDER|ID)\b/);
  assert.throws(() => newTheme('Night Shift', home), /already has something in it/);
  assert.throws(() => newTheme('ski', home), /uses itself/);
  assert.throws(() => newTheme(' ', home), /needs a name/);
  newTheme("it's", home);
  assert.match(read("it's/index.js"), /name: 'It\\'s'/);
});

test('it never replaces a choice somebody made', () => {
  const { folder } = newTheme('calm', home);
  put('talk/talk.md', ':: scene Hello\n');
  put('talk/talk.json', '{\n\t"title": "Mine"\n}\n');
  assert.match(useFor(folder, 'talk', home), /now uses it/);
  assert.equal(read('talk/talk.json'), '{\n\t"title": "Mine",\n\t"theme": "../calm"\n}\n');
  assert.match(useFor(folder, 'talk', home), /already uses it/);
  put('other/talk.md', ':: scene Hello\n');
  put('other/talk.json', '{"theme":"plain"}');
  assert.throws(() => useFor(folder, 'other', home), /already has a theme, "plain"/);
  assert.equal(read('other/talk.json'), '{"theme":"plain"}');
  put('broken/talk.md', ':: scene Hello\n');
  put('broken/talk.json', '{"theme":');
  assert.throws(() => useFor(folder, 'broken', home), /isn't valid JSON/);

  assert.throws(() => addToProject(folder, 'calm', home), /no package\.json/);
  assert.ok(!existsSync(join(home, 'package.json')));
  put('package.json', '{\n  "name": "mine",\n  "ski": { "theme": "plain", "themes": { "old": { "from": "./old" } } }\n}\n');
  addToProject(folder, 'calm', home);
  assert.deepEqual(JSON.parse(read('package.json')), { name: 'mine', ski: { theme: 'plain', themes: { old: { from: './old' }, calm: { from: './calm' } } } });
  assert.throws(() => addToProject(join(home, 'Night Shift'), 'calm', home), /already has a theme called "calm"/);
});

test('check-theme reads every colour of code, on a line that stands out too', async () => {
  const { folder } = newTheme('faint code', home);
  const css = read('faint code/theme.css');
  put('faint code/theme.css', css.replace(/--ski-code-(type|name|number|mark|added|removed): [^;]+;/g, '--ski-code-$1: #c9b8d6;'));
  const { fix } = await checkTheme(folder);
  for (const what of ['types in code', 'functions in code', 'numbers in code', 'annotations in code', 'added lines in a diff', 'removed lines in a diff']) assert.ok(fix.some((one) => one.startsWith(`Light: ${what}`)), what);
  // A theme with no colours for code gets Ski's mixes, and they are read too.
  put('own/index.js', "export default { id: 'own', name: 'Own' };\n");
  put('own/theme.css', '[data-ski-theme="own"] { --ski-link: #e8d8f0; }\n');
  assert.match((await checkTheme(join(home, 'own'))).fix.join('\n'), /--ski-link/);
});

test('check-theme finds what is hard to read, and says where', async () => {
  const { folder } = newTheme('pale', home);
  const css = read('pale/theme.css');
  put('pale/theme.css', css.replace(/--ski-text: [^;]+;/, '--ski-text: #bbbbbb;').replace(/--alp-series-2: [^;]+;/, '--alp-series-2: #2e8b57;').replace(/--alp-series-1: [^;]+;/, '--alp-series-1: #b5651d;'));
  const report = await checkTheme(folder);
  const line = css.split('\n').findIndex((one) => one.includes('--ski-text:')) + 1;
  assert.ok(report.fix.some((one: any) => JSON.stringify(one).includes('#bbbbbb')), JSON.stringify(report.fix));
  assert.match(JSON.stringify(report), new RegExp(`${line}`));
  // Colours some people mix up are for the writer to decide about.
  assert.match(JSON.stringify(report.look), /look alike/);
  assert.doesNotMatch(JSON.stringify(report.fix), /look alike/);
});
