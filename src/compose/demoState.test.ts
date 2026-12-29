import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoReducer, demoStart, readMessage, type DemoState } from './demoState';

const run = (state: DemoState, ...events: Parameters<typeof demoReducer>[1][]) => events.reduce(demoReducer, state);
const fresh: DemoState = { showing: 'still', waiting: false, broken: [] };

test('readers get the picture first, and live only when they ask', () => {
  assert.deepEqual(demoStart({ place: 'reader', small: false, liveBuilt: true }), { start: 'still', offers: ['live', 'clip'] });
});

test('a small screen, or a site without the live build, offers the clip only', () => {
  assert.deepEqual(demoStart({ place: 'reader', small: true, liveBuilt: true }).offers, ['clip']);
  assert.deepEqual(demoStart({ place: 'reader', small: false, liveBuilt: false }).offers, ['clip']);
});

test('the writer can limit what readers are offered', () => {
  assert.deepEqual(demoStart({ place: 'reader', show: 'clip', small: false, liveBuilt: true }).offers, ['clip']);
  assert.deepEqual(demoStart({ place: 'reader', show: 'still', small: false, liveBuilt: true }).offers, []);
});

test('the stage plays the clip unless the writer chose another version', () => {
  assert.equal(demoStart({ place: 'stage', small: false, liveBuilt: true }).start, 'clip');
  assert.equal(demoStart({ place: 'stage', show: 'live', small: false, liveBuilt: true }).start, 'live');
  assert.equal(demoStart({ place: 'stage', show: 'still', small: false, liveBuilt: true }).start, 'still');
});

test('previews only ever show the picture', () => {
  assert.deepEqual(demoStart({ place: 'preview', show: 'live', small: false, liveBuilt: true }), { start: 'still', offers: [] });
});

test('the picture stays up until live says it is ready', () => {
  const waiting = run(fresh, { type: 'ask', version: 'live' });
  assert.deepEqual(waiting, { showing: 'still', waiting: true, broken: [] });
  assert.deepEqual(run(waiting, { type: 'ready' }), { showing: 'live', waiting: false, broken: [] });
});

test('live falls back to the clip, and the clip to the picture', () => {
  const clip = run(fresh, { type: 'ask', version: 'live' }, { type: 'failed', version: 'live' });
  assert.deepEqual(clip, { showing: 'clip', waiting: false, broken: ['live'] });
  assert.deepEqual(run(clip, { type: 'failed', version: 'clip' }), { showing: 'still', waiting: false, broken: ['live', 'clip'] });
});

test('live that breaks after it was ready falls back too', () => {
  assert.equal(run(fresh, { type: 'ask', version: 'live' }, { type: 'ready' }, { type: 'failed', version: 'live' }).showing, 'clip');
});

test('a clip that is already known to be broken is skipped', () => {
  const state = run(fresh, { type: 'ask', version: 'clip' }, { type: 'failed', version: 'clip' }, { type: 'ask', version: 'live' }, { type: 'failed', version: 'live' });
  assert.deepEqual(state, { showing: 'still', waiting: false, broken: ['clip', 'live'] });
});

test('asking again for a broken version goes straight to the next one', () => {
  const failed = run(fresh, { type: 'ask', version: 'live' }, { type: 'failed', version: 'live' }, { type: 'ask', version: 'still' });
  assert.deepEqual(run(failed, { type: 'ask', version: 'live' }), { showing: 'clip', waiting: false, broken: ['live'] });
});

test('late news about live is ignored', () => {
  const failed = run(fresh, { type: 'ask', version: 'live' }, { type: 'failed', version: 'live' });
  assert.equal(run(failed, { type: 'ready' }).showing, 'clip');
  const changedMind = run(fresh, { type: 'ask', version: 'live' }, { type: 'ask', version: 'clip' });
  assert.equal(run(changedMind, { type: 'ready' }).showing, 'clip');
  assert.equal(run(changedMind, { type: 'failed', version: 'live' }).showing, 'clip');
});

test('reads ready, failed and deck keys, and nothing else', () => {
  assert.deepEqual(readMessage({ ski: 1, type: 'ready' }), { type: 'ready' });
  assert.deepEqual(readMessage({ ski: 1, type: 'failed', reason: 'x' }), { type: 'failed', reason: 'x' });
  assert.deepEqual(readMessage({ ski: 1, type: 'key', key: 'PageDown' }), { type: 'key', key: 'PageDown' });
  for (const junk of [null, 'ready', {}, { type: 'ready' }, { ski: 1, type: 'key', key: 'a' }, { ski: 1, type: 'key' }, { ski: 1, type: 'no' }]) {
    assert.equal(readMessage(junk), null);
  }
});
