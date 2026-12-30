import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deckPlainText, parseDeck, themeOf, transitionOf, withTheme, withTransition } from './index';
import type { Cue } from './types';

const word = (start: string): Cue => ({ start, lasts: 'scene', read: (written) => ({ value: written === 'none' ? null : written }) });
const day = { sun: word('up') };
const themes = [{ id: 'day', cues: day }, { id: 'night', cues: { moon: word('full') }, words: ['owl'] }];
const parse = (text: string) => parseDeck(text, { cues: day, themes });

test('a line above the first scene chooses the look, and its words', () => {
  const deck = parse(':: time 5\n:: Theme Night\n\n:: scene A\n:: moon new\nHi');
  assert.equal(deck.theme, 'night');
  assert.deepEqual(deck.scenes.map((scene) => scene.beats[0].cues), [{ moon: 'new' }]);
  assert.deepEqual(deck.problems, []);
});

test('without the line nothing changes', () => {
  const deck = parse(':: scene A\n:: sun down\nHi');
  assert.equal('theme' in deck, false);
  assert.deepEqual(deck.scenes[0].beats[0].cues, { sun: 'down' });
});

test('words of the other look are skipped without a warning, and never shown', () => {
  const text = ':: theme night\n:: scene A\n:: sun down\n:: moon new\nHi\n:: scene B\n:: owl two\nBye';
  assert.deepEqual(parse(text).problems, []);
  assert.equal(deckPlainText(text, { cues: day, themes }), 'A\nHi\nB\nBye');
  const back = parse(text.replace('night', 'day'));
  assert.deepEqual(back.problems, []);
  assert.deepEqual(back.scenes[0].beats[0].cues, { sun: 'down' });
});

test('a real mistake is still explained', () => {
  assert.match(parse(':: scene A\n:: mon new\nHi').problems[0].message, /"::? ?:: mon"|":: mon" is not a command/);
  assert.match(parse(':: theme nigth\n:: scene A\nHi').problems[0].message, /no theme called "nigth", so the usual one is used\. Choose day or night/);
  assert.match(parse(':: theme\n:: scene A\nHi').problems[0].message, /Say which theme/);
  assert.match(parse(':: scene A\n:: theme night\nHi').problems[0].message, /above the first scene/);
  assert.match(parse(':: theme day\n:: theme night\n:: scene A\nHi').problems[0].message, /already a theme/);
});

test('an unknown look keeps the usual words', () => {
  const deck = parse(':: theme fog\n:: scene A\n:: sun down\nHi');
  assert.equal(deck.theme, undefined);
  assert.equal(deck.scenes[0].beats[0].cues.sun, 'down');
});

test('one line leaves the character out of a whole deck', () => {
  assert.equal(parse(':: character off\n:: scene A\nHi').character, false);
  assert.equal('character' in parse(':: scene A\nHi'), false);
  assert.match(parse(':: scene A\n:: character off\nHi').problems[0].message, /above the first scene/);
  assert.match(parse(':: character maybe\n:: scene A\nHi').problems[0].message, /character off/);
});

test('the commands find the same theme as the parser', () => {
  for (const [text, id] of [
    [':: theme night\n:: scene A', 'night'], ['```\n:: theme night\n```\n:: scene A', undefined], ['````\n```\n:: theme night\n````\n:: scene A', undefined],
    [':: scene A\n:: theme night', undefined], ['Words\r\n::theme NIGHT\r\n:: scene A', 'night'], [':: say\n:: theme night', undefined], ['', undefined],
  ] as [string, string | undefined][]) {
    assert.equal(themeOf(text), id, text);
    assert.equal(parse(text).theme, id, text);
  }
});

test('switching changes one line and nothing else', () => {
  const text = ':: time 5\n:: sun down\n\n:: scene A\nHi';
  const night = withTheme(text, 'night');
  assert.equal(night, `:: theme night\n${text}`);
  assert.equal(withTheme(night, 'day'), `:: theme day\n${text}`);
  assert.equal(withTheme(night, null), text);
  assert.equal(withTheme(':: scene A\nHi', 'day'), ':: theme day\n\n:: scene A\nHi');
  assert.equal(withTheme(withTheme(':: scene A\nHi', 'day'), null), ':: scene A\nHi');
  assert.equal(withTheme(':: time 5\r\n:: theme day\r\n:: scene A', 'night'), ':: time 5\r\n:: theme night\r\n:: scene A');
  assert.equal(withTheme(text, null), text);
  // Whatever ends the lines, and with a mark at the start that some Windows programs leave.
  assert.equal(withTheme(':: scene A\r\nHi', 'day'), ':: theme day\r\n\r\n:: scene A\r\nHi');
  assert.equal(withTheme('\uFEFF:: theme day\r:: scene A', 'night'), '\uFEFF:: theme night\r:: scene A');
  assert.equal(themeOf('\uFEFF:: theme day'), 'day');
  // The same words in code are only words.
  assert.equal(withTheme('```\n:: theme day\n```\n:: theme day\n:: scene A', 'night'), '```\n:: theme day\n```\n:: theme night\n:: scene A');
});

// ------------------------------------------------------------- Transitions

const kinds = (text: string) => parse(text).scenes.map(({ transition }) => transition);

test('a transition above the first scene is for every slide, and a slide can have its own', () => {
  const text = ':: Transition Fade\n:: scene A\nHi\n:: scene B\n:: transition morph\nHo\n:: scene C\n:: transition none\nHa';
  assert.deepEqual(kinds(text), ['fade', 'morph', undefined]);
  assert.deepEqual(parse(text).problems, []);
});

test('a deck without a transition reads exactly as before', () => {
  assert.ok(parse(':: scene A\nHi').scenes.every((scene) => !('transition' in scene)));
  assert.ok(parse(':: transition none\n:: scene A\nHi').scenes.every((scene) => !('transition' in scene)));
});

test('an unknown transition is explained with its line, and the slide has none', () => {
  const deck = parse(':: transition fade\n:: scene A\nHi\n:: scene B\n:: transition mroph\nHo');
  assert.deepEqual(deck.scenes.map(({ transition }) => transition), ['fade', undefined]);
  assert.deepEqual(deck.problems, [{ line: 5, message: 'There is no transition called "mroph", so this slide has none. Did you mean "morph"? Choose none, fade, slide or morph.' }]);
  assert.match(parse(':: transition spin\n:: scene A\nHi').problems[0].message, /called "spin", so the talk has none\. Choose none/);
  assert.deepEqual(kinds(':: transition spin\n:: scene A\nHi'), [undefined]);
  assert.match(parse(':: scene A\n:: transition\nHi').problems[0].message, /Say which transition/);
});

test('a transition is for the whole slide, so below a step it is explained and skipped', () => {
  const deck = parse(':: scene A\nHi\n:: beat\n:: transition fade\nHo');
  assert.deepEqual(deck.scenes.map(({ transition }) => transition), [undefined]);
  assert.match(deck.problems[0].message, /above its first ":: beat"/);
});

test('changing the transition of the talk touches only its own line', () => {
  const text = ':: theme night\n:: mascot off\n\n:: scene A\n:: transition slide\nHi';
  const on = withTransition(text, 'fade');
  assert.equal(on, ':: theme night\n:: mascot off\n:: transition fade\n\n:: scene A\n:: transition slide\nHi');
  assert.equal(transitionOf(on), 'fade');
  assert.equal(withTransition(on, 'morph'), on.replace('fade', 'morph'));
  assert.equal(withTransition(on, null), text);
  assert.equal(transitionOf(text), undefined);
});
