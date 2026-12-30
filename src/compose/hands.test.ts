import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correctFingers, handsOn } from './hands';

// Compose 1.10 listens for a mouse and for touches, and later versions for a pointer. A browser sends both, so a hand
// from another window has to as well.

/** A page with a canvas of 200 by 400 that is shown at half its size, at 10, 20. */
const makePage = () => {
  const got: { type: string; at: number[][]; buttons?: number }[] = [];
  class Made extends Event {
    constructor(type: string, more: object) {
      super(type, more as EventInit);
      const { view: _, bubbles: _b, cancelable: _c, composed: _d, ...rest } = more as Record<string, unknown>;
      Object.assign(this, rest);
    }
  }
  const canvas = Object.assign(new EventTarget(), {
    localName: 'canvas', offsetWidth: 200, offsetHeight: 400,
    getBoundingClientRect: () => ({ x: 10, y: 20, width: 100, height: 200 }),
  });
  for (const name of ['pointer', 'mouse'].flatMap((kind) => ['down', 'move', 'up', 'leave', 'cancel'].map((what) => kind + what))) {
    canvas.addEventListener(name, (e) => { const { offsetX, offsetY, buttons } = e as MouseEvent; got.push({ type: name, at: [[offsetX, offsetY]], buttons }); });
  }
  for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    canvas.addEventListener(name, (e) => { const { targetTouches } = e as TouchEvent; got.push({ type: name, at: [...targetTouches].map(({ clientX, clientY }) => [clientX, clientY]) }); });
  }
  const page = Object.assign(new EventTarget(), {
    document: { querySelectorAll: () => [canvas], activeElement: null, body: null },
    PointerEvent: Made, MouseEvent: Made, TouchEvent: Made, WheelEvent: Made, KeyboardEvent: Made, InputEvent: Made,
    Touch: class { constructor(more: object) { Object.assign(this, more); } },
  });
  return { page: page as unknown as Window & typeof page, got, canvas };
};
const names = (got: { type: string }[]) => got.map(({ type }) => type);

test('a mouse from another window arrives as a pointer and as a mouse, in the same place', () => {
  const { page, got } = makePage();
  const hands = handsOn(page);
  hands.use({ what: 'hover', id: 1, by: 'mouse', x: 0.5, y: 0.5 });
  hands.use({ what: 'down', id: 1, by: 'mouse', x: 0.5, y: 0.25 });
  hands.use({ what: 'up', id: 1, by: 'mouse', x: 0.5, y: 0.25 });
  hands.use({ what: 'out', id: 1, by: 'mouse', x: 0.5, y: 0.25 });
  assert.deepEqual(names(got), ['pointermove', 'mousemove', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'pointerleave', 'mouseleave']);
  assert.deepEqual(got.slice(2, 4).map(({ at, buttons }) => [at, buttons]), [[[[100, 100]], 1], [[[100, 100]], 1]]);
});

test('fingers arrive as pointers and as touches, and each touch knows the others', () => {
  const { page, got } = makePage();
  const hands = handsOn(page);
  hands.use({ what: 'down', id: 1, by: 'touch', x: 0, y: 0 });
  hands.use({ what: 'down', id: 2, by: 'touch', x: 1, y: 1 });
  hands.use({ what: 'move', id: 2, by: 'touch', x: 0.5, y: 0.5 });
  hands.use({ what: 'up', id: 1, by: 'touch', x: 0, y: 0 });
  const touches = got.filter(({ type }) => type.startsWith('touch'));
  assert.deepEqual(names(got).filter((name) => !name.startsWith('touch')), ['pointerdown', 'pointerdown', 'pointermove', 'pointerup']);
  // From the corner of the demo, in the size it is drawn at.
  assert.deepEqual(touches, [
    { type: 'touchstart', at: [[10, 20]] },
    { type: 'touchstart', at: [[10, 20], [210, 420]] },
    { type: 'touchmove', at: [[10, 20], [110, 220]] },
    { type: 'touchend', at: [[110, 220]] },
  ]);
});

test('a hand that is taken away presses nothing', () => {
  for (const by of ['mouse', 'touch'] as const) {
    const { page, got } = makePage();
    const hands = handsOn(page);
    hands.use({ what: 'down', id: 1, by, x: 0.5, y: 0.5 });
    got.length = 0;
    hands.lift();
    // Compose 1.10 knows no "cancel": it sees a release. So the hand goes far off the demo first.
    assert.deepEqual(names(got), by === 'mouse' ? ['pointercancel', 'mousemove', 'mouseup'] : ['pointercancel', 'touchmove', 'touchcancel']);
    assert.ok(got[1].at[0].every((value) => value < -100), JSON.stringify(got[1]));
    hands.lift();
    assert.equal(got.length, 3);
  }
});

test('a real touch on a demo that is shown smaller is put where the finger is, once', () => {
  const { page, canvas } = makePage();
  correctFingers(page);
  const touch = { clientX: 60, clientY: 120 };
  const event = Object.assign(new Event('touchstart'), { targetTouches: [touch], changedTouches: [touch] });
  Object.defineProperty(event, 'isTrusted', { value: true });
  page.dispatchEvent(event);
  assert.deepEqual([touch.clientX, touch.clientY], [110, 220]);
  void canvas;
});
