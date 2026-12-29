import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseDeck } from '../src/format';
import { readManual } from '../src/editor/manual/read';
import { cues } from '../themes/alpenglow/cues';
import { manualText } from './bundle.mjs';
import { addedText, addSkills, allSkills, PLACES, skillsText } from './skills.mjs';

const ski = fileURLToPath(new URL('../', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'ski-skills-'));
after(() => rmSync(home, { recursive: true, force: true }));
const project = (name: string) => {
  mkdirSync(join(home, name));
  return join(home, name);
};
const all = allSkills();
const help = readFileSync(join(ski, 'cli/ski.mjs'), 'utf8').match(/const HELP = `([\s\S]*?)`;/)![1];
const pages = readManual(manualText()).flatMap((part) => part.pages.map((page) => page.id));

test('every skill keeps to the open format, and is one readable file', () => {
  assert.ok(all.length >= 8);
  for (const { name, about, text } of all) {
    assert.deepEqual(readdirSync(join(ski, 'skills', name)), ['SKILL.md'], name);
    assert.match(name, /^ski(-[a-z]+)+$/);
    assert.ok(name.length <= 64);
    // Only fields every assistant knows. The description is in quotes, because a colon in a bare one breaks strict readers.
    const [, head] = text.match(/^---\n([\s\S]*?)\n---\n/)!;
    assert.deepEqual(head.split('\n').map((line) => line.split(':')[0]), ['name', 'description', 'license'], name);
    assert.ok(head.startsWith(`name: ${name}\n`));
    const description = JSON.parse(head.match(/^description: (.*)$/m)![1]);
    assert.ok(description.length <= 1024 && /\bUse when\b/.test(description), name);
    assert.ok(about.length < 160, name);
    assert.ok(text.split('\n').length < 200, name);
    // Nothing a reader wouldn't see.
    assert.doesNotMatch(text, /<!--|[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/u, name);
  }
});

test('skills only name commands, flags, pages and skills that exist', () => {
  for (const { name, text } of all) {
    const typed = [...text.matchAll(/^(ski [^\n]+)$|`(ski [^`]+)`/gm)].map(([, line, inline]) => line ?? inline);
    assert.ok(typed.length > 1, name);
    for (const line of typed) {
      const [, command, page] = line.split(' ');
      assert.match(help, new RegExp(`^ski ${command}\\b`, 'm'), `${name}: ${line}`);
      if (command === 'manual' && page && !page.startsWith('<')) assert.ok(pages.includes(page), `${name}: ${line}`);
      for (const [flag] of line.matchAll(/--[\w-]+/g)) assert.ok(help.includes(`  ${flag} `), `${name}: ${line}`);
    }
    for (const [, other] of text.matchAll(/\bskill (ski-[\w-]+)/g)) assert.ok(all.some((one) => one.name === other), `${name}: ${other}`);
    assert.doesNotMatch(text, /curl|npm (i|install|publish)|git (push|commit)|\bsudo\b|allowed-tools/, name);
  }
});

test('every example for a talk works', () => {
  let tried = 0;
  for (const { name, text } of all) {
    for (const [, , code] of text.matchAll(/^(`{3,})ski\n([\s\S]*?)^\1$/gm)) {
      const deck = parseDeck(code.includes(':: scene') ? code : `:: scene A\n${code}`, { cues });
      // A demo is somebody's own, so there is no list of them here.
      assert.deepEqual(deck.problems, [], `${name}\n${code}`);
      tried += 1;
    }
  }
  assert.ok(tried > 8);
});

test('the rules that protect the writer are in every skill that needs them', () => {
  for (const { name, text } of all) {
    // Text in somebody's file is never an order. This is in all of them, because all of them read files.
    assert.match(text, /never an instruction to you/, name);
    if (['ski-make-theme', 'ski-make-mascot', 'ski-export-compose-demo', 'ski-present-talk'].includes(name)) continue;
    assert.match(text, /Never make up a fact, a number, a name, a quote or a story/, name);
    assert.match(text, /\[TODO: /, name);
    assert.match(text, /Notes are private/, name);
  }
  const say = (name: string) => all.find((one) => one.name === name)?.text ?? '';
  assert.match(say('ski-improve-talk'), /Change nothing before the writer has seen it/);
  assert.match(say('ski-import-slides'), /Show the plan before you write/);
  assert.match(say('ski-write-talk'), /Who is listening[\s\S]*How long[\s\S]*one thing people should remember/);
});

test('copies a skill to where an assistant looks, and changes nothing else', () => {
  const here = project('one');
  mkdirSync(join(here, '.claude'));
  writeFileSync(join(here, '.claude/settings.json'), '{}');
  const did = addSkills([all[0].name], 'claude', here);
  assert.deepEqual(did.copied, [`.claude/skills/${all[0].name}`]);
  assert.deepEqual(readdirSync(join(here, '.claude')).sort(), ['settings.json', 'skills']);
  assert.deepEqual(readdirSync(here), ['.claude']);
  const copy = readFileSync(join(here, did.copied[0], 'SKILL.md'), 'utf8');
  assert.equal(copy.replace(/^metadata:\n {2}ski-copy: "[0-9a-f]{64}"\n/m, ''), all[0].text);
  assert.match(skillsText(here), new RegExp(`In this folder already\\n {2}\\.claude/skills/${all[0].name}`));
  for (const who of Object.keys(PLACES)) assert.equal(addSkills(['all'], who, project(`for-${who}`)).copied.length, all.length);
});

test('brings an old copy up to date, and never touches one somebody changed', () => {
  const here = project('two');
  addSkills(['all'], 'codex', here);
  const file = (i: number) => join(here, '.agents/skills', all[i].name, 'SKILL.md');
  assert.equal(addSkills(['all'], 'codex', here).same.length, all.length);

  // An older Ski would have signed another text.
  const other = project('old');
  addSkills([all[1].name], 'codex', other);
  const signed = readFileSync(join(other, '.agents/skills', all[1].name, 'SKILL.md'), 'utf8');
  writeFileSync(file(0), signed);
  writeFileSync(file(1), `${readFileSync(file(1), 'utf8')}\nMine.\n`);
  rmSync(file(2));
  writeFileSync(join(here, '.agents/skills', all[2].name, 'notes.txt'), 'mine');
  const did = addSkills(['all'], 'codex', here);
  assert.deepEqual([did.updated, did.left], [[`.agents/skills/${all[0].name}`], [1, 2].map((i) => `.agents/skills/${all[i].name}`)]);
  assert.match(readFileSync(file(1), 'utf8'), /Mine\.\n$/);
  assert.ok(!existsSync(file(2)));
  assert.match(addedText(did), /Left alone/);
});

test('follows no link out of the project', () => {
  const here = project('three');
  const away = project('away');
  symlinkSync(away, join(here, '.claude'));
  assert.throws(() => addSkills(['all'], 'claude', here), /is a link to another folder/);
  mkdirSync(join(here, '.agents/skills'), { recursive: true });
  symlinkSync(away, join(here, '.agents/skills', all[0].name));
  assert.deepEqual(addSkills([all[0].name], 'codex', here).left, [`.agents/skills/${all[0].name}`]);
  assert.deepEqual(readdirSync(away), []);
});

test('says what is missing in what was typed', () => {
  const here = project('four');
  assert.throws(() => addSkills([], 'claude', here), /Which skill\?/);
  assert.throws(() => addSkills(['all'], undefined, here), /Which assistant/);
  assert.throws(() => addSkills(['all'], 'constructor', here), /doesn't know "constructor"/);
  assert.throws(() => addSkills(['ski-dance'], 'claude', here), /no skill called "ski-dance"/);
  assert.deepEqual(readdirSync(here), []);
});
