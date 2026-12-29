import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { emptyPage } from './page.mjs';

const ski = fileURLToPath(new URL('../src/', import.meta.url));

export const MANUAL = fileURLToPath(new URL('../MANUAL.md', import.meta.url));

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

/** One page with nothing left to load. Fonts too. @param {string[]} code @param {string} [look] @param {string[]} [cast] */
const bundle = async (code, look, cast) => {
  const { build } = await import('esbuild');
  const { outputFiles } = await build({
    stdin: { contents: code.join('\n'), resolveDir: ski, loader: 'tsx' },
    bundle: true, minify: true, write: false, outdir: 'out', format: 'iife', target: 'es2022', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl' },
    plugins: [fromSki],
    logLevel: 'error',
  });
  const text = (/** @type {string} */ ending) => outputFiles.find((file) => file.path.endsWith(ending))?.text ?? '';
  return emptyPage({ js: text('.js'), css: text('.css'), look, cast });
};

/**
 * Puts Ski, a theme and its demos into one page.
 * A theme is a package or a folder with a default export, and `talk.css` or `theme.css` beside it.
 * @param {{ theme?: string, demos?: string, from?: string, themeFrom?: string, look?: string, themes?: Record<string, { words?: string[] }>, cast?: string[], characters?: Record<string, { from: string, words?: string[] }>, charactersFrom?: string, view?: boolean }} [options]
 * `from` is the folder that names are looked up from, and `themeFrom` the same for the theme.
 * `look` is the id a talk used to ask for this theme, and `themes` all the ids it could have used.
 * `view` makes the page for people who only watch. Fill it with `fillPage` and what `audienceDeck` gives.
 * `cast` is everyone the talk names, on any slide, and `characters` all it could name. The theme's own is always in the page.
 */
export const talkPage = async ({ theme = 'alpenglow', demos, from = process.cwd(), themeFrom = from, look, themes = {}, cast = [], characters = {}, charactersFrom = from, view = false } = {}) => {
  const names = (/** @type {Record<string, { words?: string[] }>} */ all) => JSON.stringify(Object.entries(all).map(([id, { words }]) => ({ id, words })));
  const people = cast.map((id, i) => ({ id, name: `character${i}`, code: characterCode(`character${i}`, characters[id].from, charactersFrom).code }));
  return bundle([
    `import { ${view ? 'startView' : 'startTalk'} as start } from ${JSON.stringify(`${ski}talk/${view ? 'startView' : 'start'}`)};`, ...importCss('ski.css', 'talk/talk.css', ...(view ? ['talk/view.css'] : [])),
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
    `startEditor({ theme, themeManual: ${JSON.stringify(usual.manual)}, manual: ${JSON.stringify(readFileSync(MANUAL, 'utf8'))}${demos ? ', demos: demos.default ?? demos.DEMOS' : ''},`,
    `themes: [${others.map(({ id, name, manual }) => `{ id: ${JSON.stringify(id)}, theme: ${name}, manual: ${JSON.stringify(manual)} }`).join(', ')}],`,
    `characters: [${people.map(({ id, name, manual }) => `{ id: ${JSON.stringify(id)}, character: ${name}, manual: ${JSON.stringify(manual)} }`).join(', ')}] });`,
  ]);
};
