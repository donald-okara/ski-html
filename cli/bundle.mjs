import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyPage } from './page.mjs';

const ski = fileURLToPath(new URL('../src/', import.meta.url));

export const MANUAL = fileURLToPath(new URL('../MANUAL.md', import.meta.url));
/** The guide to making a theme. It is a file of its own, and also a part of the manual. */
export const GUIDE = fileURLToPath(new URL('../THEMES.md', import.meta.url));

/**
 * The manual as one text, with the guide in it. Pictures stay out, and links between the two files
 * become links between pages. A link to any other file keeps only its words.
 */
export const manualText = () => [MANUAL, GUIDE].map((file) => readFileSync(file, 'utf8')
  .replace(/^!\[[^\]]*\]\([^)]*\)\n+/gm, '')
  .replace(/\]\((?:MANUAL|THEMES)\.md#/g, '](#')
  .replace(/\[([^\]]+)\]\((?:[\w-]+\/)*[\w-]+\.\w+(?:#[\w-]*)?\)/g, '$1')).join('\n\n');

/** The themes Ski comes with. */
const OWN = fileURLToPath(new URL('../themes/', import.meta.url));

/** One of Ski's own, a package name, or a path from `from`. @param {string} name @param {string} from */
const find = (name, from) => {
  if (/^[a-z]+(\/[a-z]+)?$/.test(name) && existsSync(resolve(OWN, name))) return resolve(OWN, name);
  if (/^[./]/.test(name)) return resolve(from, name);
  return createRequire(resolve(from, 'package.json')).resolve(name);
};

/** This package's own list of what can be imported. An installed copy has none here, and finds itself the usual way. */
const list = fileURLToPath(new URL('../package.json', import.meta.url));
/** @type {Record<string, string | { default: string }>} */
const parts = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')).exports : {};

/** The source of one of Ski's parts, when Ski runs from its source. A built copy beside it would be a second Ski on the page. @param {string} path */
const sourceOf = (path) => {
  const part = parts[path.replace(/^[^/]+/, '.')];
  if (!part) return undefined;
  const file = resolve(dirname(list), (typeof part === 'string' ? part : part.default).replace('./dist/', './'));
  return [file, file.replace(/\.js$/, '.ts'), file.replace(/\.js$/, '.tsx')].find(existsSync);
};

/**
 * A theme or a demo beside a talk may have no packages of its own, and two copies of React
 * can't share a page. So these always come from Ski, whoever asks.
 * @type {import('esbuild').Plugin}
 */
const fromSki = {
  name: 'from-ski',
  setup: (build) => {
    build.onResolve({ filter: /^(react|react-dom|ski-html)(\/|$)/ }, ({ path, kind, pluginData }) => {
      if (pluginData === fromSki) return undefined;
      const source = path.startsWith('react') ? undefined : sourceOf(path);
      return source ? { path: source } : build.resolve(path, { kind, resolveDir: ski, pluginData: fromSki });
    });
  },
};

/** What brings a theme or a character into a page: its code as `name`, its stylesheet, and what it adds to the manual. @param {string} name @param {string} which @param {string} from @param {string[]} [styles] */
const partCode = (name, which, from, styles = ['talk.css', 'theme.css']) => {
  const file = find(which, from);
  const folder = existsSync(file) && statSync(file).isDirectory() ? file : dirname(file);
  const css = styles.map((one) => resolve(folder, one)).find(existsSync);
  const about = resolve(folder, 'manual.md');
  return {
    code: [`import ${name} from ${JSON.stringify(file)};`, ...(css ? [`import ${JSON.stringify(css)};`] : [])],
    manual: existsSync(about) ? readFileSync(about, 'utf8') : '',
  };
};
/** @param {string} name @param {string} character @param {string} from */
const characterCode = (name, character, from) => partCode(name, character, from, ['character.css']);
const importCss = (/** @type {string[]} */ ...names) => names.map((name) => `import ${JSON.stringify(`${ski}${name}`)};`);

/** A page carries the languages it shows, so what a site uses to fetch them stays out of it. @type {import('esbuild').Plugin} */
const noFetching = {
  name: 'no-fetching',
  setup: (build) => {
    build.onResolve({ filter: /\/format\/code\/load(\.js)?$/ }, () => ({ path: 'load', namespace: 'no-fetching' }));
    build.onLoad({ filter: /.*/, namespace: 'no-fetching' }, () => ({ contents: "export const fetchLanguages = async () => { throw new Error('not in this page'); };" }));
  },
};

/** @param {string[]} code */
const scriptOf = async (code) => {
  const { build } = await import('esbuild');
  const { outputFiles } = await build({
    stdin: { contents: code.join('\n'), resolveDir: ski, loader: 'tsx' },
    bundle: true, minify: true, write: false, outdir: 'out', format: 'iife', target: 'es2022', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl' },
    plugins: [fromSki, noFetching],
    logLevel: 'error',
  });
  const text = (/** @type {string} */ ending) => outputFiles.find((file) => file.path.endsWith(ending))?.text ?? '';
  return { js: text('.js'), css: text('.css') };
};

/** One page with nothing left to load. Fonts too. @param {string[]} code @param {string} [look] @param {string[]} [cast] */
const bundle = async (code, look, cast) => emptyPage({ ...await scriptOf(code), look, cast });

/** @type {Map<string, Promise<string>>} */
const scripts = new Map();
/**
 * The rules that colour these languages, for `withLanguages`. `languagesIn` finds what a text needs.
 * `engine` is the part that every language needs. A site can keep that apart, and put the scripts one after another.
 * @param {string[]} ids @param {{ engine?: boolean }} [options]
 */
export const languageScript = async (ids, { engine = ids.length > 0 } = {}) => {
  if (!ids.length && !engine) return { js: '', ids };
  const key = `${ids} ${engine}`;
  let js = scripts.get(key);
  if (!js) {
    js = scriptOf([
      ...(engine ? [`import { createEngine } from ${JSON.stringify(`${ski}format/code/engine`)};`, 'globalThis.skiCode = createEngine();'] : []),
      ...ids.flatMap((id, i) => [`import language${i} from ${JSON.stringify(`${ski}format/code/grammars/${id}`)};`, `globalThis.skiCode.add(language${i});`]),
    ]).then((made) => made.js);
    scripts.set(key, js);
  }
  return { js: await js, ids };
};

/**
 * Puts Ski, a theme and its demos into one page.
 * A theme is a package or a folder with a default export, and `talk.css` or `theme.css` beside it.
 * @param {{ theme?: string, demos?: string, from?: string, themeFrom?: string, look?: string, themes?: Record<string, { words?: string[] }>, cast?: string[], characters?: Record<string, { from: string, words?: string[] }>, charactersFrom?: string, view?: boolean, pictures?: boolean }} [options]
 * `from` is the folder that names are looked up from, and `themeFrom` the same for the theme.
 * `look` is the id a talk used to ask for this theme, and `themes` all the ids it could have used.
 * `view` makes the page for people who only watch. Fill it with `fillPage` and what `audienceDeck` gives.
 * `pictures` makes the page that `ski pictures` photographs. It is filled in the same way.
 * `cast` is everyone the talk names, on any slide, and `characters` all it could name. The theme's own is always in the page.
 */
export const talkPage = async ({ theme = 'alpenglow', demos, from = process.cwd(), themeFrom = from, look, themes = {}, cast = [], characters = {}, charactersFrom = from, view = false, pictures = false } = {}) => {
  const [start, file] = pictures ? ['startPictures', 'pictures/start'] : view ? ['startView', 'talk/startView'] : ['startTalk', 'talk/start'];
  const names = (/** @type {Record<string, { words?: string[] }>} */ all) => JSON.stringify(Object.entries(all).map(([id, { words }]) => ({ id, words })));
  const people = cast.map((id, i) => ({ id, name: `character${i}`, code: characterCode(`character${i}`, characters[id].from, charactersFrom).code }));
  return bundle([
    `import { ${start} as start } from ${JSON.stringify(`${ski}${file}`)};`, ...importCss('ski.css', 'talk/talk.css', ...(view ? ['talk/view.css'] : [])),
    ...partCode('theme', theme, themeFrom).code,
    ...people.flatMap(({ code }) => code),
    ...(demos ? [`import * as demos from ${JSON.stringify(find(demos, from))};`] : []),
    `start({ theme, look: ${JSON.stringify(look)}, themes: ${names(themes)}, characters: ${names(characters)}, cast: [${people.map(({ id, name }) => `{ id: ${JSON.stringify(id)}, character: ${name} }`).join(', ')}]${demos ? ', demos: demos.default ?? demos.DEMOS' : ''} });`,
  ], look, cast);
};

/**
 * The editor. It holds every theme the talk can choose, to switch without a reload.
 * A `manual.md` beside a theme or a character becomes part of the manual while that one is on.
 * @param {{ theme?: string, demos?: string, from?: string, themes?: Record<string, { from: string }>, characters?: Record<string, { from: string }>, themesFrom?: string }} [options] `themesFrom` is where the names in `themes` and `characters` are looked up from.
 */
export const editorPage = async ({ theme = 'alpenglow', demos, from = process.cwd(), themes = {}, characters = {}, themesFrom = from } = {}) => {
  const usual = partCode('theme', theme, from);
  const others = Object.entries(themes).map(([id, one], i) => ({ id, name: `theme${i}`, ...partCode(`theme${i}`, one.from, themesFrom) }));
  const people = Object.entries(characters).map(([id, one], i) => ({ id, name: `character${i}`, ...characterCode(`character${i}`, one.from, themesFrom) }));
  return bundle([
    `import { startEditor } from ${JSON.stringify(`${ski}editor/start`)};`, ...importCss('ski.css', 'talk/talk.css', 'editor/editor.css'),
    ...usual.code, ...[...others, ...people].flatMap(({ code }) => code),
    ...(demos ? [`import * as demos from ${JSON.stringify(find(demos, from))};`] : []),
    `startEditor({ theme, themeManual: ${JSON.stringify(usual.manual)}, manual: ${JSON.stringify(manualText())}${demos ? ', demos: demos.default ?? demos.DEMOS' : ''},`,
    `themes: [${others.map(({ id, name, manual }) => `{ id: ${JSON.stringify(id)}, theme: ${name}, manual: ${JSON.stringify(manual)} }`).join(', ')}],`,
    `characters: [${people.map(({ id, name, manual }) => `{ id: ${JSON.stringify(id)}, character: ${name}, manual: ${JSON.stringify(manual)} }`).join(', ')}] });`,
  ]);
};

const EMPTY = /** @type {const} */ ('empty');
/**
 * Code for `runLocked`: a theme, characters and the names of the demos, without their styles, and `call` on them.
 * `call` can use `check` (src/check/start), `manualPage`, `given` and `parts`.
 * @param {string} call @param {{ theme?: string, demos?: string, from?: string, themes?: Record<string, { from: string }>, characters?: Record<string, { from: string }>, themesFrom?: string }} [options] As for `editorPage`.
 */
export const partsCode = async (call, { theme = 'alpenglow', demos, from = process.cwd(), themes = {}, characters = {}, themesFrom = from } = {}) => {
  const { build } = await import('esbuild');
  const each = (/** @type {Record<string, { from: string }>} */ all, /** @type {string} */ name) => Object.entries(all).map(([id, one], i) => ({ id, name: `${name}${i}`, file: find(one.from, themesFrom) }));
  const [looks, people] = [each(themes, 'theme'), each(characters, 'character')];
  const { outputFiles } = await build({
    stdin: {
      contents: [
        `import * as check from ${JSON.stringify(`${ski}check/start`)};`,
        `import { manualPage } from ${JSON.stringify(`${ski}manual/start`)};`,
        `import theme from ${JSON.stringify(find(theme, from))};`,
        ...[...looks, ...people].map(({ name, file }) => `import ${name} from ${JSON.stringify(file)};`),
        ...(demos ? [`import * as demos from ${JSON.stringify(find(demos, from))};`] : []),
        `const parts = { theme, themes: [${looks.map(({ id, name }) => `{ id: ${JSON.stringify(id)}, theme: ${name} }`)}], characters: [${people.map(({ id, name }) => `{ id: ${JSON.stringify(id)}, character: ${name} }`)}]${demos ? ', demos: Object.keys(demos.default ?? demos.DEMOS)' : ''} };`,
        `answer(${call});`,
      ].join('\n'),
      resolveDir: ski, loader: 'tsx',
    },
    bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.css': EMPTY, '.woff2': EMPTY, '.woff': EMPTY, '.ttf': EMPTY, '.png': EMPTY, '.svg': EMPTY, '.jpg': EMPTY, '.webp': EMPTY },
    plugins: [fromSki, noFetching],
    logLevel: 'silent',
  });
  return outputFiles[0].text;
};

/** What `ski check-theme` reads: code that says what a theme is, and everything it wears as one stylesheet, with nothing made shorter. @param {string} folder */
export const themeParts = async (folder) => {
  const { build } = await import('esbuild');
  const { code } = partCode('theme', folder, folder);
  const { outputFiles, warnings } = await build({
    stdin: { contents: [...importCss('ski.css', 'talk/talk.css'), ...code, 'console.log(theme);'].join('\n'), resolveDir: ski, loader: 'tsx' },
    bundle: true, write: false, outdir: 'out', absWorkingDir: folder, format: 'esm', jsx: 'automatic', supported: { nesting: false },
    loader: { '.woff2': EMPTY, '.woff': EMPTY, '.ttf': EMPTY, '.otf': EMPTY, '.png': EMPTY, '.svg': EMPTY, '.jpg': EMPTY, '.webp': EMPTY },
    plugins: [fromSki, noFetching], logLevel: 'silent',
  });
  return { css: outputFiles.find((file) => file.path.endsWith('.css'))?.text ?? '', warnings, code: await partsCode('check.themeFacts(theme)', { theme: folder, from: folder }) };
};
