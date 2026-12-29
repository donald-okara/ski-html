import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileName } from './page.mjs';
import { findTalk, Oops } from './talk.mjs';

const STARTER = fileURLToPath(new URL('../starter-theme/', import.meta.url));
/** Names that are taken, or mean something else after ":: theme". */
const TAKEN = ['ski', 'alpenglow', 'plain', 'usual'];

/** Copies the starter theme into a new folder, with the folder's name as its own. @param {string} name A folder name, or a path to one @param {string} [cwd] */
export const newTheme = (name, cwd = process.cwd()) => {
  if (!name.trim()) throw new Oops('The theme needs a name. For example: ski new-theme my-look');
  const folder = resolve(cwd, name.trim());
  if (existsSync(folder) && (!statSync(folder).isDirectory() || readdirSync(folder).length > 0)) throw new Oops(`${folder} already has something in it. Choose another name`);
  const id = fileName(basename(folder));
  if (TAKEN.includes(id)) throw new Oops(`"${id}" is a name Ski uses itself. Choose another one`);
  const title = basename(folder).replace(/[-_]+/g, ' ').trim();
  const shown = title ? title[0].toUpperCase() + title.slice(1) : id;
  mkdirSync(folder, { recursive: true });
  for (const file of readdirSync(STARTER)) {
    const named = file.endsWith('.js') ? shown.replace(/[\\']/g, '\\$&') : shown.replace(/\*\//g, '');
    writeFileSync(join(folder, file), readFileSync(join(STARTER, file), 'utf8').replace(/\b(NAME|FOLDER|ID)\b/g, (word) => ({ NAME: named, FOLDER: basename(folder), ID: id })[word] ?? word));
  }
  return { folder, id };
};

/** A path to write in a file: with "/", and "./" when it starts here. @param {string} from @param {string} to */
export const pathFrom = (from, to) => {
  const path = relative(from, to).split(sep).join('/');
  return path.startsWith('.') ? path : `./${path}`;
};

/** Reads a settings file and gives back a way to write it, with the spaces it had. @param {string} file */
const settings = (file) => {
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '{}\n';
  /** @type {any} */
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Oops(`${file} isn't valid JSON, so nothing was changed: ${error instanceof Error ? error.message : error}`);
  }
  const space = text.match(/^\{\r?\n([ \t]+)/)?.[1] ?? 2;
  return { data, save: () => writeFileSync(file, `${JSON.stringify(data, null, space)}${text.endsWith('\n') ? '\n' : ''}`) };
};

/** The folder of a theme that exists. @param {string} path @param {string} [cwd] */
export const themeFolder = (path, cwd = process.cwd()) => {
  const at = resolve(cwd, path);
  if (!existsSync(at)) throw new Oops(`There is no theme at ${at}`);
  const folder = statSync(at).isDirectory() ? at : dirname(at);
  if (!['index.js', 'index.mjs', 'index.jsx', 'index.ts', 'index.tsx', 'package.json'].some((name) => existsSync(join(folder, name)))) throw new Oops(`${folder} is not a theme: it has no index.js`);
  return folder;
};

/** Makes it the look of one talk. @param {string} theme @param {string} path @param {string} [cwd] What it did, in words. */
export const useFor = (theme, path, cwd = process.cwd()) => {
  const { folder } = findTalk(path, { cwd });
  const file = join(folder, 'talk.json');
  const { data, save } = settings(file);
  const from = pathFrom(folder, theme);
  if (data.theme === from) return `${file} already uses it`;
  if (data.theme !== undefined) throw new Oops(`${file} already has a theme, "${data.theme}", and it was left as it is. To change it, write "theme": ${JSON.stringify(from)} there`);
  data.theme = from;
  save();
  return `${file} now uses it`;
};

/** Lets every talk of a project choose it. @param {string} theme @param {string} id @param {string} [cwd] What it did, in words. */
export const addToProject = (theme, id, cwd = process.cwd()) => {
  const file = join(cwd, 'package.json');
  if (!existsSync(file)) throw new Oops(`This folder has no package.json, so there is no list to add it to. For one talk, use --for my-talk`);
  const { data, save } = settings(file);
  const from = pathFrom(cwd, theme);
  const here = data.ski?.themes?.[id];
  if (here?.from === from) return `${file} already lists it`;
  if (here) throw new Oops(`${file} already has a theme called "${id}", and it was left as it is`);
  data.ski = { ...data.ski, themes: { ...data.ski?.themes, [id]: { from } } };
  save();
  return `Added to ${file}. Any talk here can choose it, in the editor under Theme or with the line ":: theme ${id}"`;
};
