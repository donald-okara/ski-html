import assert from 'node:assert/strict';
import { test } from 'node:test';
import { noteParts } from './noteParts';

test('words stay exactly as they were written', () => {
  for (const words of ['', 'One\n\n- **Two** & <three>\n  `four`', 'Wow![1] [a](b)', 'A # b\n---\n| x |']) assert.deepEqual(noteParts(words), words ? [words] : []);
});

test('every way to write a picture becomes one', () => {
  const cat = { src: 'cat.png', alt: 'A cat' };
  assert.deepEqual(noteParts('Look:\n![A cat](cat.png)\nThen go on'), ['Look:\n', cat, '\nThen go on']);
  assert.deepEqual(noteParts('![A cat](cat.png "Hi") and ![A cat](<cat.png>)'), [cat, ' and ', cat]);
  assert.deepEqual(noteParts('- one ![A cat](cat.png)\n- two'), ['- one ', cat, '\n- two']);
  assert.deepEqual(noteParts('See ![A cat][c].\n\n[c]: cat.png'), ['See ', cat, '.\n\n']);
  assert.deepEqual(noteParts('a <img alt="A cat" src="cat.png"> b'), ['a ', cat, ' b']);
  assert.deepEqual(noteParts('[![A cat](cat.png)](https://example.com) x'), [cat, ' x']);
  assert.deepEqual(noteParts('![](blob:http://127.0.0.1:4430/1cb1)'), [{ src: 'blob:http://127.0.0.1:4430/1cb1', alt: '' }]);
});

test('a picture written as code is about pictures, so it stays', () => {
  assert.deepEqual(noteParts('Type `![a](b.png)` then ![a](b.png)'), ['Type `![a](b.png)` then ', { src: 'b.png', alt: 'a' }]);
});
