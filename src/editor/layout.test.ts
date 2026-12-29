import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutFor, readRoom, type Seen } from './layout';

test('a laptop keeps three columns, a phone gets one, and in between there are two', () => {
  const at = (width: number, height: number, coarse = true) => layoutFor({ width, height, coarse });
  assert.deepEqual([at(360, 740), at(390, 844), at(768, 1024)], ['tall', 'tall', 'tall']);
  assert.deepEqual([at(844, 390), at(1024, 768), at(1180, 820)], ['side', 'side', 'side']);
  assert.deepEqual([at(1280, 800, false), at(1100, 700, false), at(1920, 1080, false), at(1920, 1080)], ['wide', 'wide', 'wide', 'wide']);
  assert.equal(at(500, 400, false), 'tall', 'too narrow for two parts');
});

const phone: Seen = { width: 390, height: 664, top: 0, visible: 664, scale: 1, coarse: true, typing: false };

test('the keyboard takes room away, whichever way the browser says so', () => {
  const start = readRoom(null, phone);
  assert.deepEqual([start.layout, start.keyboard, start.height], ['tall', false, 664]);
  // iPhones and Chrome keep the page's height and shrink what can be seen of it.
  const over = readRoom(start, { ...phone, visible: 330, top: 40, typing: true });
  assert.deepEqual([over.layout, over.keyboard, over.height, over.top], ['tall', true, 330, 40]);
  // Others make the page itself shorter. It is wider than high then, and still upright.
  const shorter = readRoom(start, { ...phone, height: 330, visible: 330, typing: true });
  assert.deepEqual([shorter.layout, shorter.keyboard, shorter.height], ['tall', true, 330]);
});

test('a button that takes the focus does not move before it is pressed', () => {
  const open = readRoom(readRoom(null, phone), { ...phone, visible: 330, typing: true });
  assert.equal(readRoom(open, { ...phone, visible: 330, typing: false }).keyboard, true);
  assert.equal(readRoom(open, phone).keyboard, false);
});

test('an address bar that comes and goes is not a keyboard', () => {
  const small = readRoom(readRoom(null, { ...phone, height: 750, visible: 750 }), { ...phone, typing: true });
  assert.deepEqual([small.keyboard, small.height], [false, 664]);
});

test('turning the phone with the keyboard open changes the layout', () => {
  const open = readRoom(readRoom(null, phone), { ...phone, visible: 330, typing: true });
  const side = readRoom(open, { ...phone, width: 750, height: 340, visible: 160, typing: true });
  assert.deepEqual([side.layout, side.keyboard, side.height], ['side', true, 160]);
});

test('zooming in with two fingers leaves everything where it was', () => {
  const start = readRoom(null, phone);
  assert.equal(readRoom(start, { ...phone, scale: 2, visible: 332, top: 100 }), start);
});

test('a mouse never means a keyboard on the screen', () => {
  const start = readRoom(null, { ...phone, width: 800, height: 900, visible: 900, coarse: false });
  assert.equal(readRoom(start, { ...phone, width: 800, height: 500, visible: 500, coarse: false, typing: true }).keyboard, false);
});
