import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDeck, type Scene } from '../../format';
import { makeEdits } from './edits';
import { splitLines } from './lines';
import { outline } from './outline';
import { cues, randomTalks } from './testTalks';

const edit = makeEdits(cues);
const slidesOf = (text: string) => outline(splitLines(text), cues).slides;
const TALK = ':: time 10\n:: hat top\n\n:: scene One\n:: mood loud\nHello\n\n:: say\nHi\n\n:: beat\nMore\n\n:: scene Two\n- a\n- b\n\n:: scene Three\nEnd\n';
/** Which lines an edit took away and added. */
const diff = (before: string, after: string) => {
  const [a, b] = [before.split('\n'), after.split('\n')];
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let e = 0;
  while (e < a.length - s && e < b.length - s && a.at(-1 - e) === b.at(-1 - e)) e++;
  return [a.slice(s, a.length - e), b.slice(s, b.length - e)];
};

test('titles, times and theme words change one line', () => {
  assert.deepEqual(diff(TALK, edit.setTitle(TALK, 1, 'Second  \nidea')), [[':: scene Two'], [':: scene Second idea']]);
  assert.deepEqual(diff(TALK, edit.setSlideTime(TALK, 1, 90)), [[], [':: time 1:30']]);
  assert.deepEqual(diff(TALK, edit.setTalkTime(TALK, 720)), [[':: time 10'], [':: time 12']]);
  assert.deepEqual(diff(TALK, edit.setCue(TALK, 0, 0, 'mood', 'calm')), [[':: mood loud'], [':: mood calm']]);
  assert.deepEqual(diff(TALK, edit.setCue(TALK, 0, 1, 'mood', 'calm')), [[], [':: mood calm']]);
  assert.deepEqual(diff(TALK, edit.setTalkCue(TALK, 'hat', 'bowler')), [[':: hat top'], [':: hat bowler']]);
  assert.equal(edit.setSlideTime(edit.setSlideTime(TALK, 1, 90), 1, null), TALK);
  assert.equal(edit.setCue(edit.setCue(TALK, 1, 0, 'mood', 'loud'), 1, 0, 'mood', null), TALK);
  assert.equal(edit.setTalkTime(':: scene One\n', 300), ':: time 5\n\n:: scene One\n');
  assert.equal(edit.setTalkCue(':: time 5\n\n:: scene One\n', 'hat', 'top'), ':: time 5\n:: hat top\n\n:: scene One\n');
});

test('the way a line was written survives', () => {
  assert.equal(edit.setTitle('  ::scene   Old\r\nHi', 0, 'New'), '  ::scene   New\r\nHi');
  assert.equal(edit.setTitle('::scene', 0, 'New'), '::scene New');
});

test('words above the first slide become a slide when they need to', () => {
  const text = ':: time 5\nHello\n\n:: scene Two\nBye\n';
  assert.equal(edit.setTitle(text, 0, 'One'), ':: time 5\n:: scene One\nHello\n\n:: scene Two\nBye\n');
  assert.deepEqual(slidesOf(edit.moveSlide(text, 0, 1)).map((s) => s.title), ['Two', '']);
  assert.equal(parseDeck(edit.setSlideTime(text, 0, 60)).time, 300);
});

test('slides move, copy, come and go', () => {
  const titles = (text: string) => slidesOf(text).map((s) => s.title).join(' ');
  assert.equal(titles(edit.moveSlide(TALK, 2, 0)), 'Three One Two');
  assert.equal(edit.moveSlide(edit.moveSlide(TALK, 2, 0), 0, 2), TALK);
  assert.equal(titles(edit.copySlide(TALK, 0)), 'One One Two Three');
  assert.equal(edit.removeSlide(edit.copySlide(TALK, 1), 2), TALK);
  assert.equal(titles(edit.addSlide(TALK, 0, 'New')), 'One New Two Three');
  assert.equal(titles(edit.addSlide(TALK, 2, 'New')), 'One Two Three New');
  assert.equal(edit.removeSlide(edit.addSlide(TALK, 2, 'New'), 3), TALK);
  assert.equal(titles(edit.addSlide('', -1, 'First')), 'First');
  assert.equal(titles(edit.addSlide(':: time 5\n', -1, 'First')), 'First');
  assert.equal(edit.removeSlide(':: scene A\nx\n', 0), '');
});

test('steps come and go', () => {
  const two = edit.addStep(TALK, 1, 0);
  assert.deepEqual(diff(TALK, two), [[], [':: beat', '']]);
  assert.equal(edit.removeStep(two, 1, 1), TALK);
  assert.deepEqual(slidesOf(edit.removeStep(TALK, 0, 0))[0].steps.length, 1);
  assert.equal(parseDeck(edit.removeStep(TALK, 0, 0)).scenes[0].title, 'One');
});

test('notes change only the lines that changed', () => {
  const text = ':: scene One\nHi\n\n:: say One\nTwo\n:: mood loud\nThree\n';
  assert.equal(edit.setNotes(text, 0, 0, 'One\nTwo\nThree'), text);
  assert.equal(edit.setNotes(text, 0, 0, 'One\nTwo\nThree!'), text.replace('Three', 'Three!'));
  assert.equal(edit.setNotes(text, 0, 0, 'Won\nTwo\nThree'), text.replace(':: say One', ':: say Won'));
  assert.equal(edit.setNotes(text, 0, 0, 'New\nOne\nTwo\nThree'), text.replace(':: say One', ':: say New\nOne'));
  assert.equal(edit.setNotes(text, 0, 0, ''), ':: scene One\nHi\n\n:: mood loud\n');
  assert.equal(edit.setNotes(TALK, 1, 0, 'Say it'), TALK.replace('- b\n', '- b\n\n:: say\nSay it\n'));
  assert.equal(edit.setNotes(edit.setNotes(TALK, 1, 0, 'Say it'), 1, 0, ''), TALK);
});

test('nothing typed into a box can break out of it', () => {
  for (const words of [':: scene Oops', ':: beat', '```', '```kotlin\nval x', '~~~~\n:: scene x', 'a\n:: say\nb', ':: huh what', '::std', '```\nx\n```\n:: time 9']) {
    const noted = parseDeck(edit.setNotes(TALK, 0, 0, words), { cues });
    assert.equal(noted.scenes.length, 3, words);
    assert.equal(noted.scenes[0].beats.length, 2, words);
    assert.ok(noted.scenes[0].beats[0].script.startsWith(words), words);
    const { text } = edit.writeText(TALK, { start: 14, count: 2 }, words);
    const deck = parseDeck(text, { cues });
    assert.equal(deck.scenes.length, 3, words);
    assert.equal(deck.scenes[1].beats[0].script, '', words);
    assert.equal(deck.scenes[2].beats.length, 1, words);
    assert.deepEqual(deck.problems, [], words);
  }
});

test('an open code block in the notes never reaches the slides after it', () => {
  // A chart isn't notes, so it stays where it is. The new block has to end before it.
  const text = ':: scene One\n:: say\nHello\n```chart\nBefore: 1\n```\n```js\nlet a;\n```\n\n:: scene Two\nHi\n\n:: scene Three\nBye\n';
  const words = 'Hi\n```\nval x';
  const now = edit.setNotes(text, 0, 0, words);
  assert.deepEqual(slidesOf(now).map((s) => s.title), ['One', 'Two', 'Three'], now);
  assert.equal(slidesOf(now)[0].steps[0].notes, `${words}\n\`\`\``);
  assert.ok(now.includes('```chart\nBefore: 1\n```\n'), now);
  assert.equal(parseDeck(now, { cues }).problems.length, parseDeck(text, { cues }).problems.length);
  // Behind ":: say" on the same line, ``` would not start a block, but its end would.
  const beside = edit.setNotes(':: scene One\n:: say Hello\n\n:: scene Two\nHi\n', 0, 0, '```\nval x\n```');
  assert.equal(beside, ':: scene One\n:: say\n```\nval x\n```\n\n:: scene Two\nHi\n');
});

test('text added after code that never ends does not fall into it', () => {
  const text = ':: scene One\n```kotlin\nval x\n';
  const now = edit.writeText(text, edit.placeFor(text, 0, 0, Infinity), 'After');
  assert.equal(now.text, ':: scene One\n```kotlin\nval x\n```\n\nAfter\n');
  assert.equal(edit.readText(now.text, now.range), 'After');
  assert.equal(edit.writeText(text, edit.placeFor(text, 0, 0, Infinity), '').text, text);
});

test('text can be emptied and typed again without piling up lines', () => {
  let now = { text: TALK, range: { start: 14, count: 2 } };
  assert.equal(edit.readText(TALK, now.range), '- a\n- b');
  for (const words of ['', 'x', '', 'x', '- a\n- b']) now = edit.writeText(now.text, now.range, words);
  assert.equal(now.text, TALK);
  const opening = edit.writeText(':: time 5\nHello\n\n:: scene Two\nBye\n', { start: 1, count: 1 }, '');
  assert.equal(slidesOf(opening.text).length, 2, 'an emptied opening is still there');
  assert.equal(edit.writeText(opening.text, opening.range, 'Hi').text, ':: time 5\n:: scene\nHi\n\n:: scene Two\nBye\n');
  const added = edit.writeText(TALK, edit.placeFor(TALK, 0, 1, 0), 'Yet more');
  assert.equal(added.text, TALK.replace('More\n', 'More\n\nYet more\n'));
  assert.equal(edit.readText(added.text, added.range), 'Yet more');
});

test('things on a slide can be added, moved and removed', () => {
  const qr = edit.insertItem(TALK, 1, 0, 0, [':: qr example.com']);
  assert.equal(qr, TALK.replace('- b\n', '- b\n\n:: qr example.com\n'));
  assert.equal(edit.removeItem(qr, 1, 0, 1), TALK);
  assert.equal(edit.moveItem(qr, 1, 0, 1, -1), TALK.replace('- a\n- b\n', ':: qr example.com\n\n- a\n- b\n'));
  assert.equal(edit.moveItem(edit.moveItem(qr, 1, 0, 1, -1), 1, 0, 0, 1), qr);
  // Past the end of a step it joins the next one.
  const moved = parseDeck(edit.moveItem(TALK, 0, 0, 0, 1), { cues });
  assert.equal(moved.scenes[0].beats[0].blocks.length, 0);
  assert.equal(moved.scenes[0].beats[1].blocks.length, 1);
  assert.deepEqual(diff(TALK, edit.setItem(qr, 1, 0, 1, [':: qr b.example']))[1], [':: qr b.example', '']);
});

test('an open code block can be closed before it swallows more slides', () => {
  const text = ':: scene One\n```kotlin\nval x\n\n:: scene Two\nHi';
  assert.deepEqual(slidesOf(edit.closeCode(text, 0, 0, 0)).map((s) => s.title), ['One', 'Two']);
  assert.deepEqual(slidesOf(edit.addSlide(text, 0, 'New')).map((s) => s.title), ['One', 'New']);
});

test('on random talks, an edit to one slide never changes another', () => {
  /** What a slide shows, without what depends on where it is. */
  const shows = ({ title, time, beats }: Scene) => JSON.stringify([title, time, beats.map((beat) => [beat.blocks, beat.script])]);
  let tried = 0;
  for (const text of randomTalks(3000)) {
    const slides = slidesOf(text);
    if (!slides.length) continue;
    const at = tried % slides.length;
    const heads = new Set(slides.map((s) => s.head));
    const others = (now: string, skip: number) => {
      const outlined = slidesOf(now);
      const deck = parseDeck(now, { cues });
      return outlined.filter((_, i) => i !== skip).map((s) => deck.scenes.find((scene) => scene.line === (s.head ?? 0) + 1)).filter(Boolean).map((scene) => shows(scene!));
    };
    assert.equal(heads.size, slides.length);
    const before = others(text, at);
    const same = (name: string, now: string, skip = at) => assert.deepEqual(others(now, skip), before, `${name} on slide ${at} of\n${JSON.stringify(text)}\ngave\n${JSON.stringify(now)}`);
    same('title', edit.setTitle(text, at, 'New'));
    same('time', edit.setSlideTime(text, at, 75));
    same('notes', edit.setNotes(text, at, 0, ':: scene x\n```'));
    for (const words of ['```', '~~~~\n:: scene x', 'Hello there\n```js\nlet a;', 'a\n```\nb\n```\nc\n```']) {
      const last = slides[at].steps.length - 1;
      const noted = edit.setNotes(text, at, last, words);
      same('open notes', noted);
      const kept = slidesOf(noted)[at].steps[last].notes;
      assert.ok(kept.startsWith(words), `${JSON.stringify(words)} became ${JSON.stringify(kept)} in\n${JSON.stringify(text)}`);
      const was = slides[at].steps[last].notes;
      const longer = edit.setNotes(text, at, last, `${was}\n${words}`);
      same('added notes', longer);
      for (const line of `${was}\n${words}`.split('\n')) assert.ok(longer.includes(line.trimEnd()), `${JSON.stringify(line)} is gone from\n${JSON.stringify(longer)}`);
      same('notes above', edit.setNotes(text, at, last, `${words}\n${was}`));
      const item = slides[at].steps[last].items.find(({ kind }) => kind === 'text');
      const range = item ? { start: item.start, count: item.end - item.start } : edit.placeFor(text, at, last, -1);
      same('open text', edit.writeText(text, range, words).text);
      same('more text', edit.writeText(text, edit.placeFor(text, at, last, Infinity), words).text);
    }
    same('no notes', edit.setNotes(text, at, 0, ''));
    same('mood', edit.setCue(text, at, 0, 'mood', 'loud'));
    same('step', edit.addStep(text, at, slides[at].steps.length - 1));
    same('item', edit.insertItem(text, at, 0, -1, [':: qr a.example']));
    if (slides[at].steps.length > 1) same('no step', edit.removeStep(text, at, 0));
    if (slides[at].steps[0].items.length) {
      same('no item', edit.removeItem(text, at, 0, 0));
      same('item down', edit.moveItem(text, at, 0, 0, 1));
    }
    if (slides.every((s) => s.head !== null)) {
      const key = (now: string) => parseDeck(now, { cues }).scenes.map(shows).sort();
      // Code that never ends, on the slide or in its notes, has to be ended before another slide can follow.
      if (slidesOf(`${text}\n:: scene End`).length === slides.length + 1) {
        assert.deepEqual(key(edit.moveSlide(text, at, 0)), key(text), JSON.stringify(text));
        same('copy', edit.removeSlide(edit.copySlide(text, at), at + 1));
      }
      assert.equal(slidesOf(edit.removeSlide(text, at)).length, slides.length - 1, JSON.stringify(text));
    }
    tried++;
  }
  assert.ok(tried > 1500);
});
