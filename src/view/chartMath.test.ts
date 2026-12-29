import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatValue, niceTicks } from './chartMath';

test('ticks are round and cover the data', () => {
  assert.deepEqual(niceTicks(0, 900), [0, 250, 500, 750, 1000]);
  assert.deepEqual(niceTicks(0, 0.3), [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(niceTicks(-3, 4), [-4, -2, 0, 2, 4]);
});

test('flat and all-zero data still give a usable axis', () => {
  assert.equal(niceTicks(5, 5)[0], 0);
  assert.ok(niceTicks(0, 0).length >= 2);
  assert.ok(niceTicks(-5, -5).includes(0));
});

test('units sit where people expect them', () => {
  assert.equal(formatValue(1200, 'ms'), '1,200 ms');
  assert.equal(formatValue(42, '%'), '42%');
  assert.equal(formatValue(-5, '$'), '-$5');
  assert.equal(formatValue(7, ''), '7');
});
