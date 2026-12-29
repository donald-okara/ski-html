import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, begin, clearBoard, isBlank, KEEP, move, readState, save, startOver, switchScheme, undo, zoomBy } from './talkState';

test('moving starts the clock, puts the whiteboard away and shows the screen again', () => {
  const open = apply(apply(begin, { board: { open: true, text: 'hi' } }), { blank: true });
  const moved = apply(open, move(open, 1, 5, 1000)!);
  assert.equal(moved.index, 1);
  assert.equal(moved.timer.startedAt, 1000);
  assert.equal(moved.board.open, false);
  assert.equal(moved.board.text, 'hi');
  assert.equal(moved.blank, false);
});

test('there is nothing before the first step or after the last', () => {
  assert.equal(move(begin, -1, 5, 0), null);
  assert.equal(move({ ...begin, index: 4 }, 5, 5, 0), null);
  assert.equal(move(begin, 99, 5, 0)!.index, 4);
});

test('ink arrives in pieces and joins up', () => {
  const state = [[1, 2], [3, 4]].reduce((s, points) => apply(s, { ink: { id: 'a', pen: 1, points } }), begin);
  assert.deepEqual(state.board.strokes, [{ id: 'a', pen: 1, points: [1, 2, 3, 4] }]);
  assert.equal(apply(state, { ink: { id: 'b', pen: 0, points: [9, 9] } }).board.strokes.length, 2);
});

test('clearing wipes everything, and undo brings it back', () => {
  const full = apply(apply(begin, { board: { text: 'hi' } }), { ink: { id: 'a', pen: 0, points: [1, 1] } });
  const clear = apply(full, clearBoard(full));
  assert.ok(isBlank(clear.board));
  const back = apply(clear, undo(clear));
  assert.equal(back.board.text, 'hi');
  assert.equal(back.board.strokes.length, 1);
  assert.equal(apply(back, undo(back)).board.strokes.length, 0, 'then it takes back the last line');
});

test('clearing an empty board keeps what undo would bring back', () => {
  const full = apply(begin, { board: { text: 'hi' } });
  const once = apply(full, clearBoard(full));
  const twice = apply(once, clearBoard(once));
  assert.equal(apply(twice, undo(twice)).board.text, 'hi');
});

test('text zoom moves in tenths between 80% and 160%', () => {
  assert.equal(zoomBy(1, 1), 1.1);
  assert.equal(zoomBy(1.6, 1), 1.6);
  assert.equal(zoomBy(0.8, -1), 0.8);
  assert.equal(zoomBy(1.4, 0), 1);
});

test('a reload gets the same talk back', () => {
  const state = apply(begin, { index: 3, zoom: 1.2, timer: { startedAt: 5, banked: 0, extra: 60000 }, board: { text: 'x', open: true } });
  assert.deepEqual(readState(save(state, 1000), 10, 2000), state);
});

test('an old, broken or missing save starts fresh', () => {
  assert.deepEqual(readState(save({ ...begin, index: 3 }, 0), 10, KEEP + 1), begin);
  for (const junk of [null, '', '{', '4', 'null', '{"at":1}', '{"at":1,"state":{"index":"x","board":{"strokes":[{}]}}}']) assert.deepEqual(readState(junk, 10, 2), begin);
});

test('a talk that got shorter since stays on its last step', () => {
  assert.equal(readState(save({ ...begin, index: 9 }, 0), 4, 1).index, 3);
});

test('each window has its own look, and starting again keeps both', () => {
  const start = apply(begin, { index: 3, board: { text: 'x' } });
  const slides = apply(start, switchScheme(start, 'slides'));
  assert.deepEqual(slides.dark, { presenter: true, slides: true });
  assert.equal(slides.board.dark, null, 'the board follows its window');
  const both = apply(slides, switchScheme(slides, 'presenter'));
  assert.deepEqual(both.dark, { presenter: false, slides: true });
  assert.deepEqual(apply(both, switchScheme(both, 'slides')).dark, { presenter: false, slides: false });
  assert.deepEqual(apply(slides, startOver(slides)), { ...begin, dark: slides.dark });
});

test('two windows switching at the same moment both count', () => {
  const [mine, theirs] = [switchScheme(begin, 'presenter'), switchScheme(begin, 'slides')];
  assert.deepEqual(apply(apply(begin, mine), theirs), apply(apply(begin, theirs), mine));
});

test('the looks are remembered for longer than the talk', () => {
  const saved = save({ ...begin, index: 3, dark: { presenter: false, slides: true } }, 0);
  assert.deepEqual(readState(saved, 10, KEEP + 1), { ...begin, dark: { presenter: false, slides: true } });
});

test('your window starts dark and the slides light, until someone chooses', () => {
  const looks = { presenter: true, slides: false };
  assert.deepEqual(readState(null, 4, 0).dark, looks);
  const saved = (dark?: unknown) => readState(JSON.stringify({ at: 0, state: { index: 1, dark } }), 4, 1).dark;
  assert.deepEqual(saved(), looks, 'a talk saved before there were looks');
  assert.deepEqual(saved({ presenter: 'no', slides: true }), { presenter: true, slides: true });
  assert.deepEqual(saved({ presenter: false }), { presenter: false, slides: false });
});
