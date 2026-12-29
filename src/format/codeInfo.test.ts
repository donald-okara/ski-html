import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTitleScene, parseDeck, readCodeInfo, withLanguage } from './index';

test('the line above code can name a file, a note and the lines that matter', () => {
  assert.deepEqual(readCodeInfo('ts start.ts "The screen never waits" {2, 4-5}'), { language: 'ts', label: 'start.ts', note: 'The screen never waits', lines: [2, 4, 5] });
  assert.deepEqual(readCodeInfo('Kotlin'), { language: 'kotlin', label: '', note: '', lines: [] });
  assert.deepEqual(readCodeInfo(''), { language: '', label: '', note: '', lines: [] });
  assert.ok(readCodeInfo('ts {1-999999999}').lines.length <= 501);
});

test('another language leaves the file name, the note and the lines alone', () => {
  assert.equal(withLanguage('ts start.ts "A note" {2, 4-5}', 'kotlin'), 'kotlin start.ts "A note" {2, 4-5}');
  assert.equal(withLanguage('"A note" ts {2}', 'sql'), '"A note" sql {2}');
  assert.equal(withLanguage('', 'sql'), 'sql');
  assert.equal(withLanguage('ts{2}', 'sql'), 'sql{2}');
  assert.equal(withLanguage('ts', ''), '');
  assert.equal(withLanguage('ts start.ts', ''), 'text start.ts');
});

test('only a first scene of a title and plain words is a title slide', () => {
  const first = (text: string) => isTitleScene(parseDeck(text).scenes[0], 0);
  assert.ok(first(':: scene Hello'));
  assert.ok(first(':: scene Hello\nA **short** line\n:: say\n- a note'));
  for (const more of ['- a list', '1. one', '```\ncode\n```', '![a](b.png)', '> said', '| a |', ':: qr x.com', 'word '.repeat(60)]) assert.ok(!first(`:: scene Hello\n${more}`), more);
  assert.ok(!first('No title'));
  assert.ok(!isTitleScene(parseDeck(':: scene A\n:: scene B').scenes[1], 1));
});
