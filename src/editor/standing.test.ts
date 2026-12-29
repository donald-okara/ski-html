import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck, type Cue, type Standing } from '../format';
import { wordsFor, type Character, type Theme } from '../theme';
import { lookFor } from './look';
import { lineOf, placePeople, standingOn, wordOf, writeLine } from './standing';
import { makeEdits } from './text/edits';
import { splitLines } from './text/lines';
import { outline } from './text/outline';
import { randomTalks } from './text/testTalks';

const cue = (start: string, lasts: Cue['lasts'] = 'scene'): Cue => ({ start, lasts, read: (value) => (value === 'none' ? { value: null } : { value }) });
const someone = (id: string, cues: Record<string, Cue>): Character => ({ id, name: id, Component: () => null, shows: ({ pose }) => pose !== null, cues });
const fox = someone('fox', { pose: cue('sit') });
const owl = someone('owl', { pose: cue('perch'), hat: cue('cap', 'deck') });
const theme: Theme = { name: 'Day', character: fox, cues: fox.cues };
const ski = { theme, themes: [], characters: [fox, owl].map((character) => ({ id: character.id!, name: character.id!, cues: character.cues, character })) };
const words = wordsFor(ski);
const at = (text: string) => {
  const known = lookFor(text, ski).words;
  const edit = makeEdits(known);
  const { slides } = outline(splitLines(text), known);
  return { edit, slides, on: (slide = 0) => standingOn(text, slides[slide], words) };
};
const pair: Standing[] = [{ id: 'fox', side: 'left' }, { id: 'owl', side: 'right' }];

test('a slide says what it asks for, what the talk says, and who it is', () => {
  const text = ':: mascot off\n\n:: scene A\nHi\n\n:: scene B\n:: mascot on\n:: character fox, owl\nHo';
  assert.deepEqual(at(text).on(0), { asks: undefined, talk: false, hidden: false, on: false, people: [{ id: 'fox', side: 'right' }] });
  assert.deepEqual(at(text).on(1), { asks: 'on', talk: false, hidden: false, on: true, people: pair });
  assert.equal(at(`:: hide mascots\n${text}`).on(1).hidden, true);
  // Words above the first scene: these lines are about the talk.
  assert.equal(at(':: mascot off\nHi').on(0).asks, undefined);
});

test('the three choices write one line below the scene, or none', () => {
  const text = ':: mascot off\n\n:: scene A\n:: pose run\nHi';
  const on = at(text).edit.setSlideCue(text, 0, 'mascot', 'on');
  assert.equal(on, ':: mascot off\n\n:: scene A\n:: mascot on\n:: pose run\nHi');
  const off = at(on).edit.setSlideCue(on, 0, 'mascot', 'off');
  assert.equal(off, on.replace(':: mascot on', ':: mascot off'));
  assert.equal(at(off).edit.setSlideCue(off, 0, 'mascot', null), text);
  // An opening without a scene gets one, or the line would be about the talk.
  assert.equal(at('Hi').edit.setSlideCue('Hi', 0, 'mascot', 'off'), ':: scene\n:: mascot off\nHi');
  assert.equal(at('Hi').edit.setSlideCue('Hi', 0, 'mascot', null), 'Hi');
});

test('people on a slide, and only when they are not the usual one', () => {
  const text = ':: scene A\nHi';
  const two = placePeople(at(text).edit, text, 0, pair, words);
  assert.equal(two, ':: scene A\n:: character fox left, owl right\nHi');
  assert.equal(placePeople(at(two).edit, two, 0, [{ id: 'fox', side: 'right' }], words), text);
});

test('each of two has their own pose, and the first keeps the one without a name', () => {
  const text = ':: scene A\n:: character fox, owl\n:: pose run\nHi';
  const { edit, slides } = at(text);
  const step = slides[0].steps[0];
  assert.deepEqual([wordOf('pose', 'fox', pair, words).read(step), wordOf('pose', 'owl', pair, words).read(step)], ['run', undefined]);
  const next = wordOf('pose', 'owl', pair, words).write(edit, text, 0, 0, 'fly');
  assert.equal(next, ':: scene A\n:: character fox, owl\n:: pose run\n:: pose owl fly\nHi');
  assert.equal(wordOf('pose', 'fox', pair, words).write(at(next).edit, next, 0, 0, 'sit'), next.replace(':: pose run', ':: pose fox sit'));
  assert.equal(wordOf('pose', 'owl', pair, words).write(at(next).edit, next, 0, 0, null), text);
  // Only the owl has a hat, so it needs no name to be found.
  assert.equal(wordOf('hat', 'owl', pair, words).read(at(':: scene A\n:: character fox, owl\n:: hat top\nHi').slides[0].steps[0]), 'top');
});

test('a line, with a name only where it is needed', () => {
  const text = ':: scene A\nHi';
  const one: Standing[] = [{ id: 'fox', side: 'right' }];
  const said = writeLine(at(text).edit, text, 0, 0, { who: 'fox', text: 'Note: hello' }, one, words);
  assert.equal(said, ':: scene A\n:: line Note: hello\nHi');
  assert.deepEqual(lineOf(at(said).slides[0], 0, one, words), { who: 'fox', text: 'Note: hello' });
  assert.equal(writeLine(at(said).edit, said, 0, 0, { who: 'fox', text: ' ' }, one, words), text);
  assert.match(writeLine(at(text).edit, text, 0, 0, { who: 'fox', text: 'owl: hoot' }, one, words), /:: line fox: owl: hoot/);
  const two = ':: scene A\n:: character fox, owl\n:: line fox: Hi\n:: beat\nHo';
  // The next step offers the other one.
  assert.deepEqual(lineOf(at(two).slides[0], 1, pair, words), { who: 'owl', text: '' });
  assert.equal(writeLine(at(two).edit, two, 0, 1, { who: 'owl', text: 'Ho ho' }, pair, words), ':: scene A\n:: character fox, owl\n:: line fox: Hi\n:: beat\n:: line owl: Ho ho\nHo');
});

test('deleting the first step keeps what is about the slide', () => {
  const text = ':: scene A\n:: mascot on\n:: character owl\n:: pose fly\n:: line Hoot\nHi\n\n:: beat\nHo';
  assert.equal(at(text).edit.removeStep(text, 0, 0), ':: scene A\n:: mascot on\n:: character owl\nHo');
});

test('on random talks, the editor and the parser see the same people', () => {
  for (const text of randomTalks(3000)) {
    const { edit, slides } = at(text);
    const deck = parseDeck(text, words);
    slides.forEach((slide, i) => {
      const scene = deck.scenes.find((one) => one.line === (slide.head ?? 0) + 1);
      const { on, hidden } = standingOn(text, slide, words);
      if (scene) assert.equal(scene.standing?.length !== 0, on && !hidden, JSON.stringify([text, i]));
      for (const [word, value] of [['mascot', 'on'], ['mascot', 'off'], ['character', 'owl left']]) {
        const next = edit.setSlideCue(text, i, word, value);
        const now = at(next).slides[i];
        assert.equal(now.steps[0].cues.filter((cue) => cue.word === word).at(-1)?.written, value, JSON.stringify([text, i, next]));
        assert.equal(at(next).slides.length, slides.length, JSON.stringify([text, i, next]));
      }
    });
  }
});
