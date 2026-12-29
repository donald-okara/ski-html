import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { findBrowser } from './browser.mjs';
import { ask, checkTalk, checkText } from './check.mjs';
import { manual } from './manual.mjs';
import { pictures } from './pictures.mjs';
import { findTalk, pageFor } from './talk.mjs';

const home = mkdtempSync(join(tmpdir(), 'ski-check-'));
after(() => rmSync(home, { recursive: true, force: true }));
const talk = (name: string, text: string, more: Record<string, string> = {}) => {
  for (const [file, content] of Object.entries({ 'talk.md': text, ...more })) {
    mkdirSync(join(home, name, file, '..'), { recursive: true });
    writeFileSync(join(home, name, file), content);
  }
  return findTalk(name, { cwd: home });
};

test('says what is wrong, on which line, and what is worth a look', async () => {
  const report = await checkTalk(talk('bad', [
    ':: time 2', ':: scene One', '![](images/gone.png)', ':: say', '[TODO: who counted?] Hello there.', ':: scene Two', ':: pose upside-down',
    '```chart', 'type: bar', 'A: 1', '```', '![Web](https://example.com/a.png)', `${'word '.repeat(70)}`, ':: demo nobody', '',
  ].join('\n')));
  const at = (list: { line: number; message: string }[], message: RegExp) => list.find((one) => message.test(one.message))?.line;
  assert.equal(at(report.problems, /no picture at images\/gone\.png/), 3);
  assert.equal(at(report.problems, /upside-down/), 7);
  assert.ok(at(report.problems, /nobody/));
  assert.equal(at(report.looks, /Still to fill in: \[TODO: who counted\?\]/), 5);
  assert.equal(at(report.looks, /needs the internet/), 12);
  for (const about of [/words to read/, /where its numbers are from/, /no description/, /no notes/]) assert.ok(at(report.looks, about), String(about));
  assert.match(checkText(report), /To fix\n {2}line 3 [\s\S]*\d things to fix\.$/);
});

test('a good talk has nothing to fix, and an empty one says how to start', async () => {
  const good = await checkTalk(talk('good', ':: time 1\n:: scene Hello\nWords\n:: say\nHi\n'));
  assert.deepEqual([good.problems, good.looks, good.slides, good.steps, good.time], [[], [], 1, 1, 60]);
  assert.match(checkText(good), /Nothing to fix\.$/);
  assert.match((await checkTalk(talk('empty', ''))).problems[0].message, /no slides yet/);
});

const SECRET = 'nobody in the room may read this';

test('the page behind the pictures holds no notes at all', async () => {
  const one = talk('private', `:: scene Hello\nWords\n:: say\n${SECRET}\n`, { 'images/a.png': '' });
  assert.ok(!(await pageFor(one, one.read().text, true)).includes(SECRET));
  // What is put in that page before a browser opens it.
  const deck = JSON.stringify(await ask(one, 'check.slidesOnly(given, parts)', one.read().text));
  assert.ok(deck.includes('Words') && !deck.includes(SECRET));
});

test('makes a picture of every step, and never writes among other files', { skip: !findBrowser() && 'there is no browser here' }, async () => {
  const one = talk('steps', `:: scene Hello\nWords\n:: scene Two\n- a\n:: beat\n- b\n:: say\n${SECRET}\n`);
  const out = join(home, 'out');
  await pictures(one, out);
  assert.deepEqual(readdirSync(out).sort(), ['all.png', 'slide-01.png', 'slide-02-step-1.png', 'slide-02-step-2.png']);
  const size = (file: string) => { const data = readFileSync(join(out, file)); return [data.readUInt32BE(16), data.readUInt32BE(20)]; };
  assert.deepEqual(size('slide-01.png'), [1920, 1080]);
  // Its own pictures may be replaced. Anything else is somebody's.
  await pictures(one, out, { slide: 1 });
  writeFileSync(join(out, 'mine.txt'), 'x');
  await assert.rejects(() => pictures(one, out), /mine\.txt|something else/);
  assert.ok(existsSync(join(out, 'mine.txt')));
});

test('the manual can be read in a terminal, with the guide in it', async () => {
  const list = await manual('');
  assert.match(list.text, /Make a theme\n {2}before-you-start/);
  assert.match((await manual('charts')).text, /^# Charts[\s\S]*type: bar/);
  // Lists come from the code, for the theme Ski comes with too.
  assert.match((await manual('the text file')).text, /:: beat/);
  assert.match((await manual('projector')).text, /ski manual two-windows-and-a-projector/);
  assert.equal((await manual('xyzzy')).found, false);
});
