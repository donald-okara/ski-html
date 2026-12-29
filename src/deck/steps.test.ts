import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from '../format/parseDeck';
import { deckSteps, stepFromHash } from './steps';

const deck = parseDeck(':: scene One\na\n:: beat\nb\n:: scene Two\nc');

test('every beat is one step', () => {
  assert.deepEqual(deckSteps(deck), [{ scene: 0, beat: 0 }, { scene: 0, beat: 1 }, { scene: 1, beat: 0 }]);
});

test('links find a scene by title or number, and ignore anything else', () => {
  assert.equal(stepFromHash(deck, '#two'), 2);
  assert.equal(stepFromHash(deck, '#2'), 2);
  for (const hash of ['', '#', '#nope', '#99', '#0', '#%E0%A4%A']) assert.equal(stepFromHash(deck, hash), -1);
});
