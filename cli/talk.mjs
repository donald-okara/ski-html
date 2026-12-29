import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { namesIn, themeOf } from '../src/format/settings.mjs';
import { castOf, isTalkPage, languagesIn, languagesOf, lookOf, titleOf, withLanguages } from './page.mjs';

const json = (/** @type {string} */ file) => {
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file} isn't valid JSON: ${error instanceof Error ? error.message : error}`);
  }
};

/** A problem to show without a stack trace. */
export class Oops extends Error {}

/**
 * Finds a talk and everything it needs.
 * @param {string} path A folder with a `talk.md`, or any text file.
 * @param {{ theme?: string, demos?: string, artifacts?: string, cwd?: string, packed?: boolean }} [flags] `packed: false` looks past a page packed beside the talk.
 */
export const findTalk = (path, { cwd = process.cwd(), packed: usePacked = true, ...flags } = {}) => {
  const target = resolve(cwd, path);
  if (!existsSync(target)) throw new Oops(`There is nothing at ${target}`);
  let file = target;
  if (statSync(target).isDirectory()) {
    const texts = readdirSync(target).filter((name) => name.endsWith('.md') && !/^readme\.md$/i.test(name));
    const name = texts.includes('talk.md') ? 'talk.md' : texts.length === 1 ? texts[0] : undefined;
    if (!name) throw new Oops(texts.length ? `${target} has ${texts.length} text files. Name one, or call it talk.md` : `${target} has no talk.md`);
    file = resolve(target, name);
  }
  const folder = dirname(file);
  const own = json(resolve(folder, 'talk.json'));
  /** Settings for every talk run from this project: "ski" in its package.json. */
  const project = json(resolve(cwd, 'package.json')).ski ?? {};

  // The code: a flag, then the talk's own theme, then the page packed beside it, then the project's theme.
  const packed = resolve(folder, 'index.html');
  const hasPacked = usePacked && existsSync(packed) && isTalkPage(readFileSync(packed, 'utf8'));
  const code = flags.theme || flags.demos ? { theme: flags.theme ?? project.theme, demos: flags.demos ?? project.demos, from: cwd }
    : own.theme || own.demos ? { theme: own.theme, demos: own.demos, from: folder }
      : hasPacked ? { packed }
        : { theme: project.theme, demos: project.demos, from: cwd };

  /** What ":: theme name" can choose. A flag wins over the text. @type {Record<string, { from: string, words?: string[] }>} */
  const themes = flags.theme ? {} : { ski: { from: 'alpenglow' }, ...project.themes };

  /** What ":: character name" can choose, in any theme. @type {Record<string, { from: string, words?: string[] }>} */
  const characters = { ...project.characters, sunguch: project.characters?.sunguch ?? { from: 'alpenglow/sunguch' } };

  const artifacts = [resolve(folder, 'artifacts'), flags.artifacts && resolve(cwd, flags.artifacts), own.artifacts && resolve(folder, own.artifacts), project.artifacts && resolve(cwd, project.artifacts)]
    .filter((dir) => typeof dir === 'string' && existsSync(dir));

  /** Read each time, so a reload shows the latest words. */
  const read = () => {
    const text = readFileSync(file, 'utf8');
    return { text, title: String(own.title ?? titleOf(text) ?? basename(folder)) };
  };
  const pieces = () => {
    /** @type {Map<string, any>} */
    const found = new Map();
    for (const dir of artifacts) {
      for (const name of readdirSync(dir)) {
        const details = resolve(dir, name, 'artifact.json');
        if (!found.has(name) && existsSync(details)) found.set(name, json(details));
      }
    }
    return [...found.values()];
  };
  /** A file of the project that adds to the editor's Versions box. */
  const editor = typeof project.editor === 'string' ? resolve(cwd, project.editor) : undefined;
  const id = String(own.id ?? createHash('sha256').update(file).digest('hex').slice(0, 12));
  /** What a page of this talk needs, when a server shows it. */
  const data = () => ({ id, ...read(), artifacts: '/artifacts', pieces: pieces() });
  /** The pages made so far, one for each look and everyone the talk names. @type {Map<string, Promise<string>>} */
  const pages = new Map();
  return { file, folder, id, code, artifacts, themes, characters, cwd, editor, pages, read, pieces, data };
};
/** @typedef {ReturnType<typeof findTalk>} Talk */

/** The page with no talk in it yet, in the look and with everyone and every language the text names. @param {Talk} talk @param {string} [text] @param {boolean} [pictures] For the page `ski pictures` needs. */
export const pageFor = async (talk, text = talk.read().text, pictures = false) => {
  const page = await emptyPageFor(talk, text, pictures);
  const ids = languagesIn(text);
  // A folder from "ski pack" may have all it needs already.
  const has = languagesOf(page);
  if (!has || ids.every((id) => has.includes(id))) return page;
  const { languageScript } = await import('./bundle.mjs');
  return withLanguages(page, await languageScript(ids));
};
/** @param {Talk} talk @param {string} text @param {boolean} pictures */
const emptyPageFor = async (talk, text, pictures) => {
  const { code, themes, characters, cwd, pages } = talk;
  const asked = themeOf(text);
  const look = asked !== undefined && Object.hasOwn(themes, asked) ? asked : undefined;
  const cast = namesIn(text).filter((id) => Object.hasOwn(characters, id)).sort();
  if (code.packed && !pictures) {
    const page = readFileSync(code.packed, 'utf8');
    if ((!look || lookOf(page) === look) && cast.every((id) => castOf(page).includes(id))) return page;
  }
  const key = `${look ?? ''} ${cast}${pictures ? ' pictures' : ''}`;
  const made = pages.get(key);
  if (made) return made;
  const { talkPage } = await import('./bundle.mjs');
  const page = talkPage({ demos: code.demos, from: code.from, theme: code.theme, themeFrom: code.from, themes, cast, characters, charactersFrom: cwd, pictures, ...(look && { look, theme: themes[look].from, themeFrom: cwd }) });
  pages.set(key, page);
  return page;
};
/** The editor, with every look and character the talk could choose. @param {Talk} talk */
export const editorPageFor = async ({ code, themes, characters, cwd }) => {
  const { editorPage } = await import('./bundle.mjs');
  return editorPage({ ...code, themes, characters, themesFrom: cwd });
};
