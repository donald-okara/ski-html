import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swipeDirection } from './swipe';

test('a swipe is long enough and mostly one way', () => {
  assert.equal(swipeDirection(-80, 10), 'left');
  assert.equal(swipeDirection(80, -10), 'right');
  assert.equal(swipeDirection(5, -90), 'up');
  assert.equal(swipeDirection(5, 90), 'down');
  assert.equal(swipeDirection(-60, 0), null);
  assert.equal(swipeDirection(-80, 75), null);
});
