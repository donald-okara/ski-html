import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audienceDeck } from './audienceDeck';
import type { Cues } from './types';

const cues: Cues = { mood: { start: 'calm', lasts: 'deck', read: (value) => (value === 'glad' ? { value } : { problem: `"${value}" is not a mood` }) } };
const everywhere = `:: time 20
SECRET0? no, this is the first slide
:: say SECRET1
SECRET2

SECRET3 after a gap
:: scene One
:: time 3
Shown one
<!-- SECRET4 -->
Text <!-- SECRET5 --> goes on
\`\`\`html
<!-- shown in code -->
\`\`\`
[//]: # (SECRET6)
[used]: https://example.com
See [this][used].
:: say
SECRET7
\`\`\`
:: beat
SECRET8 inside code in the notes
\`\`\`
\\:: scene SECRET9
:: mood glad
:: demo SECRET10
\`\`\`chart
bar
SECRET11: 4
\`\`\`
:: beat
:: say SECRET12, a step with only notes
:: beat
:: mood SECRET13
:: time SECRET14
Shown two
\`\`\`chart
SECRET15 nonsense
\`\`\`
:: demo counter
:: scene Two
:: say SECRET16
:: scene
:: SAY SECRET17
::say SECRET18
`;

test('no note reaches the audience, wherever it was written', () => {
  const { deck, stop } = audienceDeck(everywhere, { cues, demos: ['counter'] });
  const all = JSON.stringify(deck);
  assert.equal(stop, undefined);
  assert.deepEqual(all.match(/SECRET\d+/g), ['SECRET0']);
  assert.match(all, /Shown one/);
  assert.match(all, /shown in code/);
  assert.match(all, /\[used\]: https/);
  assert.match(all, /Shown two/);
  assert.ok(!('time' in deck) && deck.scenes.every((scene) => !('time' in scene)));
});

test('a step with only notes is not an empty press', () => {
  const { deck } = audienceDeck(everywhere, { cues });
  assert.deepEqual(deck.scenes.map(({ title, beats }) => [title, beats.length]), [['', 1], ['One', 2], ['Two', 1]]);
});

test('a comment that never closes hides the rest, as it does on the slide', () => {
  assert.equal(audienceDeck('Shown\n\n<!-- SECRET\n\nSECRET').deck.scenes[0].beats[0].blocks.length, 1);
  assert.doesNotMatch(JSON.stringify(audienceDeck('Shown\n\n<!-- SECRET\n\nSECRET').deck), /SECRET/);
});

test('demos are clips, unless the writer chose the still', () => {
  const { deck } = audienceDeck(':: demo a live iphone-17\n:: demo a still\n:: demo a');
  assert.deepEqual(deck.scenes[0].beats[0].blocks.map((block) => block.kind === 'demo' && block.show), ['clip', 'still', 'clip']);
  assert.deepEqual(deck.scenes[0].beats[0].blocks[0], { kind: 'demo', name: 'a', show: 'clip', frame: 'iphone-17' });
});

test('an unknown command stops the talk, because it may have been ":: say"', () => {
  for (const line of [':: sya the notes', ':: sey', ':: says', ':: notes']) assert.match(audienceDeck(`:: scene A\nHi\n${line}\nSECRET`).stop ?? '', /Line 3/, line);
  assert.equal(audienceDeck(':: scene A\nHi').stop, undefined);
  assert.match(audienceDeck(':: say only notes').stop ?? '', /no slides/);
});

const pose: Cues = { pose: { start: 'rest', lasts: 'scene', read: (value) => ({ value: value === 'none' ? null : value }) } };
const shows = ({ pose: now }: { pose?: string | null }) => now !== null;
const cast = { cues: pose, character: 'fox', characters: [{ id: 'fox', cues: pose, shows }, { id: 'owl', cues: pose, shows }] };

test('the audience gets who stands where, and what they say', () => {
  const { deck, people } = audienceDeck(':: scene A\n:: character fox left, owl right\n:: line owl: Hello\n:: say SECRET\n:: beat\n:: pose fox run\n:: say SECRET\n:: scene B\n:: mascot off\nHi\n:: scene C\nHi', cast);
  const [a, b, c] = deck.scenes;
  assert.deepEqual(a.standing, [{ id: 'fox', side: 'left' }, { id: 'owl', side: 'right' }]);
  assert.deepEqual(a.beats.map(({ says }) => says), [{ who: 'owl', text: 'Hello' }, undefined]);
  assert.equal(a.beats[1].each?.fox.pose, 'run');
  assert.deepEqual([b.standing, c.standing], [[], undefined]);
  assert.deepEqual([people, deck.people], [['fox', 'owl'], ['owl']]);
  assert.doesNotMatch(JSON.stringify(deck), /SECRET/);
});

test('a line that nobody on the slide says is not public', () => {
  const lines = ':: line SECRET\n:: beat\n:: line owl: SECRET\nHi';
  for (const text of [`:: mascot off\n:: scene A\n${lines}`, `:: hide mascots\n:: scene A\n:: mascot on\n:: character fox, owl\n${lines}`, `:: character off\n:: scene A\n${lines}`, `:: scene A\n:: mascot off\n${lines}`]) {
    const { deck, people } = audienceDeck(text, cast);
    assert.doesNotMatch(JSON.stringify(deck), /SECRET|owl/, text);
    assert.deepEqual(people, [], text);
  }
  // Hidden in this step only.
  assert.doesNotMatch(JSON.stringify(audienceDeck(':: scene A\nHi\n:: beat\n:: pose none\n:: line SECRET', cast).deck), /SECRET/);
  assert.doesNotMatch(JSON.stringify(audienceDeck(':: scene A\n:: character fox, owl\n:: pose owl none\n:: line owl: SECRET', cast).deck), /SECRET/);
});

test('a step stays when a bubble comes or goes, and leaves when only a hidden pose changed', () => {
  const steps = (text: string) => audienceDeck(text, cast).deck.scenes.map(({ beats }) => beats.length);
  assert.deepEqual(steps(':: scene A\nHi\n:: beat\n:: line Hello\n:: beat\n:: say SECRET\n:: beat\n:: say SECRET'), [3]);
  assert.deepEqual(steps(':: mascot off\n:: scene A\nHi\n:: beat\n:: pose run\n:: beat\n:: line Hello'), [1]);
  assert.deepEqual(steps(':: scene\n:: line Hello'), [1], 'a mascot alone, talking');
});

test('a transition goes along, because the audience sees it', () => {
  const { deck } = audienceDeck(':: transition fade\n:: scene A\nHi\n:: scene B\n:: transition none\nHo');
  assert.deepEqual(deck.scenes.map(({ transition }) => transition), ['fade', undefined]);
  assert.equal('transition' in deck.scenes[1], false);
});
