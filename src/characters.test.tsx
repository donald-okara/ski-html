import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { randomTalks } from './editor/text/testTalks';
import {
  changeTheme, characterIn, characterOf, charactersIn, deckSteps, parseDeck, PlayerFrame, SkiProvider, Stage, themeOf, withCharacter, wordsFor,
  type Character, type CharacterChoice, type Cue, type Theme, type ThemeChoice,
} from './index';

// Two characters and two themes. Any of them can meet.

const word = (start: string, known: string[], lasts: Cue['lasts'] = 'scene'): Cue => ({
  start, lasts, read: (written) => (written === 'none' ? { value: null } : known.includes(written) ? { value: written } : { problem: `No "${written}".` }),
});
const someone = (id: string, cues: Record<string, Cue>): Character => ({
  id, name: id, cues, shows: ({ pose }) => pose !== null,
  Component: ({ cues: now, small }) => <svg data-who={id} data-pose={now.pose} data-hat={now.hat} data-small={small} />,
});
const fox = someone('fox', { pose: word('sit', ['sit', 'run']) });
const owl = someone('owl', { pose: word('perch', ['perch', 'fly']), hat: word('cap', ['cap', 'top'], 'deck') });
const day: Theme = { name: 'Day', id: 'day', character: fox, cues: { ...fox.cues, sun: word('up', ['up', 'down'], 'deck') } };
const night: Theme = { name: 'Night', id: 'night', character: owl, cues: owl.cues };
const bare: Theme = { name: 'Bare', id: 'bare' };
const themes: ThemeChoice[] = [day, night, bare].map((theme) => ({ id: theme.id!, name: theme.name, cues: theme.cues, theme }));
const characters: CharacterChoice[] = [fox, owl].map((character) => ({ id: character.id!, name: character.name!, cues: character.cues, character }));
const ski = { theme: day, themes, characters };
const words = wordsFor(ski);
const parse = (text: string) => parseDeck(text, words);
const cues = (text: string) => parse(text).scenes.map((scene) => scene.beats[0].cues);

test('a line picks the character, and each one brings its own words', () => {
  assert.deepEqual(cues(':: scene A\nHi'), [{ pose: 'sit', sun: 'up' }]);
  assert.deepEqual(cues(':: character OWL\n:: hat top\n:: scene A\n:: pose fly\nHi'), [{ sun: 'up', pose: 'fly', hat: 'top' }]);
  assert.deepEqual(cues(':: theme night\n:: character fox\n:: scene A\n:: pose run\nHi'), [{ pose: 'run' }]);
  assert.equal(parse(':: character owl\n:: scene A\nHi').character, 'owl');
  assert.equal('character' in parse(':: scene A\nHi'), false);
  assert.equal(parse(':: character off\n:: scene A\nHi').character, false);
});

test('words of the other character wait in the text without a warning', () => {
  const text = ':: hat top\n:: scene A\n:: hat cap\nHi';
  assert.deepEqual(parse(text).problems, []);
  assert.deepEqual(parse(`:: theme night\n:: character fox\n${text}`).problems, []);
  assert.deepEqual(cues(`:: character owl\n${text}`), [{ sun: 'up', pose: 'perch', hat: 'cap' }]);
  assert.match(parse(':: scene A\n:: hta top\nHi').problems[0].message, /not a command/);
});

test('an unknown name is explained and leaves the usual one', () => {
  const deck = parse(':: theme night\n:: character bear\n:: scene A\nHi');
  assert.equal(deck.character, undefined);
  assert.deepEqual(deck.scenes[0].beats[0].cues, { pose: 'perch', hat: 'cap' });
  assert.deepEqual(deck.problems, [{ line: 2, message: 'There is no character called "bear", so the usual one is used. Choose fox, owl or off.' }]);
});

test('with one character there is nothing to pick, and the list can be left out', () => {
  const alone = { theme: day, themes: [], characters: [] };
  assert.deepEqual(charactersIn(alone).map(({ id }) => id), ['fox']);
  const deck = parseDeck(':: character owl\n:: scene A\nHi', wordsFor(alone));
  assert.deepEqual([deck.character, deck.scenes[0].beats[0].cues.pose], [undefined, 'sit']);
  assert.match(deck.problems[0].message, /no character called "owl".*Choose fox or off/);
  assert.deepEqual(charactersIn(ski).map(({ id }) => id), ['fox', 'owl']);
});

const draw = (text: string) => {
  const deck = parse(text);
  const step = deckSteps(deck)[0];
  const inside = (node: React.ReactNode) => renderToStaticMarkup(<SkiProvider {...ski}>{node}</SkiProvider>);
  return inside(<><Stage deck={deck} step={step} /><PlayerFrame deck={deck} steps={[step]} index={0} onGo={() => undefined} /></>);
};
const seen = (text: string) => [...draw(text).matchAll(/data-character="(\w+)"><svg data-who="(\w+)" data-pose="(\w+)"/g)].map((m) => m.slice(1).join(' '));

test('any character stands in any theme, on the stage, beside the reader and in the small bar', () => {
  for (const theme of ['day', 'night', 'bare']) {
    for (const [who, pose] of [['fox', 'run'], ['owl', 'fly']]) {
      const text = `:: theme ${theme}\n:: character ${who}\n:: scene A\n:: pose ${pose}\nHi`;
      assert.deepEqual(seen(text), Array(3).fill(`${who} ${who} ${pose}`), text);
      assert.match(draw(text), new RegExp(`data-ski-theme="${theme}"`));
    }
  }
  assert.deepEqual(seen(':: theme bare\n:: scene A\nHi'), []);
  assert.deepEqual(seen(':: theme night\n:: character off\n:: scene A\nHi'), []);
});

test('changing the theme keeps the character, and says so in the text', () => {
  const change = (text: string, id: string | null) => changeTheme(text, id, words);
  assert.equal(change(':: scene A\nHi', 'night'), ':: theme night\n:: character fox\n\n:: scene A\nHi');
  assert.equal(change(':: scene A\nHi', 'day'), ':: theme day\n\n:: scene A\nHi');
  assert.equal(change(':: theme night\n:: scene A', 'bare'), ':: theme bare\n:: character owl\n:: scene A');
  // What the writer chose already stays as it is.
  for (const line of [':: character owl', ':: character off', ':: character bear']) assert.equal(change(`${line}\n:: scene A`, 'night'), `:: theme night\n${line}\n:: scene A`);
  assert.equal(change(':: character on\n:: scene A', 'night'), ':: theme night\n:: character fox\n:: scene A');
});

test('an editor can ask who is there', () => {
  assert.deepEqual(characterIn(':: scene A', words), { id: 'fox', usual: 'fox', written: undefined, off: false });
  assert.deepEqual(characterIn(':: theme night\n:: character Fox', words), { id: 'fox', usual: 'owl', written: 'fox', off: false });
  assert.deepEqual(characterIn(':: character bear', words), { id: 'fox', usual: 'fox', written: 'bear', off: false });
  assert.deepEqual(characterIn(':: character off', words), { id: 'fox', usual: 'fox', written: 'off', off: true });
  assert.deepEqual(characterIn(':: theme bare', words), { id: undefined, usual: undefined, written: undefined, off: false });
});

test('on random talks, one line changes and the parser agrees', () => {
  const others = (text: string) => text.split(/\r\n?|\n/).filter((line) => line.trim() && !/^\uFEFF? {0,3}::\s*(character|theme)\b/i.test(line)).map((line) => line.replace('\uFEFF', ''));
  for (const text of randomTalks(3000)) {
    const at = JSON.stringify(text);
    for (const to of ['fox', 'owl', 'off']) {
      const next = withCharacter(text, to);
      assert.equal(characterOf(next), to, at);
      assert.equal(parse(next).character, to === 'off' ? false : to, at);
      assert.deepEqual(others(next), others(text), at);
      assert.equal(themeOf(next), themeOf(text), at);
    }
    const none = withCharacter(text, null);
    assert.equal(characterOf(none), undefined, at);
    assert.deepEqual(others(none), others(text), at);
    const was = characterIn(text, words);
    for (const to of ['day', 'night', 'bare', null]) {
      const next = changeTheme(text, to, words);
      assert.equal(themeOf(next), to ?? undefined, at);
      assert.deepEqual(others(next), others(text), at);
      if (was.written === undefined && was.id) assert.equal(characterIn(next, words).id, was.id, at);
    }
  }
});
