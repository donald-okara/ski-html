import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { everyLanguage } from './all';
import { codeName, colourCode, isLoaded, setEngine, type Colour } from './colours';
import { LANGUAGES, languageOf, languagesIn, withInner } from './languages.mjs';
import { BROKEN, SAMPLES } from './samples';

const engine = everyLanguage();
const NAMES = ['', 'text', 'unheard-of', 'constructor', ...LANGUAGES.map((one) => one.id)];
const joined = (code: string, language: string) => colourCode(code, language).map((row) => row.map((piece) => piece.text).join('')).join('\n');

for (const { language, code, has } of SAMPLES) test(`${language} is read right`, () => {
  setEngine(engine);
  assert.equal(joined(code, language), code);
  const colours = colourCode(code, language).flatMap((row, i) => [...(i ? [undefined] : []), ...row.flatMap(({ text, colour }) => new Array<Colour | undefined>(text.length).fill(colour))]);
  const wrong: string[] = [];
  for (const [colour, all] of Object.entries(has)) for (const written of all!) {
    const words = written.replace(/[«»]/g, '');
    const start = code.indexOf(words);
    assert.ok(start >= 0, `"${written}" is not in the sample`);
    const from = written.includes('«') ? start + written.indexOf('«') : start;
    const to = written.includes('»') ? start + written.indexOf('»') - 1 : start + words.length;
    const seen = new Set<string>();
    for (let i = from; i < to; i++) if (code[i].trim()) seen.add(colours[i] ?? 'plain');
    if (seen.size !== 1 || !seen.has(colour)) wrong.push(`${JSON.stringify(written)} is ${[...seen]}, not ${colour}`);
  }
  assert.deepEqual(wrong, []);
});

test('colouring never changes the code, whatever is in it', () => {
  for (const one of [engine, undefined]) {
    setEngine(one);
    for (const code of [...BROKEN, ...SAMPLES.map((sample) => sample.code)]) for (const language of NAMES) {
      assert.equal(joined(code, language), code, `${language}: ${code.slice(0, 40)}`);
      assert.equal(colourCode(code, language).length, code.split('\n').length);
    }
  }
});

test('half-typed code is fine at every letter, and quick', () => {
  setEngine(engine);
  let slowest = { time: 0, where: '' };
  for (const { language, code } of SAMPLES) for (let end = 0; end <= code.length; end += 7) {
    const start = performance.now();
    assert.equal(joined(code.slice(0, end), language), code.slice(0, end));
    const time = performance.now() - start;
    if (time > slowest.time) slowest = { time, where: `${language} at ${end}` };
  }
  for (const code of BROKEN) for (const { id } of LANGUAGES) {
    const start = performance.now();
    colourCode(code, id);
    const time = performance.now() - start;
    if (time > slowest.time) slowest = { time, where: `${id}: ${code.slice(0, 20)}` };
  }
  assert.ok(slowest.time < 400, `${slowest.where} took ${Math.round(slowest.time)} ms`);
  if (process.env.SHOW_TIME) console.log(slowest);
});

test('a language Ski does not know, or has not loaded, stays plain', () => {
  setEngine(engine);
  assert.deepEqual(colourCode('const a', 'unheard-of'), [[{ text: 'const a' }]]);
  assert.deepEqual(colourCode('const a', ''), [[{ text: 'const a' }]]);
  setEngine(undefined);
  assert.deepEqual(colourCode('const a', 'ts'), [[{ text: 'const a' }]]);
  assert.ok(!isLoaded('ts') && isLoaded('unheard-of'));
});

test('words count only in their own language', () => {
  setEngine(engine);
  const isWord = (word: string, language: string) => colourCode(word, language)[0][0].colour === 'word';
  assert.ok(isWord('fun', 'kotlin') && !isWord('fun', 'java') && !isWord('fun', 'sql'));
  assert.ok(isWord('select', 'sql') && !isWord('select', 'kotlin') && !isWord('select', 'python'));
  assert.ok(isWord('elif', 'python') && !isWord('elif', 'ts'));
  // Good names for a column.
  for (const name of ['name', 'date', 'text', 'type', 'status', 'language', 'user', 'comment', 'value', 'key', 'row', 'data', 'time', 'year', 'function', 'begin', 'start', 'position']) {
    for (const language of ['sql', 'postgresql', 'sqlite', 'mysql']) assert.ok(colourCode(`SELECT ${name}, a.${name} FROM t`, language)[0].every((piece) => !piece.text.includes(name) || !piece.colour), `${name} in ${language}`);
  }
});

test('people can use the usual names, and each stands for one language', () => {
  const names = LANGUAGES.flatMap((one) => [one.id, ...one.also]);
  assert.equal(new Set(names).size, names.length);
  for (const [name, id] of Object.entries({ kt: 'kotlin', KTS: 'kotlin', js: 'javascript', ts: 'typescript', py: 'python', rs: 'rust', 'c++': 'cpp', 'C#': 'csharp', cs: 'csharp', rb: 'ruby', sh: 'bash', yml: 'yaml', md: 'markdown', docker: 'dockerfile', postgres: 'postgresql', gradle: 'groovy', 'gradle.kts': 'kotlin', gql: 'graphql', golang: 'go' })) assert.equal(languageOf(name)?.id, id, name);
  assert.equal(languageOf('constructor'), undefined);
  assert.deepEqual(withInner(['html', 'nothing', 'JS']), ['css', 'html', 'javascript']);
  assert.deepEqual([codeName('kt'), codeName('cobol'), codeName('')], ['Kotlin code', 'cobol code', 'Code']);
});

test('every language has its rules and a sample', () => {
  const files = readdirSync(new URL('./grammars', import.meta.url)).map((file) => file.replace(/\.ts$/, ''));
  assert.deepEqual(files.filter((file) => !['script', 'sqlRules'].includes(file)).sort(), LANGUAGES.map((one) => one.id).sort());
  const shown = new Set(SAMPLES.map(({ language }) => languageOf(language)!.id));
  for (const { id } of LANGUAGES) assert.ok(engine.has(id) && shown.has(id), id);
});

test('the end of a line, a label and a pattern are told apart', () => {
  setEngine(engine);
  const colourOf = (code: string, language: string, text: string) => colourCode(code, language).flat().find((piece) => piece.text.includes(text))?.colour;
  assert.equal(colourOf('#define SIZE 4 // seats', 'c', 'seats'), 'note');
  assert.equal(colourOf('#!/bin/sh\necho hi', 'sh', '/bin'), 'note');
  assert.equal(colourOf('if (a) return@each null', 'kotlin', 'null'), 'word');
  assert.equal(colourOf('open(row.id)', 'kotlin', 'open'), 'name');
  assert.equal(colourOf('open class A', 'kotlin', 'open'), 'word');
  assert.equal(colourOf('if /#{part}+/.match?(name)', 'ruby', '/'), 'text');
  assert.equal(colourOf('half = total / 2 # two / each', 'ruby', '# two'), 'note');
});

test('a word of thousands of letters keeps one colour and every letter', () => {
  setEngine(engine);
  const code = `const a = "${'Ab9'.repeat(5000)}"; // end`;
  assert.equal(joined(code, 'ts'), code);
  assert.equal(colourCode(code, 'ts')[0].find((piece) => piece.text.includes('Ab9Ab9'))?.colour, 'text');
  assert.equal(colourCode(code, 'ts')[0].at(-1)?.colour, 'note');
});

test('the languages of a text are found wherever a block can start', () => {
  const text = [':: scene A', '```Kotlin Main.kt "A note" {2}', 'val a', '```', '- a list', '  ~~~ postgres', '  ~~~', '> ```html', '> ```', '```"a note" py', '```', '```chart', '```', 'just `js` in a line'].join('\n');
  assert.deepEqual(languagesIn(text), ['css', 'html', 'javascript', 'kotlin', 'postgresql', 'python']);
  assert.deepEqual(languagesIn(''), []);
});

test('the README, the list for sites and the list for the editor know every language', () => {
  const readme = readFileSync(new URL('../../../REFERENCE.md', import.meta.url), 'utf8');
  const files = readFileSync(new URL('./load.ts', import.meta.url), 'utf8');
  for (const { id, name } of LANGUAGES) {
    assert.ok(readme.includes(name.split(',')[0]), name);
    assert.ok(files.includes(`${id}: () => import('./grammars/${id}')`), id);
    assert.ok(engine.has(id), id);
  }
});
