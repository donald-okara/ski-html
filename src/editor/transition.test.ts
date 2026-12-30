import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookFor } from './look';
import { makeEdits } from './text/edits';
import { splitLines } from './text/lines';
import { outline } from './text/outline';
import { chooseTalkTransition, slideTransition, talkTransition } from './transition';

const ski = { theme: { name: 'Day' }, themes: [] };
const at = (text: string, slide = 0) => {
  const known = lookFor(text, ski).words;
  return { edit: makeEdits(known), says: slideTransition(outline(splitLines(text), known).slides[slide]) };
};

test('a slide says its own transition, or follows the talk', () => {
  const text = ':: transition fade\n\n:: scene A\nHi\n\n:: scene B\n:: transition Morph\nHo\n\n:: scene C\n:: transition spin\nHa';
  assert.equal(at(text, 0).says, '');
  assert.equal(at(text, 1).says, 'morph');
  assert.equal(at(text, 2).says, '?');
  assert.equal(talkTransition(text), 'fade');
  assert.equal(talkTransition(':: scene A\nHi'), 'none');
  assert.equal(talkTransition(':: transition spin\n:: scene A\nHi'), '?');
  // Above the first scene it is about the talk.
  assert.equal(at(':: transition fade\nHi').says, '');
});

test('choosing one writes one line, and "same as talk" takes it out', () => {
  const text = ':: scene A\n:: mascot on\nHi';
  const on = at(text).edit.setSlideCue(text, 0, 'transition', 'morph');
  assert.equal(on, ':: scene A\n:: transition morph\n:: mascot on\nHi');
  assert.equal(at(on).edit.setSlideCue(on, 0, 'transition', null), text);
  const talk = chooseTalkTransition(text, 'slide');
  assert.equal(talk, ':: transition slide\n\n:: scene A\n:: mascot on\nHi');
  assert.equal(chooseTalkTransition(talk, 'none'), text);
});
