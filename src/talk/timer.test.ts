import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMinute, elapsed, fresh, mood, readTimer, start, toggle, totalTime, clockText } from './timer';

const MIN = 60_000;

test('starts, pauses and carries on', () => {
  let timer = toggle(fresh, 1000);
  assert.equal(elapsed(timer, 4000), 3000);
  timer = toggle(timer, 4000);
  assert.equal(elapsed(timer, 99_000), 3000);
  timer = toggle(timer, 100_000);
  assert.equal(elapsed(timer, 101_000), 4000);
});

test('the first move starts it once, and never restarts one that was paused', () => {
  const running = start(fresh, 0);
  assert.equal(running.startedAt, 0);
  const paused = toggle(running, 5000);
  assert.equal(start(paused, 9000), paused);
});

test('a minute more, a minute less, and never less than already used', () => {
  const talk = 20 * MIN;
  assert.equal(totalTime(addMinute(fresh, 1, talk, 0), talk), 21 * MIN);
  assert.equal(totalTime(addMinute(fresh, -1, talk, 0), talk), 19 * MIN);
  const late = start(fresh, 0);
  const cut = addMinute(late, -1, talk, 19.5 * MIN);
  assert.equal(totalTime(cut, talk), 19.5 * MIN);
});

test('with no time in the text it counts up, until a minute is added', () => {
  assert.equal(totalTime(fresh, undefined), null);
  const timer = addMinute(start(fresh, 0), 1, undefined, 2.5 * MIN);
  assert.equal(totalTime(timer, undefined), 4 * MIN);
  assert.equal(addMinute(fresh, -1, undefined, 0), fresh);
});

test('yellow in the last third, red at the end', () => {
  assert.equal(mood(10 * MIN, 21 * MIN), 'fine');
  assert.equal(mood(14 * MIN, 21 * MIN), 'soon');
  assert.equal(mood(21 * MIN, 21 * MIN), 'over');
  assert.equal(mood(99 * MIN, null), 'fine');
});

test('clock text', () => {
  assert.equal(clockText(0), '0:00');
  assert.equal(clockText(61_000), '1:01');
  assert.equal(clockText(-61_000), '−1:01');
  assert.equal(clockText(3_661_000), '1:01:01');
});

test('a saved timer is checked before it is used', () => {
  assert.deepEqual(readTimer({ startedAt: 5, banked: 6, extra: 7 }), { startedAt: 5, banked: 6, extra: 7 });
  for (const junk of [null, 4, {}, { startedAt: 'x', banked: 1, extra: 1 }, { startedAt: null, banked: NaN, extra: 1 }]) assert.deepEqual(readTimer(junk), fresh);
});
