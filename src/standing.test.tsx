import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { randomTalks } from './editor/text/testTalks';
import {
  Article, deckPlainText, deckSteps, hidesAll, namesIn, parseDeck, PlayerFrame, readCast, showsOf, SkiProvider, Stage, withHidden, withShows, wordsFor, writeCast,
  type Character, type CharacterChoice, type Cue, type Theme,
} from './index';

// Who stands on which slide: ":: mascot", ":: hide mascots", ":: character" on a slide, and ":: line".

const word = (start: string, known: string[], lasts: Cue['lasts'] = 'scene'): Cue => ({
  start, lasts, read: (written) => (written === 'none' ? { value: null } : known.includes(written) ? { value: written } : { problem: `No "${written}".` }),
});
const someone = (id: string, name: string, cues: Record<string, Cue>): Character => ({
  id, name, cues, shows: ({ pose }) => pose !== null,
  Component: ({ cues: now, listening }) => <svg data-who={id} data-pose={now.pose} data-hat={now.hat} data-listening={listening} />,
});
const fox = someone('fox', 'Fox', { pose: word('sit', ['sit', 'run']) });
const owl = someone('owl', 'Owl', { pose: word('perch', ['perch', 'fly']), hat: word('cap', ['cap', 'top'], 'deck') });
const day: Theme = { name: 'Day', character: fox, cues: { ...fox.cues, sun: word('up', ['up', 'down'], 'deck') } };
const characters: CharacterChoice[] = [fox, owl].map((character) => ({ id: character.id!, name: character.name!, cues: character.cues, character }));
const ski = { theme: day, characters };
const words = wordsFor(ski);
const parse = (text: string) => parseDeck(text, words);
const standing = (text: string) => parse(text).scenes.map((scene) => scene.standing);
const right = (id: string) => ({ id, side: 'right' as const });
const left = (id: string) => ({ id, side: 'left' as const });

test('a talk without the new lines is read as it always was', () => {
  const deck = parse(':: scene A\n:: pose run\nHi\n:: scene B\n:: pose none\nHo');
  assert.deepEqual(deck.scenes.map((scene) => 'standing' in scene), [false, false]);
  assert.ok(!('shows' in deck) && !('hidden' in deck) && !('people' in deck));
});

test('a slide follows the talk unless it says otherwise', () => {
  const slides = ':: scene A\nHi\n:: scene B\n:: mascot on\nHi\n:: scene C\n:: mascot off\nHi';
  assert.deepEqual(standing(slides), [undefined, undefined, []]);
  assert.deepEqual(standing(`:: mascot on\n${slides}`), [undefined, undefined, []]);
  assert.deepEqual(standing(`:: mascot off\n${slides}`), [[], undefined, []]);
  assert.equal(parse(`:: mascot OFF\n${slides}`).shows, false);
});

test('hiding all wins over every slide, and forgets nothing', () => {
  const text = ':: mascot off\n:: scene A\n:: mascot on\n:: character owl left\n:: pose fly\n:: line Hoot\nHi';
  const hidden = withHidden(text, true);
  assert.equal(hidden, ':: mascot off\n:: hide mascots\n:: scene A\n:: mascot on\n:: character owl left\n:: pose fly\n:: line Hoot\nHi');
  assert.deepEqual([standing(hidden), parse(hidden).hidden, parse(hidden).problems], [[[]], true, []]);
  assert.equal(parse(hidden).scenes[0].beats[0].says, undefined);
  assert.equal(withHidden(hidden, false), text);
  // The older way to say it.
  assert.equal(parse(':: character off\n:: scene A\n:: mascot on\n:: character owl\nHi').hidden, true);
  assert.equal(withHidden(':: character off\n:: scene A\nHi', false), ':: scene A\nHi');
});

test('a slide can have someone else, on either side, with their own words', () => {
  const deck = parse(':: scene A\n:: pose run\nHi\n:: scene B\n:: pose fly\n:: character owl left\nHi\n:: scene C\nHi');
  assert.deepEqual(deck.problems, []);
  assert.deepEqual(deck.scenes.map((scene) => scene.standing), [undefined, [left('owl')], undefined]);
  assert.deepEqual(deck.scenes.map((scene) => scene.beats[0].cues), [{ pose: 'run', sun: 'up' }, { sun: 'up', pose: 'fly', hat: 'cap' }, { pose: 'sit', sun: 'up' }]);
  assert.deepEqual(deck.people, ['owl']);
});

test('two can share a slide, each with a side, a pose and lines', () => {
  const deck = parse(':: scene A\n:: character fox, owl\n:: pose run\n:: pose owl fly\n:: line owl: It fails: on my phone.\nHi\n:: beat\n:: pose owl perch\n:: line On mine it runs.\nHo\n:: beat\nLast');
  assert.deepEqual(deck.problems, []);
  assert.deepEqual(deck.scenes[0].standing, [left('fox'), right('owl')]);
  const [a, b, c] = deck.scenes[0].beats;
  assert.deepEqual(a.each, { fox: { pose: 'run' }, owl: { pose: 'fly', hat: 'cap' } });
  assert.deepEqual(b.each, { fox: { pose: 'run' }, owl: { pose: 'perch', hat: 'cap' } });
  assert.deepEqual([a.says, b.says, c.says], [{ who: 'owl', text: 'It fails: on my phone.' }, { who: 'fox', text: 'On mine it runs.' }, undefined]);
});

test('a word that lasts goes with whoever wears it, from slide to slide', () => {
  const deck = parse(':: hat top\n:: scene A\nHi\n:: scene B\n:: character fox, owl\nHi\n:: scene C\n:: character owl\n:: hat cap\nHi\n:: scene D\n:: character owl\nHi');
  assert.deepEqual(deck.problems, []);
  assert.deepEqual([deck.scenes[1].beats[0].each!.owl.hat, deck.scenes[2].beats[0].cues.hat, deck.scenes[3].beats[0].cues.hat], ['top', 'cap', 'cap']);
});

test('names and sides are read however they are written', () => {
  const ids = ['fox', 'owl'];
  const people = (written: string) => readCast(written, ids).people;
  assert.deepEqual(people('OWL'), [right('owl')]);
  assert.deepEqual(people('fox , owl'), [left('fox'), right('owl')]);
  assert.deepEqual(people('fox right, owl'), [right('fox'), left('owl')]);
  assert.deepEqual(people('fox, owl left'), [right('fox'), left('owl')]);
  assert.deepEqual(people('fox left, owl left'), [left('fox'), right('owl')]);
  assert.match(readCast('fox left, owl left', ids).problem!, /same side/);
  assert.match(readCast('fox, fox', ids).problem!, /twice/);
  assert.match(readCast('fox, owl, cat', [...ids, 'cat']).problem!, /[Tt]wo/);
  assert.match(readCast('fox up', ids).problem!, /left or right/);
  assert.deepEqual(readCast('cat', ids), { people: [], problem: 'There is no character called "cat". Choose fox or owl.' });
  for (const text of ['owl', 'owl left', 'fox left, owl right', 'owl left, fox right', 'fox right, owl left']) assert.equal(writeCast(people(text)), text);
});

test('the top of the talk can name a side, or two', () => {
  const deck = parse(':: character fox, owl\n:: scene A\nHi\n:: scene B\n:: character owl\nHi');
  assert.deepEqual([deck.character, deck.problems], ['fox', []]);
  assert.deepEqual(deck.scenes.map((scene) => scene.standing), [[left('fox'), right('owl')], [right('owl')]]);
  assert.deepEqual(standing(':: character owl left\n:: scene A\nHi'), [[left('owl')]]);
});

test('mistakes are explained, and nothing is lost', () => {
  const first = (text: string) => parse(text).problems[0]?.message;
  assert.match(first(':: scene A\n:: mascot owl\nHi'), /:: character owl/);
  assert.match(first(':: scene A\n:: mascot\nHi'), /:: mascot on.*:: mascot off/);
  assert.match(first(':: scene A\n:: character off\nHi'), /:: mascot off/);
  assert.match(first(':: scene A\n:: character cat\nHi'), /no character called "cat"/);
  assert.match(first(':: scene A\n:: hide mascots\nHi'), /every slide.*:: mascot off/);
  assert.match(first(':: hide\n:: scene A\nHi'), /:: hide mascots/);
  assert.match(first(':: scene A\nHi\n:: beat\n:: mascot off\nHo'), /whole slide/);
  assert.match(first(':: scene A\nHi\n:: beat\n:: character owl\nHo'), /whole slide/);
  assert.match(first(':: scene A\n:: line\nHi'), /what they say/);
  assert.match(first(':: scene A\n:: line One\n:: line Two\nHi'), /One line for each step/);
  assert.match(first(':: scene A\n:: line owl: Hoot\nHi'), /Owl|owl.*isn't on this slide/);
  assert.equal(parse(':: scene A\n:: line One\n:: line Two\nHi').scenes[0].beats[0].says!.text, 'One');
  // Waiting for the mascot to be on again is not a mistake.
  assert.deepEqual(parse(':: mascot off\n:: scene A\n:: pose run\n:: line One\nHi').problems, []);
});

test('lines inside code are words, and a line alone is enough for a step', () => {
  assert.deepEqual(standing('```\n:: mascot off\n:: hide mascots\n```\n:: scene A\n```\n:: mascot off\n:: character owl\n```\nHi'), [undefined, undefined]);
  assert.equal(parse(':: scene A\n:: line One\n:: beat\n:: line Two').scenes[0].beats.length, 2);
});

test('every name a talk could need is found, for a page that carries its own characters', () => {
  assert.deepEqual(namesIn(':: character fox left\n:: scene A\n:: character OWL, fox\n```\n:: character cat\n```\n:: character off'), ['fox', 'owl']);
});

const draw = (text: string, at = 0, given = ski) => {
  const deck = parse(text);
  const steps = deckSteps(deck);
  const inside = (node: React.ReactNode) => renderToStaticMarkup(<SkiProvider {...given}>{node}</SkiProvider>);
  return { stage: inside(<Stage deck={deck} step={steps[at]} />), reader: inside(<PlayerFrame deck={deck} steps={steps} index={at} onGo={() => undefined} />), article: inside(<Article deck={deck} />) };
};
const who = (html: string) => [...html.matchAll(/data-who="(\w+)" data-pose="(\w+)"/g)].map((m) => `${m[1]} ${m[2]}`);

test('a slide without a mascot leaves no place for one', () => {
  const text = ':: scene A\n:: mascot off\nHi\n:: scene B\nHo';
  for (const html of [draw(text).stage, draw(text).reader]) assert.doesNotMatch(html, /ski-character/);
  assert.deepEqual(who(draw(text, 1).stage), ['fox sit']);
});

test('two on a slide are both drawn, and each faces in', () => {
  const text = ':: scene A\n:: character fox, owl\n:: pose owl fly\nHi';
  const { stage, reader } = draw(text);
  assert.deepEqual(who(stage), ['fox sit', 'owl fly']);
  assert.match(stage, /data-character="fox" data-side="left"/);
  assert.match(stage, /data-character="owl" data-side="right"/);
  assert.deepEqual([...new Set(who(reader))], ['fox sit', 'owl fly']);
});

test('the one with the line moves and the other listens. Without a line, nobody has to', () => {
  const text = ':: scene A\n:: character fox, owl\n:: line owl: Hoot & <b>\nHi\n:: beat\n:: pose fox run\nHo';
  const { stage, reader, article } = draw(text);
  for (const html of [stage, reader]) {
    assert.match(html, /<span class="ski-hidden">Owl says: <\/span>Hoot &amp; &lt;b&gt;/);
    assert.match(html, /data-who="fox"[^>]*data-listening="true"/);
    assert.doesNotMatch(html, /data-who="owl"[^>]*data-listening="true"/);
  }
  assert.match(stage, /ski-speaking[^>]*data-character="owl"/);
  assert.match(article, /Owl.*Hoot/);
  assert.doesNotMatch(draw(text, 1).stage, /Hoot|ski-speaking|data-listening="true"/);
});

test('a bubble goes with its speaker', () => {
  for (const html of Object.values(draw(':: scene A\n:: pose none\n:: line Hello\nHi'))) assert.doesNotMatch(html, /Hello/);
  assert.match(draw(':: scene A\n:: line Hello\nHi').stage, /Fox says: <\/span>Hello/);
});

test('readers can search for what a mascot says, but not for one that is hidden', () => {
  assert.match(deckPlainText(':: scene A\n:: line Hello\nHi', words), /Hello/);
  assert.doesNotMatch(deckPlainText(':: scene A\n:: mascot off\n:: line Hello\nHi', words), /Hello/);
});

test('on random talks, the switches change one line and the parser agrees', () => {
  const others = (text: string, not: RegExp) => text.split(/\r\n?|\n/).filter((line) => line.trim() && !not.test(line)).map((line) => line.replace('\uFEFF', ''));
  for (const text of randomTalks(3000)) {
    const at = JSON.stringify(text);
    for (const to of [true, false, null]) {
      const next = withShows(text, to);
      assert.equal(showsOf(next), to ?? undefined, at);
      assert.equal(parse(next).shows, to ?? undefined, at);
      assert.deepEqual(others(next, /^\uFEFF? {0,3}::\s*mascot\b/i), others(text, /^\uFEFF? {0,3}::\s*mascot\b/i), at);
    }
    const hidden = withHidden(text, true);
    assert.ok(hidesAll(hidden) && parse(hidden).scenes.every((scene) => scene.standing?.length === 0), at);
    assert.ok(!hidesAll(withHidden(hidden, false)), at);
    if (!hidesAll(text) && text.trim()) assert.equal(withHidden(hidden, false), text, at);
    assert.deepEqual(others(hidden, /^\uFEFF? {0,3}::\s*hide\b/i), others(text, /^\uFEFF? {0,3}::\s*hide\b/i), at);
  }
});
