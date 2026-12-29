import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionFor } from './keys';

const press = (key: string, held: Partial<Record<'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey', boolean>> = {}) => ({ key, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...held });
const away = { typing: false, inList: false };
const typing = { typing: true, inList: false };
const list = { typing: false, inList: true };

test('undo, redo and save work everywhere, typing or not', () => {
  for (const where of [away, typing, list]) {
    assert.equal(actionFor(press('z', { metaKey: true }), where), 'undo');
    assert.equal(actionFor(press('Z', { metaKey: true, shiftKey: true }), where), 'redo');
    assert.equal(actionFor(press('y', { ctrlKey: true }), where), 'redo');
    assert.equal(actionFor(press('s', { ctrlKey: true }), where), 'save');
  }
  assert.equal(actionFor(press('z'), away), null);
});

test('? is a letter while someone types', () => {
  assert.equal(actionFor(press('?', { shiftKey: true }), away), 'help');
  assert.equal(actionFor(press('?', { shiftKey: true }), typing), null);
});

test('arrows and Delete belong to the list of slides', () => {
  assert.equal(actionFor(press('ArrowDown'), list), 'nextSlide');
  assert.equal(actionFor(press('ArrowUp', { altKey: true }), list), 'moveUp');
  assert.equal(actionFor(press('Backspace'), list), 'removeSlide');
  for (const key of ['ArrowDown', 'Backspace', 'Enter']) assert.equal(actionFor(press(key), typing), null);
  assert.equal(actionFor(press('PageUp'), typing), 'previousSlide');
});
