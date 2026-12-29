import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeTheme, characterIn, withHidden } from '../format';
import { charactersIn, wordsFor, type Character, type Theme } from '../theme';
import { characterChoice, chooseCharacter } from './character';
import { lookFor } from './look';
import { randomTalks } from './text/testTalks';

const cue = (start: string) => ({ start, lasts: 'deck' as const, read: (value: string) => ({ value }) });
const someone = (id: string, word: string): Character => ({ id, name: id[0].toUpperCase() + id.slice(1), Component: () => null, shows: () => true, cues: { [word]: cue('red') } });
const fox = someone('fox', 'scarf');
const owl = someone('owl', 'glasses');
const look = (name: string, character?: Character): Theme => ({ name, id: name.toLowerCase(), character, cues: character?.cues });
const day = look('Day', fox);
const night = look('Night', owl);
const choices = [day, night].map((theme) => ({ id: theme.id!, name: theme.name, cues: theme.cues, theme }));
const two = { theme: day, themes: choices };
const words = wordsFor(two);
const shown = (text: string, ski: Parameters<typeof wordsFor>[0] = two) => characterChoice(characterIn(text, wordsFor(ski)), charactersIn(ski));

test('the list has every name, and hiding is a choice of its own', () => {
  assert.deepEqual(shown(':: scene A'), { value: 'fox', options: [{ value: 'fox', label: 'Fox' }, { value: 'owl', label: 'Owl' }] });
  assert.equal(shown(':: character owl\n:: scene A').value, 'owl');
  assert.equal(shown(':: character off\n:: scene A').value, 'fox');
});

test('a name nobody has is shown as it is', () => {
  const { value, options } = shown(':: character cat\n:: scene A');
  assert.deepEqual([value, options[0]], ['?', { value: '?', label: 'cat (not known)' }]);
  // Two of them are shown by name. The box on each slide can change them.
  assert.deepEqual(shown(':: character fox, owl\n:: scene A').options[0], { value: '?', label: 'Fox + Owl' });
  assert.equal(shown(':: character owl left\n:: scene A').value, 'owl');
});

test('a theme with nobody in it says so until someone is chosen', () => {
  const ski = { theme: look('Plain'), themes: choices };
  assert.deepEqual([shown(':: scene A', ski).value, shown(':: scene A', ski).options[0]], ['', { value: '', label: 'Nobody' }]);
  assert.equal(shown(chooseCharacter(':: scene A', 'fox', wordsFor(ski)), ski).value, 'fox');
});

test('choosing writes one line, and the usual character needs none', () => {
  const text = ':: time 5\n\n:: scene A\nHi';
  const owls = chooseCharacter(text, 'owl', words);
  assert.match(owls, /^:: character owl$/m);
  assert.equal(chooseCharacter(owls, 'fox', words), text);
  // Someone hidden stays hidden, and now keeps their name.
  const off = ':: character off\n:: scene A\nHi';
  assert.equal(chooseCharacter(off, 'owl', words), ':: character owl\n:: hide mascots\n:: scene A\nHi');
  assert.equal(withHidden(chooseCharacter(off, 'fox', words), false), ':: scene A\nHi');
});

test('the words follow the character, and the character stays when the theme changes', () => {
  assert.deepEqual(Object.keys(lookFor(':: scene A', two).theme.cues!), ['scarf']);
  assert.deepEqual(Object.keys(lookFor(':: character owl\n:: scene A', two).theme.cues!), ['glasses']);
  const next = lookFor(changeTheme(':: scarf blue\n:: scene A', 'night', words), two);
  assert.deepEqual([next.theme.name, next.cast.id, Object.keys(next.theme.cues!)], ['Night', 'fox', ['scarf']]);
});

test('on random talks, the list shows what was chosen', () => {
  for (const text of randomTalks(2000)) {
    for (const who of ['fox', 'owl']) assert.equal(shown(chooseCharacter(text, who, words)).value, who, JSON.stringify([text, who]));
  }
});
