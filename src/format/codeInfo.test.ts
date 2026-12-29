import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colourCode, isTitleScene, parseDeck, readCodeInfo } from './index';

test('the line above code can name a file, a note and the lines that matter', () => {
  assert.deepEqual(readCodeInfo('ts start.ts "The screen never waits" {2, 4-5}'), { language: 'ts', label: 'start.ts', note: 'The screen never waits', lines: [2, 4, 5] });
  assert.deepEqual(readCodeInfo('Kotlin'), { language: 'kotlin', label: '', note: '', lines: [] });
  assert.deepEqual(readCodeInfo(''), { language: '', label: '', note: '', lines: [] });
  assert.ok(readCodeInfo('ts {1-999999999}').lines.length <= 501);
});

test('colouring never changes the code', () => {
  const samples = ['const a = "x"; // done\n/* two\nlines */ let b = `a\nb`', "it's 'fine\nval x = '\\''", '', '\n\n', 'SELECT 1 -- one', '# hi\nx = "a"', '"open'];
  for (const code of samples) for (const language of ['ts', 'py', 'sql', 'text', '']) {
    assert.equal(colourCode(code, language).map((row) => row.map((p) => p.text).join('')).join('\n'), code);
  }
});

test('comments, text and key words get their own colours', () => {
  assert.deepEqual(colourCode("const a = 'b'; // c", 'ts'), [[
    { text: 'const', colour: 'word' }, { text: ' a = ' }, { text: "'b'", colour: 'text' }, { text: '; ' }, { text: '// c', colour: 'note' },
  ]]);
  assert.deepEqual(colourCode('const', 'unheard-of'), [[{ text: 'const' }]]);
});

test('only a first scene of a title and plain words is a title slide', () => {
  const first = (text: string) => isTitleScene(parseDeck(text).scenes[0], 0);
  assert.ok(first(':: scene Hello'));
  assert.ok(first(':: scene Hello\nA **short** line\n:: say\n- a note'));
  for (const more of ['- a list', '1. one', '```\ncode\n```', '![a](b.png)', '> said', '| a |', ':: qr x.com', 'word '.repeat(60)]) assert.ok(!first(`:: scene Hello\n${more}`), more);
  assert.ok(!first('No title'));
  assert.ok(!isTitleScene(parseDeck(':: scene A\n:: scene B').scenes[1], 1));
});
