import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck } from './parseDeck';
import { deckLength, deckPlainText } from './text';
import type { Cues } from './types';

const markdownOf = (text: string) =>
  parseDeck(text)
    .scenes.flatMap((s) => s.beats)
    .flatMap((b) => b.blocks)
    .map((b) => (b.kind === 'markdown' ? b.text : `[${b.kind}]`));

// Two made-up words, one of each kind.
const cues: Cues = {
  mood: {
    start: 'calm',
    lasts: 'scene',
    read: (written) => (written === 'none' ? { value: null } : ['calm', 'loud'].includes(written) ? { value: written } : { problem: `No mood "${written}".` }),
  },
  hat: { start: 'cap', lasts: 'deck', read: (written) => (written ? { value: written } : { value: 'cap', problem: 'Which hat?' }) },
};
const valuesOf = (text: string) => parseDeck(text, { cues }).scenes.map((s) => s.beats.map((b) => b.cues));

test('plain Markdown is one untouched article, not a presentation', () => {
  const text = '## Hello\n\nSome *words*.\n\n---\n\nMore.';
  const deck = parseDeck(text);
  assert.equal(deck.isPresentation, false);
  assert.deepEqual(markdownOf(text), [text]);
  assert.deepEqual(deck.problems, []);
});

test('empty, null-ish and Windows text never throw', () => {
  assert.deepEqual(parseDeck('').scenes, []);
  assert.deepEqual(parseDeck(undefined as unknown as string).scenes, []);
  assert.equal(parseDeck(':: scene One\r\nHi\r\n:: beat\r\nThere').scenes[0].beats.length, 2);
});

test('scenes have titles, unique slugs and beats in order', () => {
  const deck = parseDeck(
    ':: scene Why it froze?\nFirst\n:: beat\nSecond\n:: scene Why it froze?\nThird\n:: scene\nFourth'
  );
  assert.equal(deck.isPresentation, true);
  assert.deepEqual(deck.scenes.map((s) => s.title), ['Why it froze?', 'Why it froze?', '']);
  assert.deepEqual(deck.scenes.map((s) => s.slug), ['why-it-froze', 'why-it-froze-2', 'scene-3']);
  assert.equal(deck.scenes[0].beats.length, 2);
  assert.deepEqual(deck.scenes.map((s) => s.line), [1, 5, 7]);
});

test('text before the first scene becomes an opening scene', () => {
  const deck = parseDeck('Hello\n\n:: scene One\nHi');
  assert.equal(deck.scenes.length, 2);
  assert.equal(deck.scenes[0].title, '');
});

test('beats alone are enough to make a presentation', () => {
  const deck = parseDeck('One\n:: beat\nTwo');
  assert.equal(deck.isPresentation, true);
  assert.equal(deck.scenes[0].beats.length, 2);
});

test('the script is kept apart and runs to the next scene or beat', () => {
  const text = ':: scene A\nShown\n:: say\nSecret one\n\nSecret two\n:: beat\nAlso shown\n:: say Short secret\n:: scene B\nEnd';
  const deck = parseDeck(text);
  assert.equal(deck.scenes[0].beats[0].script, 'Secret one\n\nSecret two');
  assert.equal(deck.scenes[0].beats[1].script, 'Short secret');
  assert.doesNotMatch(markdownOf(text).join(' '), /secret/i);
});

test('charts and demos become blocks in reading order', () => {
  const text = ':: scene A\nBefore\n```chart\ntype: bar\nA: 1\n```\nAfter\n:: demo counter\nEnd';
  assert.deepEqual(markdownOf(text), ['Before', '[chart]', 'After', '[demo]', 'End']);
});

test('charts also work in a plain article', () => {
  const text = 'Before\n\n```chart\ntype: number\nvalue: 5\n```';
  assert.equal(parseDeck(text).isPresentation, false);
  assert.deepEqual(markdownOf(text), ['Before', '[chart]']);
});

test('a bad chart becomes a broken block and a problem on the right line', () => {
  const deck = parseDeck(':: scene A\n```chart\ntype: bar\nBefore: lots\n```\nStill here');
  assert.deepEqual(deck.scenes[0].beats[0].blocks.map((b) => b.kind), ['broken', 'markdown']);
  assert.equal(deck.problems[0].line, 4);
});

test('an unregistered demo is a problem only when the known names are given', () => {
  const text = ':: scene A\n:: demo nope';
  assert.deepEqual(parseDeck(text).problems, []);
  assert.match(parseDeck(text, { demos: ['counter'] }).problems[0].message, /nope.*counter/s);
  assert.match(parseDeck(':: scene A\n:: demo').problems[0].message, /name/);
});

test('commands inside code fences are left alone', () => {
  const text = ':: scene A\n````md\n:: scene Not real\n```\n:: say nope\n````\nEnd';
  const deck = parseDeck(text);
  assert.equal(deck.scenes.length, 1);
  assert.match(markdownOf(text)[0], /:: scene Not real/);
  assert.equal(deck.scenes[0].beats[0].script, '');
});

test('an unclosed code fence is explained', () => {
  const deck = parseDeck(':: scene A\n```kotlin\nval x = 1\n:: scene B');
  assert.match(deck.problems[0].message, /never closed/);
  assert.equal(deck.problems[0].line, 2);
});

test('a chart inside a script is explained, not drawn', () => {
  const deck = parseDeck(':: scene A\n:: say\n```chart\ntype: number\nvalue: 1\n```');
  assert.match(deck.problems[0].message, /script/);
  assert.equal(deck.scenes[0].beats[0].blocks.length, 0);
});

test('spacing and capitals in commands are forgiving', () => {
  const deck = parseDeck('::Scene A\nx\n::  BEAT\ny');
  assert.equal(deck.scenes[0].title, 'A');
  assert.equal(deck.scenes[0].beats.length, 2);
});

test('a misspelt command is explained with a suggestion and hidden from readers', () => {
  const text = ':: scene A\nx\n:: beet\ny';
  const deck = parseDeck(text);
  assert.equal(deck.problems[0].line, 3);
  assert.match(deck.problems[0].message, /beet.*beat/s);
  assert.doesNotMatch(markdownOf(text).join(' '), /beet/);
});

test('double colons in ordinary prose are not commands', () => {
  const text = '::std is a namespace\nstd::vector';
  assert.deepEqual(markdownOf(text), [text]);
  assert.deepEqual(parseDeck(text).problems, []);
});

test('an empty beat is dropped and explained; a title-only opening beat is kept', () => {
  const deck = parseDeck(':: scene A\n:: beat\nx\n:: beat\n:: beat\ny');
  assert.equal(deck.scenes[0].beats.length, 3);
  assert.equal(deck.problems.length, 1);
  assert.equal(deck.problems[0].line, 4);
});

test('a trailing word after beat is explained', () => {
  assert.match(parseDeck(':: scene A\nx\n:: beat think\ny').problems[0].message, /"think" is ignored here/);
});

test('plain text for search and previews has no script, commands or chart source', () => {
  const text = ':: scene Big idea\n**Shown**\n:: say\nSecret\n:: beat\n```chart\ntype: number\nvalue: 5\n```';
  const plain = deckPlainText(text);
  assert.match(plain, /Big idea/);
  assert.match(plain, /Shown/);
  assert.doesNotMatch(plain, /Secret|::|type:/);
});

test('length is scenes for a presentation and minutes for an article', () => {
  assert.equal(deckLength(':: scene A\nx\n:: scene B\ny'), '2 scenes');
  assert.equal(deckLength(':: scene A\nx'), '1 scene');
  assert.equal(deckLength('word '.repeat(600)), '3 min read');
  assert.equal(deckLength('short'), '1 min read');
});

test('a highlight that matches nothing is explained and the chart still shows', () => {
  const deck = parseDeck(':: scene A\n```chart\ntype: bar\nhighlight: Later\nBefore: 4\nAfter: 2\n```');
  assert.equal(deck.scenes[0].beats[0].blocks[0].kind, 'chart');
  assert.equal(deck.problems[0].line, 4);
  assert.match(deck.problems[0].message, /Later.*Before, After/s);
});

test('a demo can name the version to show', () => {
  const demo = (line: string) => parseDeck(`:: scene A\n${line}`, { demos: ['list-detail'] });
  assert.deepEqual(demo(':: demo list-detail').scenes[0].beats[0].blocks, [{ kind: 'demo', name: 'list-detail' }]);
  for (const show of ['live', 'clip', 'still'] as const) {
    const deck = demo(`:: demo List-Detail ${show}`);
    assert.deepEqual(deck.scenes[0].beats[0].blocks, [{ kind: 'demo', name: 'list-detail', show }]);
    assert.deepEqual(deck.problems, []);
  }
  // A demo may itself be called "clip", and other words are not versions.
  assert.deepEqual(demo(':: demo clip').scenes[0].beats[0].blocks, [{ kind: 'demo', name: 'clip' }]);
  assert.match(demo(':: demo list-detail loud').problems[0].message, /no demo called "list-detail loud"/);
});

test('a cue for the scene carries on, starts again with the next scene, and can be switched off', () => {
  const moods = valuesOf(':: scene A\nx\n:: beat\n:: mood loud\ny\n:: beat\nz\n:: scene B\n:: mood none\nw\n:: scene C\nv').map((s) => s.map((c) => c.mood));
  assert.deepEqual(moods, [['calm', 'loud', 'loud'], [null], ['calm']]);
});

test('a cue for the deck stays until it is changed, and above the first scene it is only a setting', () => {
  assert.deepEqual(valuesOf(':: hat straw\n\n:: scene A\nx\n:: beat\ny\n:: scene B\n:: hat wool\nz\n:: scene C\nw').map((s) => s.map((c) => c.hat)), [['straw', 'straw'], ['wool'], ['wool']]);
  assert.equal(parseDeck(':: hat straw\nHello', { cues }).isPresentation, false);
});

test('a cue the theme cannot read is explained, and may still give a value', () => {
  const deck = parseDeck(':: scene A\n:: mood odd\n:: hat\nx', { cues });
  assert.deepEqual(deck.scenes[0].beats[0].cues, { mood: 'calm', hat: 'cap' });
  assert.deepEqual(deck.problems, [{ line: 2, message: 'No mood "odd".' }, { line: 3, message: 'Which hat?' }]);
});

test('changing only a cue is a step of its own, and never ends the script', () => {
  const deck = parseDeck(':: scene A\nx\n:: say\nSecret\n:: mood loud\nMore\n:: beat\n:: mood calm', { cues });
  assert.equal(deck.scenes[0].beats.length, 2);
  assert.equal(deck.scenes[0].beats[0].script, 'Secret\nMore');
  assert.deepEqual(deck.problems, []);
});

test('a cue word after beat gets its own suggestion', () => {
  assert.match(parseDeck(':: scene A\nx\n:: beat loud\ny', { cues }).problems[0].message, /mood on its own line: ":: mood loud"/);
});

test('without a theme that knows them, cue lines are skipped and explained', () => {
  const text = ':: scene A\n:: mood loud\nHello';
  const deck = parseDeck(text);
  assert.deepEqual(deck.scenes[0].beats[0].cues, {});
  assert.deepEqual(markdownOf(text), ['Hello']);
  assert.match(deck.problems[0].message, /":: mood" is not a command/);
  assert.doesNotMatch(deck.problems[0].message, /, :: mood/);
});

const problemsOf = (text: string) => parseDeck(text).problems.map((p) => `${p.line}: ${p.message}`);

test('":: time" above the first scene is the length of the talk, and inside a scene its share', () => {
  const deck = parseDeck(':: time 20\n:: scene One\nHi\n:: scene Two\n:: time 2:30\nThere\n:: beat\nMore');
  assert.equal(deck.time, 1200);
  assert.deepEqual(deck.scenes.map((s) => s.time), [undefined, 150]);
  assert.deepEqual(deck.scenes.map((s) => s.beats.length), [1, 2]);
  assert.deepEqual(deck.problems, []);
});

test('time can be written a few ways', () => {
  const read = (written: string) => parseDeck(`:: time ${written}\n:: scene A\nHi`).time;
  assert.deepEqual(['20', '20 min', '20 minutes', '1:05:00', '0:45', '2.5', '90 sec'].map(read), [1200, 1200, 1200, 3900, 45, 150, 90]);
});

test('a time that makes no sense is explained and ignored', () => {
  for (const wrong of ['', 'soon', '0', '-5', '2:75', '5 bananas']) {
    const deck = parseDeck(`:: time ${wrong}\n:: scene A\nHi`);
    assert.equal(deck.time, undefined, wrong);
    assert.equal(deck.problems.length, 1, wrong);
  }
});

test('scenes that need longer than the talk are pointed out', () => {
  assert.match(problemsOf(':: time 5\n:: scene A\n:: time 4\nHi\n:: scene B\n:: time 3\nHi')[0], /^1: .*7:00.*5:00/);
});

test('a time is a setting, so it never makes a step or an article', () => {
  assert.equal(parseDeck(':: time 5\nJust text').isPresentation, false);
  assert.equal(parseDeck(':: scene A\nHi\n:: beat\n:: time 1\n:: scene B\nHi').scenes[0].beats.length, 1);
});

test('":: time" inside the script is read, and not said', () => {
  const [scene] = parseDeck(':: scene A\nHi\n:: say\nOne\n:: time 1\nTwo').scenes;
  assert.equal(scene.time, 60);
  assert.equal(scene.beats[0].script, 'One\nTwo');
});

test('":: qr" shows an address', () => {
  assert.deepEqual(parseDeck(':: scene A\n:: qr example.com/talk').scenes[0].beats[0].blocks, [{ kind: 'qr', text: 'example.com/talk' }]);
  assert.match(problemsOf(':: scene A\nHi\n:: qr')[0], /3: Add the address/);
  assert.match(problemsOf(':: scene A\nHi\n:: say\nYo\n:: qr x.com')[0], /5: .*script/);
});

test('a file may start with a byte order mark, and notes may start with "::"', () => {
  const deck = parseDeck('\uFEFF:: scene One\nHi\n:: say\n\\:: beat is a word here\n```\n\\:: kept in code\n```');
  assert.equal(deck.scenes[0].title, 'One');
  assert.equal(deck.scenes[0].beats.length, 1);
  assert.equal(deck.scenes[0].beats[0].script, ':: beat is a word here\n```\n\\:: kept in code\n```');
});
