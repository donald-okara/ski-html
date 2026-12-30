import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from '../format';
import { follow, type Held } from './Carried';

const deck = (into: string, second = ':: demo app live') => parseDeck(`:: scene A\n:: demo app live\n:: demo clock\n:: scene B\n:: transition ${into}\n${second}\n:: scene C\nHi`);
let boxes = 0;
const step = (from: Held | undefined, to: ReturnType<typeof deck>, scene: number, beat = 0, travels = true) =>
  follow(to, { scene, beat }, from, () => travels, () => ({ box: ++boxes }) as unknown as HTMLElement);
const show = ({ pieces }: Held) => pieces.map(({ demo, leaving }) => `${demo.name}${leaving ? ' leaves' : ''}`);

test('a morph takes the same demo along, and lets the other one go when it is over', () => {
  const talk = deck('morph');
  const a = step(undefined, talk, 0);
  const b = step(a, talk, 1);
  assert.deepEqual(show(b), ['app', 'clock leaves']);
  assert.equal(b.pieces[0].host, a.pieces[0].host);
  assert.equal(b.pieces[0].id, a.pieces[0].id);
  // Pressing on before it is over leaves nothing of the first slide.
  assert.deepEqual(show(step(b, talk, 2)), []);
  const back = step(b, talk, 0);
  assert.equal(back.pieces[0].host, a.pieces[0].host);
  assert.notEqual(back.pieces[1].host, a.pieces[1].host);
});

test('any other way in, or a browser that would start it again, gets a new one', () => {
  const start = (into: string, travels = true) => {
    const talk = deck(into);
    const a = step(undefined, talk, 0);
    const b = step(a, talk, 1, 0, travels);
    return { same: b.pieces[0].host === a.pieces[0].host, show: show(b) };
  };
  assert.deepEqual(start('fade'), { same: false, show: ['app', 'app leaves', 'clock leaves'] });
  assert.deepEqual(start('morph', false), { same: false, show: ['app', 'app leaves', 'clock leaves'] });
  assert.deepEqual(start('none'), { same: false, show: ['app'] });
});

test('a demo that is still to come has nothing to move', () => {
  const talk = deck('morph', 'Hi\n:: beat\n:: demo app live');
  const a = step(undefined, talk, 0);
  const b = step(a, talk, 1);
  assert.notEqual(b.pieces[0].host, a.pieces[0].host);
  assert.equal(b.pieces[0].shown, false);
  const next = step(b, talk, 1, 1);
  assert.equal(next.pieces[0].host, b.pieces[0].host);
  assert.equal(next.pieces[0].shown, true);
});

test('the same slide from a text that was read again keeps its demos', () => {
  const a = step(undefined, deck('morph'), 0);
  assert.deepEqual(step(a, deck('morph'), 0).pieces.map(({ host }) => host), a.pieces.map(({ host }) => host));
});
