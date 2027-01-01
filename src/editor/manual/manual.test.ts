import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseDeck } from '../../format';
import { LANGUAGES } from '../../format/code/languages.mjs';
import { commandsWith } from '../../format/lineRules';
import { SHORTCUTS } from '../../talk/keys';
import { cues as sunguch } from '../../../themes/alpenglow/cues';
import { manualText } from '../../../cli/bundle.mjs';
import { COMMANDS as CLI_COMMANDS, OPTIONS } from '../../../cli/help.mjs';
import { ADDS } from '../choices';
import { EDITOR_KEYS } from '../keys';
import { COMMANDS, EMPTY, listFor } from './lists';
import { placeForExample, readManual, search, type Page } from './read';

// As the editor and `ski manual` get it, with the guide to themes in it.
const source = manualText();
const parts = readManual(source);
const pages = parts.flatMap((part) => part.pages);
const cues = { hat: { start: 'red', lasts: 'deck' as const, label: 'Hat', options: [{ value: 'red', label: 'Red' }], read: (written: string) => ({ value: written }) } };
const listText = (name: string) => (listFor(name, { cues }) ?? []).map((row) => [row.name, row.code, ...(row.keys ?? []), row.says].join(' ')).join('\n');
const wordsOf = (page: Page) => page.sections.flatMap((s) => [s.title, ...s.blocks.map((b) => (b.kind === 'list' ? listText(b.name) : b.text))]).join('\n');
const all = pages.map(wordsOf).join('\n');
const page = (id: string) => pages.find((one) => one.id === id)!;
const examples = pages.flatMap((one) => one.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === 'example' ? [b.text] : []))));

test('has its parts, and every page has a name of its own and something to read', () => {
  assert.deepEqual(parts.map((part) => part.title), ['Start here', 'Make a talk', 'Give the talk', 'Look things up', 'Make a theme']);
  assert.equal(new Set(pages.map((one) => one.id)).size, pages.length);
  for (const one of pages) assert.ok(wordsOf(one).trim().length > 80, one.title);
});

test('every list is a real one, and every link goes somewhere', () => {
  const lists = pages.flatMap((one) => one.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === 'list' ? [b.name] : []))));
  for (const name of lists) assert.ok(listFor(name, { cues })?.length, name);
  assert.ok(EMPTY['theme words'] && listFor('theme words')?.length === 0);
  // A comment that was misspelt would vanish without a word.
  assert.equal(source.match(/^<!-- /gm)?.length, lists.length);
  for (const [, id] of source.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(page(id), id);
});

test('no command, key, chart or thing to add is missing', () => {
  assert.deepEqual(Object.keys(COMMANDS).sort(), commandsWith().sort());
  const text = wordsOf(page('the-text-file'));
  for (const { write } of Object.values(COMMANDS)) assert.ok(text.includes(write), write);
  for (const { name } of LANGUAGES) assert.ok(wordsOf(page('code')).includes(name), name);
  const keys = wordsOf(page('shortcuts'));
  for (const { does } of [...SHORTCUTS, ...EDITOR_KEYS]) assert.ok(keys.includes(does), does);
  for (const type of ['bar', 'line', 'number']) assert.ok(examples.some((one) => one.includes(`type: ${type}`)), type);
  for (const setting of ['type', 'title', 'unit', 'note', 'x', 'highlight']) assert.ok(text.includes(`\`${setting}\``), setting);
  for (const { name } of ADDS) assert.match(all, new RegExp(`\\*\\*\\+ Add\\*\\*, then \\*\\*${name}|${name === 'Bullets' ? 'Bullets and numbers' : '^$'}`), name);
});

test('every command to type and everything that goes with it is explained', () => {
  const text = wordsOf(page('commands'));
  const commands = CLI_COMMANDS.map(({ name }) => name);
  const flags = Object.keys(OPTIONS).map((name) => `--${name}`);
  assert.ok(commands.length >= 4 && flags.length >= 6);
  for (const name of commands) assert.ok(text.includes(`\`ski ${name}`), name);
  for (const name of flags) assert.ok(text.includes(`\`${name}`), name);
});

test('every name it gives to a button is on a button', () => {
  const files = ['Editor.tsx', 'Versions.tsx', 'choices.ts', 'controls.tsx', 'talk/TalkView.tsx', 'talk/cards.tsx', 'talk/SlideList.tsx', 'talk/TimePanel.tsx', 'talk/OfflineCopy.tsx', 'talk/PresentHere.tsx', 'talk/StandingBox.tsx', 'talk/TransitionBox.tsx', '../talk/TalkPresenter.tsx', '../talk/Flashcards.tsx', '../talk/Whiteboard.tsx'];
  const code = files.map((file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')).join('\n');
  const named = [...source.matchAll(/[Pp]ress(?:ed)? (?:\*\*Help\*\*, or )?\*\*([^*]+)\*\*/g)].map(([, name]) => name.replace(/^\+ /, '').replace(/^Slides: light$/, 'Slides: '));
  assert.ok(named.length > 15);
  for (const name of named.filter((one) => !['+', '−', 'B'].includes(one))) assert.ok(code.includes(name), name);
});

test('explains the words people meet', () => {
  const text = wordsOf(page('what-the-words-mean'));
  for (const word of ['Slide', 'Scene', 'Step', 'Beat', 'Notes', 'Say', 'Theme', 'Pose', 'Demo', 'Clip', 'Still', 'Live', 'Stage', 'Presenter window', 'Audience window', 'Pack']) assert.ok(text.includes(`**${word}.**`), word);
  const terms = [...text.matchAll(/^\*\*(.+?)\.\*\*/gm)].map(([, word]) => word);
  assert.deepEqual(terms, [...terms].sort());
});

test('Sunguch’s poses are all there', () => {
  const text = wordsOf(page('ski-classic-and-sunguch'));
  for (const { label } of sunguch.pose.options!) assert.ok(text.includes(`| ${label} |`), label);
});

test('every example works, and says where it can go', () => {
  assert.ok(examples.length > 7);
  for (const example of examples) {
    const deck = parseDeck(example.includes(':: scene') ? example : `:: scene A\n${example}`);
    assert.deepEqual(deck.problems, [], example);
    assert.ok(placeForExample(example), example);
  }
  assert.equal(placeForExample(':: scene A\nhi'), 'slide');
  assert.equal(placeForExample('- hi'), 'things');
  for (const alone of [':: beat\nhi', ':: say\nhi', ':: time 5', ':: hat red', ':: huh', '']) assert.equal(placeForExample(alone, cues), null, alone);
});

test('finds things by the words people would try', () => {
  const first = (query: string) => search(parts, query, listText)[0]?.page.title;
  for (const [query, title] of [['picture', 'Pictures'], ['photo', 'Pictures'], ['bullet', 'Text'], ['projector', 'Two windows and a projector'], ['clicker', 'Two windows and a projector'], ['usb', 'Offline copy'], ['undo', 'Saving and undo'], ['dark', 'Light and dark'], ['chart', 'Charts'], ['beat', 'Steps'], ['markdown', 'Text'], ['pop-up', 'When something goes wrong']] as const) {
    assert.equal(first(query), title, query);
  }
  assert.deepEqual(search(parts, '  ', listText), []);
  assert.deepEqual(search(parts, 'xyzzy', listText), []);
  // Keys come from the lists, so those are searched too.
  assert.equal(first('toolbar'), 'Shortcuts');
  assert.ok(search(parts, 'can’t see', listText).length, 'either kind of apostrophe');
});

test('offers Ski on a computer only, in its words and its lists', () => {
  // Phones around a demo, and a phone that reads a QR code, are something else.
  assert.doesNotMatch(all, /swipe|tablet|touch ?screen|small screen|\bon a phone/i);
});

test('says nothing about making videos of a talk', () => {
  assert.doesNotMatch(source, /YouTube|\brecord|video editor/i);
});
