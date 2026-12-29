import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from '../../format';
import { splitLines } from '../text/lines';
import { outline } from '../text/outline';
import { firstChange, onStage, placeOf } from './place';
import { clock, planTimes, typedTime } from './time';

const TEXT = ':: time 10\n\n:: scene One\n:: time 4\nHi\n:: beat\n:: beat\nThere\n\n:: scene\n\n:: scene Two\nBye\n\n:: scene Three\nEnd';
const read = (text: string) => ({ deck: parseDeck(text), out: outline(splitLines(text)) });

test('the stage shows the step being worked on, or the one before an empty step', () => {
  const { deck, out } = read(TEXT);
  assert.deepEqual(onStage(deck, out, { slide: 0, step: 0 }), { scene: 0, beat: 0 });
  assert.deepEqual(onStage(deck, out, { slide: 0, step: 1 }), { scene: 0, beat: 0 });
  assert.deepEqual(onStage(deck, out, { slide: 0, step: 2 }), { scene: 0, beat: 1 });
  assert.equal(onStage(deck, out, { slide: 1, step: 0 }), null, 'a slide with nothing on it');
  assert.deepEqual(onStage(deck, out, { slide: 2, step: 0 }), { scene: 1, beat: 0 });
});

test('undo can go to what it changed', () => {
  const { out } = read(TEXT);
  assert.deepEqual(placeOf(out, firstChange(TEXT, TEXT.replace('There', 'Where'))), { slide: 0, step: 2 });
  assert.deepEqual(placeOf(out, firstChange(TEXT, TEXT.replace('Bye', 'By'))), { slide: 2, step: 0 });
  assert.deepEqual(placeOf(out, 0), { slide: 0, step: 0 });
});

test('slides without a time share what is left', () => {
  const { deck, out } = read(TEXT);
  assert.deepEqual(planTimes(deck, out), { slides: [240, null, 180, 180], named: 240, sharing: 2, over: -360 });
  const none = read(TEXT.replace(':: time 10\n', ''));
  assert.deepEqual(planTimes(none.deck, none.out).slides, [240, null, null, null]);
  assert.equal(planTimes(none.deck, none.out).over, null);
});

test('times are read as people write them', () => {
  assert.deepEqual(['2', '1:30', '90 sec', '', 'soon'].map(typedTime), [120, 90, 90, null, undefined]);
  assert.equal(clock(89.6), '1:30');
});
