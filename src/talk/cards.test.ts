import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from '../format';
import { slideCards } from './cards';

test('one card for each line of the slide’s notes, and where each step begins', () => {
  const [scene] = parseDeck(':: scene A\nx\n:: say\nOne\n\n- Two\n:: beat\ny\n:: beat\nz\n:: say\n3. Three').scenes;
  assert.deepEqual(slideCards(scene), { cards: [['One'], ['Two'], ['Three']], starts: [0, 2, 2] });
});

test('a picture is on the card of its line, or has a card of its own', () => {
  const [scene] = parseDeck(':: scene A\nx\n:: say\n- See ![a](a.png)\n![b](b.png)\nThree').scenes;
  assert.deepEqual(slideCards(scene).cards, [['See', { src: 'a.png', alt: 'a' }], [{ src: 'b.png', alt: 'b' }], ['Three']]);
});

test('no notes, no cards', () => {
  assert.deepEqual(slideCards(parseDeck(':: scene A\nx').scenes[0]), { cards: [], starts: [0] });
});
