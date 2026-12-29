import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck, themeOf } from '../format';
import { lookFor } from './look';
import { makeEdits } from './text/edits';
import { splitLines } from './text/lines';
import { outline } from './text/outline';
import { day, night, randomTalks, themes } from './text/testTalks';

const ski = { theme: day, themes };
const parse = (text: string) => parseDeck(text, { cues: day.cues, themes });
const linesOf = (text: string) => splitLines(text).lines.map((line) => line.text);

test('the file says which theme the slides have, and which words there are to choose', () => {
  assert.equal(lookFor(':: scene A', ski).theme, day);
  const now = lookFor(':: theme Night\n:: scene A', ski);
  assert.equal(now.theme, night);
  assert.deepEqual(Object.keys(now.theme.cues!), ['moon']);
  // The other theme's words are still settings, so nobody sees them as something strange on the slide.
  const { slides, settings } = outline(splitLines(':: theme night\n:: hat top\n\n:: scene A\n:: mood loud\nHi'), now.words);
  assert.deepEqual(slides[0].steps[0].items.map((item) => item.kind), ['text']);
  assert.deepEqual(settings.map((one) => one.word), ['theme', 'hat']);
});

test('a theme nobody knows leaves the usual one, and the name can be shown', () => {
  const now = lookFor(':: theme fog\n:: scene A', ski);
  assert.deepEqual([now.theme, now.choice, now.written], [day, undefined, 'fog']);
  assert.match(parse(':: theme fog\n:: scene A\nHi').problems[0].message, /no theme called "fog"/);
});

test('switching writes, changes or removes one line', () => {
  const { setTheme } = makeEdits(lookFor('', ski).words);
  assert.equal(setTheme(':: scene A\nHi', 'night'), ':: theme night\n\n:: scene A\nHi');
  assert.equal(setTheme(':: time 5\r\n:: hat top\r\n\r\n:: scene A', 'night'), ':: time 5\r\n:: hat top\r\n:: theme night\r\n\r\n:: scene A');
  assert.equal(setTheme('\uFEFF:: scene A', 'night'), '\uFEFF:: theme night\n\n:: scene A');
  assert.equal(setTheme(':: time 5\n:: theme  fog\n:: scene A', 'day'), ':: time 5\n:: theme  day\n:: scene A');
  assert.equal(setTheme(':: time 5\n:: theme night\n:: scene A', null), ':: time 5\n:: scene A');
  assert.equal(setTheme('', 'night').trimEnd(), ':: theme night');
});

test('on random talks, switching gives that theme, keeps every other line and can be undone', () => {
  const isTheme = (line: string) => /^ {0,3}::\s*theme\b/i.test(line);
  let count = 0;
  for (const text of randomTalks(3000)) {
    for (const to of ['day', 'night', null]) {
      const next = makeEdits(lookFor(text, ski).words).setTheme(text, to);
      assert.equal(themeOf(next), to ?? undefined, JSON.stringify([text, next, to]));
      const others = (from: string) => linesOf(from).filter((line) => line.trim() && !isTheme(line));
      assert.deepEqual(others(next), others(text), JSON.stringify([text, next, to]));
      count++;
    }
  }
  assert.equal(count, 9000);
});

test('the character can be left out of the whole talk and brought back', () => {
  const { setTalkCue } = makeEdits(lookFor('', ski).words);
  const text = ':: theme night\n\n:: scene A\nHi';
  const without = setTalkCue(text, 'character', 'off');
  assert.equal(without, ':: theme night\n:: character off\n\n:: scene A\nHi');
  assert.equal(parse(without).character, false);
  assert.equal(setTalkCue(without, 'character', null), text);
});
