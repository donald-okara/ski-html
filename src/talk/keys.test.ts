import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHORTCUTS, talkKey, type Press } from './keys';

const press = (key: string, more: Partial<Press> = {}): Press => ({ key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...more });
const both = ['presenter', 'slides'] as const;

test('every key a clicker sends moves the slides, in either window', () => {
  for (const window of both) {
    for (const key of ['PageDown', 'ArrowRight', 'ArrowDown', ' ', 'Enter']) assert.equal(talkKey(press(key), window), 'next', key);
    for (const key of ['PageUp', 'ArrowLeft', 'ArrowUp', 'Backspace']) assert.equal(talkKey(press(key), window), 'previous', key);
    assert.equal(talkKey(press('.'), window), 'blank');
    assert.equal(talkKey(press('b'), window), 'blank');
    assert.equal(talkKey(press('F5'), window), 'fullscreen');
    assert.equal(talkKey(press('F5', { shiftKey: true }), window), 'fullscreen');
  }
});

test('the original letters work, with or without caps lock', () => {
  const letters = { t: 'contents', c: 'shortcuts', h: 'previews', n: 'notes', f: 'flashcards', w: 'board', d: 'theme', ']': 'longer', '[': 'shorter' };
  for (const [key, action] of Object.entries(letters)) {
    assert.equal(talkKey(press(key), 'presenter'), action);
    assert.equal(talkKey(press(key.toUpperCase()), 'presenter'), action);
  }
});

test('the audience window has no key for notes, help, contents or previews', () => {
  for (const key of ['t', 'c', 'h', 'n', 's']) assert.equal(talkKey(press(key), 'slides'), null);
  assert.equal(talkKey(press('f'), 'slides'), 'fullscreen');
});

test('typing keeps every key but the clicker’s and Esc', () => {
  for (const key of ['w', 't', ' ', 'Enter', 'Backspace', 'ArrowRight', '.', ']']) assert.equal(talkKey(press(key), 'presenter', true), null, key);
  assert.equal(talkKey(press('PageDown'), 'presenter', true), 'next');
  assert.equal(talkKey(press('PageUp'), 'slides', true), 'previous');
  assert.equal(talkKey(press('Escape'), 'slides', true), 'dismiss');
});

test('Ctrl or Cmd zooms the text and leaves the browser’s other shortcuts alone', () => {
  for (const held of [{ metaKey: true }, { ctrlKey: true }]) {
    assert.equal(talkKey(press('=', held), 'slides'), 'zoomIn');
    assert.equal(talkKey(press('+', { ...held, shiftKey: true }), 'slides'), 'zoomIn');
    assert.equal(talkKey(press('-', held), 'presenter'), 'zoomOut');
    assert.equal(talkKey(press('0', held), 'presenter'), 'zoomReset');
    for (const key of ['r', 't', 'w', 'c', 'f', 'ArrowRight']) assert.equal(talkKey(press(key, held), 'presenter'), null, key);
  }
});

test('brackets work on keyboards that need Alt for them', () => {
  assert.equal(talkKey(press(']', { altKey: true, ctrlKey: true }), 'presenter'), 'longer');
});

test('the guide offers keys, not swipes', () => {
  assert.doesNotMatch(JSON.stringify(SHORTCUTS), /swip|touch/i);
});

test('the guide lists every key that does something', () => {
  const listed = new Set(SHORTCUTS.flatMap((s) => s.actions));
  for (const window of both) {
    for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End', 'Escape', 'F5', ...'abcdefghijklmnopqrstuvwxyz.[]']) {
      const action = talkKey(press(key), window);
      if (action) assert.ok(listed.has(action), action);
    }
  }
});
