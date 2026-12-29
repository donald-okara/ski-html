import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from '../format';
import { pace, planSteps } from './plan';

const MIN = 60_000;
const deck = parseDeck(':: time 10\n:: scene A\n:: time 2\nx\n:: beat\ny\n:: scene B\nx\n:: scene C\nx');

test('scenes with a time keep it, and the rest share what is left', () => {
  assert.deepEqual(planSteps(deck, 10 * MIN), [0, 1, 2, 6, 10].map((m) => m * MIN));
});

test('one more minute goes to the scenes that share', () => {
  assert.deepEqual(planSteps(deck, 11 * MIN), [0, 1, 2, 6.5, 11].map((m) => m * MIN));
});

test('when the scenes need more than there is, they all shrink', () => {
  const full = parseDeck(':: scene A\n:: time 3\nx\n:: scene B\n:: time 1\nx');
  assert.deepEqual(planSteps(full, 2 * MIN), [0, 1.5 * MIN, 2 * MIN]);
  // Spare time is left at the end, not added to scenes that said what they need.
  assert.deepEqual(planSteps(full, 5 * MIN), [0, 3 * MIN, 4 * MIN]);
});

test('ahead, behind, or neither', () => {
  const plan = planSteps(deck, 10 * MIN);
  assert.equal(pace(plan, 3, 3 * MIN), 3 * MIN, 'on C, which starts at 6:00');
  assert.equal(pace(plan, 2, 4 * MIN), 0, 'B runs from 2:00 to 6:00');
  assert.equal(pace(plan, 2, 7 * MIN), -1 * MIN);
});
