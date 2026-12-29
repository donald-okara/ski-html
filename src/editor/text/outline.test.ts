import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck, type Cues } from '../../format';
import { joinLines, retype, splitLines } from './lines';
import { outline, type OutlineStep, type Slide } from './outline';
import { cues, randomTalks } from './testTalks';

const read = (text: string, words: Cues = cues) => outline(splitLines(text), words);
const kinds = (slide: Slide) => slide.steps.map((step) => step.items.map((item) => item.kind));

test('text comes back byte for byte, whatever its line endings', () => {
  for (const text of ['', '\n', 'a', 'a\r\nb\rc\n\nd', '\uFEFF:: scene One\r\n', '\u2028 one line']) assert.equal(joinLines(splitLines(text)), text);
});

test('a slide has a title, a time, steps, notes and things on it', () => {
  const { slides, time } = read(':: time 12\n\n:: scene One\n:: time 1:30\n:: mood loud\nHello\n\n- a\n- b\n\n![A cat](images/cat.png)\n\n```kotlin\nval x = 1\n```\n\n:: say\nHi all\n:: beat\n```chart\ntype: number\nvalue: 1\n```\n:: demo list live\n:: qr example.com\n');
  assert.equal(time?.seconds, 720);
  assert.equal(slides.length, 1);
  assert.equal(slides[0].title, 'One');
  assert.equal(slides[0].time?.seconds, 90);
  assert.deepEqual(kinds(slides[0]), [['text', 'picture', 'code'], ['chart', 'demo', 'qr']]);
  assert.equal(slides[0].steps[0].notes, 'Hi all');
  assert.deepEqual(slides[0].steps[0].cues.map((cue) => [cue.word, cue.written]), [['mood', 'loud']]);
});

test('settings above the first slide are not a slide, but words are', () => {
  assert.equal(read(':: time 5\n:: hat top\n\n:: scene One').slides.length, 1);
  const { slides } = read(':: time 5\nHello\n\n:: scene One');
  assert.equal(slides.length, 2);
  assert.equal(slides[0].head, null);
  assert.deepEqual(read('').slides, []);
});

test('what it does not understand is kept as an item', () => {
  const { slides } = read(':: scene One\nHello\n:: voice take.m4a\n:: say\nSpeak\n:: demo list\nMore');
  assert.deepEqual(slides[0].steps[0].items.map((item) => [item.kind, item.start, item.end]), [['text', 1, 2], ['kept', 2, 3], ['kept', 5, 6]]);
  assert.equal(slides[0].steps[0].notes, 'Speak\nMore');
});

test('a code block that is never closed runs to the end, as in the parser', () => {
  const { slides } = read(':: scene One\n```kotlin\nval x\n:: scene Two\nHello');
  assert.equal(slides.length, 1);
  assert.equal(slides[0].steps[0].items[0].kind, 'code');
  assert.equal(slides[0].steps[0].items[0].closed, false);
});

test('an empty step is still a step, so it can be filled in', () => {
  assert.equal(read(':: scene One\nHi\n:: beat\n:: beat\nThere').slides[0].steps.length, 3);
});

test('the outline and the parser agree on thousands of random talks', () => {
  for (const text of randomTalks(4000)) {
    const deck = parseDeck(text, { cues });
    const { slides, time } = read(text);
    assert.equal(joinLines(splitLines(text)), text);
    assert.equal(time?.seconds, deck.time, text);
    for (const scene of deck.scenes) {
      const slide = slides.find((s) => s.start + 1 === scene.line || (s.head === null && scene.line === 1));
      assert.ok(slide, `no slide for line ${scene.line} in\n${text}`);
      assert.equal(slide.title, scene.title);
      assert.equal(slide.time?.seconds, scene.time, text);
      for (const beat of scene.beats) {
        const step: OutlineStep | undefined = slide.steps.find((s) => s.line === beat.line);
        assert.ok(step, `no step for line ${beat.line} in\n${text}`);
        assert.equal(step.notes, beat.script, text);
        assert.equal(step.items.some((item) => item.kind === 'chart'), beat.blocks.some((b) => b.kind === 'chart' || (b.kind === 'broken' && b.what === 'chart')), text);
      }
    }
    // Items never overlap, and stay inside their step.
    for (const slide of slides) for (const step of slide.steps) {
      let at: number = step.start;
      for (const item of step.items) {
        assert.ok(item.start >= at && item.end > item.start && item.end <= step.end, text);
        at = item.end;
      }
    }
  }
});

test('typing in the text view leaves other lines alone, even their endings', () => {
  assert.equal(retype('a\r\nb\nc\r\n', 'a\nB\nc\n'), 'a\r\nB\nc\r\n');
  assert.equal(retype('a\r\nb\r\n', 'a\nb\nnew\n'), 'a\r\nb\r\nnew\r\n');
  assert.equal(retype('a\r\nb', 'a\nb'), 'a\r\nb');
  assert.equal(retype('\uFEFFa\n', 'ab\n'), '\uFEFFab\n');
  assert.equal(retype('a', 'a\nb'), 'a\nb');
  assert.equal(retype('', 'x'), 'x');
});
