import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOther } from '../talk/useOtherWindow';
import { framesOf, type Watcher } from './frames';
import { readUse } from './use';

const to = { ski: 1, type: 'use', demo: 'app', nth: 0 };

test('what somebody does with a demo is read as it was sent, and stays on the demo', () => {
  const down = { ...to, what: 'down', id: 1, by: 'touch', x: 0.5, y: 0.2 };
  assert.deepEqual(readUse(down), down);
  // A drag may leave the picture. The finger then stays at its edge.
  assert.deepEqual(readUse({ ...down, what: 'move', x: -3, y: 1.4 }), { ...down, what: 'move', x: 0, y: 1 });
  assert.deepEqual(readUse({ ...to, what: 'wheel', x: 0.5, y: 0.5, down: 80 }), { ...to, what: 'wheel', x: 0.5, y: 0.5, right: 0, down: 80 });
  assert.deepEqual(readUse({ ...to, what: 'text', text: 'é' }), { ...to, what: 'text', text: 'é' });
  assert.deepEqual(readUse({ ...to, what: 'leave', more: 1 }), { ...to, what: 'leave' });
  const key = { ...to, what: 'keydown', key: 'a', code: 'KeyA', shift: false, ctrl: true, alt: false, meta: false };
  assert.deepEqual(readUse(key), key);
});

test('anything else is not a use', () => {
  const down = { ...to, what: 'down', id: 1, by: 'mouse', x: 0, y: 0 };
  for (const wrong of [null, 'down', {}, { ...down, ski: 2 }, { ...down, type: 'key' }, { ...down, what: 'eval' }, { ...down, by: 'foot' }, { ...down, x: NaN }, { ...down, y: '0' }, { ...down, id: 0.5 }, { ...down, demo: 1 }, { ...down, nth: null }, { ...to, what: 'text', text: '' }, { ...to, what: 'keydown' }]) {
    assert.equal(readUse(wrong), null, JSON.stringify(wrong));
  }
});

test('only the other window of the same talk is the other window', () => {
  const hello = { ski: 1, type: 'talk', talk: 'a', from: 'slides', answer: false };
  const other: object = hello;
  assert.ok(isOther(hello, 'a', 'presenter'));
  assert.ok(!isOther(hello, 'b', 'presenter'));
  assert.ok(!isOther(hello, 'a', 'slides'));
  assert.ok(!isOther({ ...other, from: 'editor' }, 'a', 'presenter'));
  for (const wrong of [null, 1, {}, to] as unknown[]) assert.ok(!isOther(wrong, 'a', 'presenter'));
});

/** A page whose frames only come when the test says so. */
const makePage = () => {
  const queue = new Map<number, FrameRequestCallback>();
  let last = 0;
  const canvas = { localName: 'canvas', width: 10, height: 20, isConnected: true };
  const errors: unknown[] = [];
  const got: Event[] = [];
  const page = {
    Event: class extends Event {},
    document: { hidden: false, addEventListener: () => undefined, querySelectorAll: () => [canvas] },
    performance: { now: () => 7 },
    closed: false,
    dispatchEvent: (event: Event) => Boolean(got.push(event)),
    reportError: (error: unknown) => errors.push(error),
    requestAnimationFrame(run: FrameRequestCallback) {
      queue.set(++last, run);
      return last;
    },
    cancelAnimationFrame(id: number) {
      queue.delete(id);
    },
  };
  const frame = () => {
    const now = [...queue.values()];
    queue.clear();
    for (const run of now) run(1);
  };
  return { page: page as unknown as Window & typeof page, frame, errors, got, canvas, queue };
};
const watcherIn = (host: Window) => {
  const drawn: unknown[] = [];
  return { drawn, watcher: { host, draw: (canvas) => drawn.push(canvas) } satisfies Watcher };
};

test('each frame a demo draws goes to whoever is watching, until they stop', () => {
  const demo = makePage();
  const frames = framesOf(demo.page);
  const { drawn, watcher } = watcherIn(makePage().page);
  let ran = 0;
  demo.page.requestAnimationFrame(() => ran++);
  demo.frame();
  assert.deepEqual([ran, drawn.length], [1, 0]);
  const stop = frames.watch(watcher);
  demo.page.requestAnimationFrame(() => ran++);
  demo.frame();
  assert.deepEqual([ran, drawn], [2, [demo.canvas]]);
  stop();
  demo.page.requestAnimationFrame(() => ran++);
  demo.page.cancelAnimationFrame(demo.page.requestAnimationFrame(() => assert.fail('it was called off')));
  demo.frame();
  assert.deepEqual([ran, drawn.length], [3, 1]);
});

test('a demo that is covered goes on at the pace of the window that watches, and draws nothing twice', () => {
  const [demo, host] = [makePage(), makePage()];
  const frames = framesOf(demo.page);
  const { drawn, watcher } = watcherIn(host.page);
  let ran = 0;
  demo.page.document.hidden = true;
  demo.page.requestAnimationFrame(() => ran++);
  const stop = frames.watch(watcher);
  host.frame();
  assert.deepEqual([ran, drawn.length], [1, 1]);
  // Its own frame, that comes when it is uncovered, has already been used.
  demo.frame();
  assert.equal(ran, 1);
  stop();
  demo.page.requestAnimationFrame(() => ran++);
  host.frame();
  assert.equal(ran, 1);
});

test('a picture that fails never stops the demo, and an error of the demo reaches its own page', () => {
  const demo = makePage();
  const frames = framesOf(demo.page);
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    let tries = 0;
    frames.watch({ host: makePage().page, draw: () => { tries++; throw new Error('no picture'); } });
    let ran = 0;
    for (let i = 0; i < 2; i++) {
      demo.page.requestAnimationFrame(() => ran++);
      demo.frame();
    }
    assert.deepEqual([ran, tries], [2, 1]);
  } finally {
    console.warn = warn;
  }
  demo.page.requestAnimationFrame(() => { throw new Error('broken'); });
  demo.frame();
  assert.equal(demo.errors.length, 1);
});

test('a demo only gets events of its own page, as Compose refuses those of another window', () => {
  const demo = makePage();
  framesOf(demo.page).watch(watcherIn(makePage().page).watcher)();
  assert.deepEqual(demo.got.map((event) => [event.type, event instanceof demo.page.Event]), [['resize', true]]);
});
