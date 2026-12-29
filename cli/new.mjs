import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Oops } from './talk.mjs';

const STARTER = fileURLToPath(new URL('../starter/', import.meta.url));

/** Copies the starter talk into a new folder, with the folder's name as its title. @param {string} name A folder name, or a path to one @param {string} [cwd] */
export const newTalk = (name, cwd = process.cwd()) => {
  if (!name.trim()) throw new Oops('The talk needs a name. For example: ski new my-talk');
  const folder = resolve(cwd, name.trim());
  if (existsSync(folder) && readdirSync(folder).length > 0) throw new Oops(`${folder} already has something in it. Choose another name`);
  mkdirSync(folder, { recursive: true });
  cpSync(STARTER, folder, { recursive: true });
  const words = basename(folder).replace(/[-_]+/g, ' ').trim();
  const file = resolve(folder, 'talk.md');
  if (words) writeFileSync(file, readFileSync(file, 'utf8').replace(/^:: scene .*$/m, () => `:: scene ${words[0].toUpperCase()}${words.slice(1)}`));
  return folder;
};
