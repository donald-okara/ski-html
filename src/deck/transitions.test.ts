import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from '../format';
import { moveBetween, pairUp, wayFrom } from './transitions';

const deck = parseDeck(':: scene A\nHi\n:: beat\nMore\n:: scene B\n:: transition slide\nHo\n:: scene C\nHa\n:: scene D\n:: transition morph\nHu');
const move = (from: number, to: number) => moveBetween(deck, from, to);

test('a slide says how it is entered, and going back undoes the same move', () => {
  assert.deepEqual(move(0, 1), { kind: 'slide', back: false });
  assert.deepEqual(move(1, 0), { kind: 'slide', back: true });
  assert.deepEqual(move(3, 2), { kind: 'morph', back: true });
});

test('steps, far jumps and slides without one change at once', () => {
  assert.equal(move(0, 0), undefined);
  assert.equal(move(1, 2), undefined);
  assert.equal(move(0, 3), undefined);
  assert.equal(move(3, 0), undefined);
  assert.equal(move(1, 9), undefined);
});

test('the same things are paired in order, each once', () => {
  assert.deepEqual(pairUp(['title:A', 'demo:x', 'demo:x', 'text:b'], ['demo:x', 'title:A', 'title:A', 'demo:x', 'demo:x']), [1, 0, undefined, 2, undefined]);
});

test('the way back to an old place, from the middle of the thing, in its own pixels', () => {
  // On screen it is twice its own size. It was half as wide, 100 to the left and 50 up.
  const now = { left: 300, top: 200, width: 400, height: 200 };
  const then = { left: 200, top: 150, width: 200, height: 100 };
  assert.deepEqual(wayFrom({ then, now, around: now, unit: 2, by: 'middle' }), { x: -100, y: -50, scale: 0.5 });
  // The words fill only the left half of their box, so they stay on their own top left corner.
  const box = { left: 300, top: 200, width: 800, height: 200 };
  const words = wayFrom({ then, now, around: box, unit: 1, by: 'corner', scale: 0.5 });
  const corner = { x: 700 + words.x + (300 - 700) * 0.5, y: 300 + words.y + (200 - 300) * 0.5 };
  assert.deepEqual(corner, { x: 200, y: 150 });
});
