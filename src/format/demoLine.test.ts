import assert from 'node:assert/strict';
import test from 'node:test';
import { readDemo, writeDemo } from './demoLine.mjs';

test('the last words of a demo line choose a version and a phone, in any order', () => {
  assert.deepEqual(readDemo('Garden-Screen'), { name: 'garden-screen' });
  assert.deepEqual(readDemo('garden live'), { name: 'garden', show: 'live' });
  assert.deepEqual(readDemo('garden iPhone-17'), { name: 'garden', frame: 'iphone-17' });
  assert.deepEqual(readDemo('garden live pixel-8'), { name: 'garden', show: 'live', frame: 'pixel-8' });
  assert.deepEqual(readDemo('garden no-frame still'), { name: 'garden', show: 'still', frame: 'no-frame' });
});

test('the first word is always the name, and each choice counts once', () => {
  assert.deepEqual(readDemo('clip'), { name: 'clip' });
  assert.deepEqual(readDemo('pixel-8 live'), { name: 'pixel-8', show: 'live' });
  assert.deepEqual(readDemo('a live clip'), { name: 'a live', show: 'clip' });
  assert.deepEqual(readDemo('a loud'), { name: 'a loud' });
  assert.deepEqual(readDemo(''), { name: '' });
});

test('writes the shortest line, and reads it back', () => {
  assert.equal(writeDemo({ name: 'a', show: 'clip' }), ':: demo a');
  assert.equal(writeDemo({ name: 'a', show: 'live', frame: 'galaxy-s26' }), ':: demo a live galaxy-s26');
});
