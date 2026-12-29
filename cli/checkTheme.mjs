import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import { themeParts } from './bundle.mjs';
import { apart, contrast, different, hex, over, readColours, resolved, rulesIn, variablesFor } from './colours.mjs';
import { themeFolder } from './newTheme.mjs';
import { runLocked } from './run.mjs';
import { Oops } from './talk.mjs';

/** @typedef {import('./colours.mjs').Rule & { file: string }} RuleIn */
/** @typedef {{ what: string, front: string, back: string, need: number, on?: string, classes?: string[] }} Pair `on` is what lies under a back you can see through. */

const SMALL = 4.5;
const BIG = 3;
/** Below this, two colours in one chart are easy to mix up. Two that anyone tells apart are at least 0.1 from each other. */
const CLOSE = 0.045;
const PLAIN_SERIES = ['#d55e00', '#0072b2', '#009e73', '#b45f93'];
const v = (/** @type {string} */ name, /** @type {string} */ instead = '') => `var(--${name}${instead && `, ${instead}`})`;

/** Everything people read or have to tell from what is behind it. @param {import('../src/check/theme').ThemeFacts} facts @returns {Pair[]} */
const pairsFor = ({ accents, series, highlight, quiet, box, base }) => {
  const board = v('ski-board');
  const colours = PLAIN_SERIES.map((plain, i) => series[i] ?? plain);
  const glowing = highlight.length ? highlight : [colours[0]];
  const usual = quiet.length ? quiet : [colours[1]];
  // What a theme leaves out comes from its other colours, as in src/ski.css.
  const type = v('ski-code-type', `color-mix(in srgb, ${v('ski-link')}, ${v('ski-good')})`);
  const code = [
    ['code', v('ski-ink')], ['key words in code', v('ski-code-word', v('ski-link'))], ['text in quotes in code', v('ski-code-text', v('ski-good'))],
    ['comments in code', v('ski-code-note', v('ski-muted'))], ['types in code', type], ['functions in code', v('ski-code-name', `color-mix(in srgb, ${v('ski-link')}, ${v('ski-ink')})`)],
    ['numbers in code', v('ski-code-number', v('ski-code-text', v('ski-good')))], ['annotations in code', v('ski-code-mark', type)],
    ['added lines in a diff', v('ski-code-added', v('ski-good'))], ['removed lines in a diff', v('ski-code-removed', v('ski-warning'))],
  ];
  const here = base === 'ski' ? v('alp-tint') : v('ski-code-here', `color-mix(in srgb, ${v('ski-accent')} 14%, transparent)`);
  return [
    { what: 'ordinary words', front: v('ski-text'), back: board, need: SMALL },
    { what: 'titles, headings and numbers', front: v('ski-ink'), back: board, need: SMALL },
    { what: 'notes and labels', front: v('ski-muted'), back: board, need: SMALL },
    { what: 'links', front: v('ski-link'), back: board, need: SMALL },
    { what: 'quotes and table heads', front: v('ski-text'), back: v('ski-raised'), need: SMALL },
    { what: 'headings in tables', front: v('ski-ink'), back: v('ski-raised'), need: SMALL },
    ...(accents.length ? accents : [v('ski-accent')]).map((front) => ({ what: 'markers and titles in the accent colour', front, back: board, need: BIG })),
    ...code.map(([what, front]) => ({ what, front, back: v('ski-code'), need: SMALL })),
    ...(box ? code.map(([what, front]) => ({ what: `${what}, on the line that stands out`, front, back: here, on: v('ski-code'), need: SMALL })) : []),
    ...colours.map((front, i) => ({ what: `series ${i + 1} of a chart`, front, back: board, need: BIG })),
    ...glowing.map((front) => ({ what: 'the bar that stands out', front, back: board, need: BIG })),
    ...usual.map((front) => ({ what: 'the other bars', front, back: board, need: BIG })),
    { what: 'the speech bubble', front: v('ski-say-ink', v('ski-ink')), back: v('ski-say-board', v('ski-raised')), need: SMALL, classes: ['ski-bubble'] },
    { what: 'your notes during a talk', front: v('ski-ink'), back: v('ski-backdrop'), need: SMALL },
    { what: 'words in your window', front: v('ski-text'), back: v('ski-backdrop'), need: SMALL },
    { what: 'labels in your window', front: v('ski-muted'), back: v('ski-backdrop'), need: SMALL },
    { what: 'words on a button that is filled in', front: v('ski-on-focus'), back: v('ski-focus'), need: SMALL },
    { what: 'words on a button that is on', front: v('ski-ink'), back: v('ski-pressed'), need: SMALL },
    { what: 'words on a button under the pointer', front: v('ski-ink'), back: v('ski-raised'), need: SMALL },
    { what: 'the edge of a button', front: v('ski-edge'), back: board, need: BIG },
    { what: 'the ring around what has the keyboard', front: v('ski-focus'), back: board, need: BIG },
    { what: 'the clock when time is short', front: v('ski-soon'), back: board, need: SMALL },
    { what: 'the clock when time is up', front: v('ski-over'), back: board, need: SMALL },
    { what: 'warnings in your window', front: v('ski-warning'), back: board, need: SMALL },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ what: 'flashcards', front: '#1f2430', back: v('card'), need: SMALL, classes: ['ski-card', `ski-card-${i}`] })),
  ];
};

const GENERIC = /^(system-ui|ui-[\w-]+|sans-serif|serif|monospace|cursive|fantasy|math|inherit|-apple-system|BlinkMacSystemFont)$/i;
const plainName = (/** @type {string} */ family) => family.trim().replace(/^["']|["']$/g, '');

/** How many letters to change to make one word the other. @param {string} a @param {string} b */
const steps = (a, b) => {
  let row = [...b, ''].map((_, i) => i);
  for (const [i, c] of [...a].entries()) {
    const next = [i + 1];
    for (const [j, d] of [...b].entries()) next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (c === d ? 0 : 1)));
    row = next;
  }
  return row[b.length];
};

/** The rules of a finished stylesheet, each with the file it came from. esbuild names the file above its part. @param {string} css @param {string} from @returns {RuleIn[]} */
const rulesByFile = (css, from) => css.split(/^(?=\/\* \S.* \*\/$)/m).flatMap((part) => {
  const file = resolve(from, part.match(/^\/\* (.+) \*\/$/m)?.[1] ?? '');
  return rulesIn(part).map((rule) => ({ ...rule, file }));
});

/** What a theme says about itself. @param {string} folder @param {string} [code] @returns {Promise<import('../src/check/theme').ThemeFacts>} */
export const factsOf = async (folder, code) => {
  const facts = await runLocked(code ?? (await themeParts(folder)).code).catch((error) => {
    throw new Oops(`This theme can't be used yet. ${error instanceof Error ? error.message : error}`);
  });
  if (!facts) throw new Oops("This theme can't be used yet. index.js has to end with \"export default\" and the theme");
  return facts;
};

/**
 * Looks at a theme the way a reader, a room and a presenter will.
 * @param {string} path @param {string} [cwd]
 * @returns {Promise<{ name: string, fix: string[], look: string[], fine: number }>}
 */
export const checkTheme = async (path, cwd = process.cwd()) => {
  const folder = themeFolder(path, cwd);
  /** @type {string[]} */
  const fix = [];
  /** @type {string[]} */
  const look = [];
  const near = (/** @type {string} */ file) => relative(folder, file).split('\\').join('/');
  const { code, css, warnings } = await themeParts(folder).catch((error) => {
    const [first] = error.errors ?? [];
    if (!first) throw error;
    const at = first.location ? `${near(resolve(folder, first.location.file))} line ${first.location.line}: ` : '';
    throw new Oops(`This theme can't be used yet. ${at}${first.text}`);
  });
  for (const { text, location } of warnings) if (location && !near(resolve(folder, location.file)).startsWith('..')) fix.push(`${near(resolve(folder, location.file))} line ${location.line} isn't written the way a stylesheet should be: ${text}`);
  const facts = await factsOf(folder, code);
  const name = facts.name ?? basename(folder);
  if (!facts.name) look.push('index.js gives it no name, so the editor can\'t show one');
  if (!facts.id) look.push('index.js gives it no id, so it can\'t share the editor with another theme');

  const rules = rulesByFile(css, folder);
  const mine = rules.filter(({ file }) => !near(file).startsWith('..') && !near(file).includes('node_modules/'));
  const ours = rules.filter((rule) => !mine.includes(rule));

  // The lines in the finished stylesheet are not the ones in the file, so look there again.
  /** @type {Map<string, RuleIn[]>} */
  const files = new Map();
  /** @param {import('./colours.mjs').Written} written */
  const whereIs = ({ rule, declaration }) => {
    const { file } = /** @type {RuleIn} */ (rule);
    if (near(file).startsWith('..')) return `from Ski, --${declaration.name.slice(2)}`;
    if (!files.has(file)) files.set(file, existsSync(file) ? rulesIn(readFileSync(file, 'utf8')).map((one) => ({ ...one, file })) : []);
    const all = (/** @type {RuleIn[]} */ some) => some.filter((one) => one.file === file).flatMap((one) => one.declarations.filter((each) => each.name === declaration.name));
    const line = all(files.get(file) ?? [])[all(mine).indexOf(declaration)]?.line;
    return `${near(file)}${line ? ` line ${line}` : ''}, ${declaration.name}`;
  };

  // Names nothing reads.
  const known = new Set(ours.flatMap(({ declarations }) => declarations.flatMap(({ name: one, value }) => [one, ...[...value.matchAll(/--[\w-]+/g)].map(([each]) => each)])));
  const prefixes = facts.base === 'ski' ? /^--(ski|alp|sunguch)-/ : /^--ski-/;
  const reads = new Set(mine.flatMap(({ declarations }) => declarations.flatMap(({ value }) => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, one]) => one))));
  /** @type {Set<string>} */
  const told = new Set();
  for (const rule of mine) {
    for (const declaration of rule.declarations) {
      const { name: one } = declaration;
      if (!prefixes.test(one) || known.has(one) || reads.has(one) || told.has(one)) continue;
      told.add(one);
      const [best] = [...known].filter((each) => prefixes.test(each)).sort((a, b) => steps(one, a) - steps(one, b));
      fix.push(`${whereIs({ value: '', rule, declaration }).replace(/, --.*/, '')}: Ski has no "${one}", so this changes nothing.${best && steps(one, best) <= 3 ? ` Did you mean "${best}"?` : ''}`);
    }
  }
  // Every rule is for a theme with another name, which happens when a folder is copied.
  const named = mine.flatMap((rule) => [...rule.selectors.join(' ').matchAll(/\[data-ski-(?:look|theme)=["']?([^"'\]]+)["']?\]/g)].map(([, id]) => ({ id, file: near(rule.file) })));
  if (facts.id && named.length && !named.some(({ id }) => id === facts.id)) fix.push(`${named[0].file} has rules for "${named[0].id}", but index.js calls this theme "${facts.id}". They have to be the same word, or the theme changes nothing`);

  // Fonts that other computers may not have.
  const faces = new Set([...css.matchAll(/@font-face\s*\{[^}]*?font-family:\s*([^;}]+)/g)].map(([, family]) => plainName(family).toLowerCase()));
  for (const rule of mine) {
    for (const declaration of rule.declarations) {
      if (!/^--ski-(font-\w+|say-font)$|^font-family$/.test(declaration.name)) continue;
      const first = plainName(declaration.value.split(',')[0]);
      if (!first || first.startsWith('var(') || GENERIC.test(first) || faces.has(first.toLowerCase()) || told.has(first)) continue;
      if (rule.inside.some((one) => one.startsWith('@font-face'))) continue;
      told.add(first);
      look.push(`${whereIs({ value: '', rule, declaration }).replace(/, [^,]*$/, '')}: there is no file for the font "${first}", so a computer without it shows the next one in the line`);
    }
  }
  const inFolder = readdirSync(folder, { recursive: true }).map(String).filter((file) => !file.includes('node_modules'));
  if (inFolder.some((file) => /\.(woff2?|ttf|otf)$/i.test(file)) && !inFolder.some((file) => /(OFL|LICEN[CS]E)[^/\\]*$/i.test(file))) look.push('There is a font file here and no licence beside it. Add the one the font came with before you share this folder');
  for (const file of inFolder.filter((one) => one.endsWith('.css'))) {
    if (/(url\(\s*["']?|@import\s+["'])https?:/i.test(readFileSync(resolve(folder, file), 'utf8'))) look.push(`${file} loads something from the internet. Without a connection it is missing, so save a copy in this folder`);
  }

  // What can be read, in each look.
  const marks = facts.id ? { 'data-ski-theme': facts.base ?? facts.id, ...(facts.base && { 'data-ski-look': facts.id }) } : {};
  const modes = facts.dark ? [['Light', ''], ['Dark', 'ski-dark']] : facts.light ? [['Dark', ''], ['Light', 'ski-light']] : [['', '']];
  let fine = 0;
  for (const [mode, scheme] of modes) {
    const said = (/** @type {string} */ text) => (mode ? `${mode}: ${text}` : text[0].toUpperCase() + text.slice(1));
    const at = (/** @type {string[]} */ classes) => variablesFor(rules, [{ root: true, classes: scheme ? [scheme] : [], attributes: marks }, { classes: ['ski-themed'], attributes: marks }, { classes: ['ski'] }, ...(classes.length ? [{ classes }] : [])]);
    const usual = at([]);
    /** The variable that decides it, past any that only point at another. @param {string} value @param {ReturnType<typeof at>} variables @returns {import('./colours.mjs').Written | undefined} */
    const source = (value, variables) => {
      const [, one, instead] = value.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]*))?\)$/) ?? [];
      const written = one ? variables.get(one) : undefined;
      if (!written) return instead ? source(instead, variables) : undefined;
      return source(written.value, variables) ?? written;
    };
    /** @type {Map<string, { ratio: number, text: string }>} */
    const worst = new Map();
    for (const { what, front, back, need, on, classes = [] } of pairsFor(facts)) {
      const variables = classes.length ? at(classes) : usual;
      const values = [front, back, ...(on ? [on] : [])].map((one) => resolved(one, variables));
      const [top, under, floor] = await readColours(values.map((one) => one ?? ''));
      const [from, behind] = [source(front, variables), source(back, variables)];
      if (!top || !under) {
        const missing = top ? behind : from;
        const written = values[top ? 1 : 0] ?? (top ? back : front);
        const key = `? ${written}`;
        if (!told.has(`${mode}${key}`)) look.push(said(`I couldn't work out the colour ${written} for ${what}, so look at it yourself${missing ? `. ${whereIs(missing)}` : ''}`));
        told.add(`${mode}${key}`);
        continue;
      }
      const [below] = under[3] < 1 ? [over(under, floor ?? [1, 1, 1, 1])] : [under];
      const shown = over(top, below);
      const ratio = contrast(shown, below);
      if (ratio >= need) {
        fine++;
        continue;
      }
      // The one written in this theme is the one to change.
      const own = [from, behind].find((one) => one && mine.includes(/** @type {RuleIn} */ (one.rule))) ?? from ?? behind;
      const place = own ? whereIs(own) : '';
      const key = own ? own.declaration.name + own.declaration.line : front;
      const before = worst.get(key);
      const round = Math.floor(ratio * 10) / 10;
      if (!before || ratio / need < before.ratio) worst.set(key, { ratio: ratio / need, text: said(`${what} ${need === SMALL ? 'can\'t be read well' : 'can\'t be seen well'}. ${hex(shown)} on ${hex(below)} is ${round} to 1, and needs ${need}.${place ? ` ${place}` : ''}`) });
    }
    fix.push(...[...worst.values()].map(({ text }) => text));

    const series = PLAIN_SERIES.map((plain, i) => facts.series[i] ?? plain);
    const seen = await readColours(series.map((one) => resolved(one, usual) ?? ''));
    for (let i = 0; i < seen.length; i++) {
      for (let j = i + 1; j < seen.length; j++) {
        const [one, two] = [seen[i], seen[j]];
        if (!one || !two || apart(one, two) >= CLOSE) continue;
        look.push(said(`in a chart with ${j + 1} colours, ${hex(one)} and ${hex(two)} look alike${different(one, two) < CLOSE ? '' : ' to people who mix up red and green'}. Making one lighter helps`));
      }
    }
  }
  return { name, fix, look, fine };
};

/** The report in words. @param {Awaited<ReturnType<typeof checkTheme>>} report */
export const themeText = ({ name, fix, look, fine }) => {
  const count = (/** @type {number} */ n, /** @type {string} */ what) => (n ? [`${n} ${n === 1 ? 'thing' : 'things'} ${what}`] : []);
  return [
    `${name}: ${[...count(fix.length, 'to fix'), ...count(look.length, 'to look at')].join(', ') || 'nothing to fix'}`,
    ...(fix.length ? ['', 'To fix', ...fix.map((one) => `  ${one}`)] : []),
    ...(look.length ? ['', 'Worth a look', ...look.map((one) => `  ${one}`)] : []),
    '',
    `${fine} pairs of colours are fine: words, code, charts, the speech bubble and your window during a talk. Small words need 4.5 to 1, and big ones, bars and lines need 3.`,
  ].join('\n');
};
