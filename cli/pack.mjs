import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileIn } from './serve.mjs';
import { demosIn, fillPage, movePictures, pictureEnding, picturesIn, readMe } from './page.mjs';
import { Oops } from './talk.mjs';

/**
 * Writes a folder that opens with a double-click: one page, plus the pictures, clips and stills it uses.
 * @param {import('./talk.mjs').Talk} talk @param {string} page @param {string} out
 * @param {{ text?: string, online?: boolean, notes?: boolean }} [options] Other text than the file's; `online: false` to fetch nothing; `notes: false` when the text has none.
 * @returns {Promise<string[]>} What could not be included.
 */
export const pack = async (talk, page, out, { text: given, online = true, notes = true } = {}) => {
  const repeat = out === talk.folder;
  if (!repeat && existsSync(out) && readdirSync(out).length > 0) throw new Oops(`${out} already has something in it. Choose another folder with --out`);
  mkdirSync(out, { recursive: true });
  const { text: own, title } = talk.read();
  const text = given ?? own;
  /** @type {string[]} */
  const missing = [];
  /** @type {Map<string, string>} */
  const moved = new Map();
  let number = 0;
  for (const address of picturesIn(text)) {
    if (/^https?:/i.test(address)) {
      try {
        if (!online) throw new Error('not now');
        const reply = await fetch(address, { signal: AbortSignal.timeout(20_000) });
        const ending = pictureEnding(reply.headers.get('content-type') ?? '');
        if (!reply.ok || !ending) throw new Error('not a picture');
        const name = `images/web-${++number}.${ending}`;
        mkdirSync(resolve(out, 'images'), { recursive: true });
        writeFileSync(resolve(out, name), new Uint8Array(await reply.arrayBuffer()));
        moved.set(address, name);
      } catch {
        missing.push(address);
      }
      continue;
    }
    const plain = decodeURIComponent(address.replace(/[?#].*$/, '')).replace(/^\.?\//, '');
    const file = fileIn(talk.folder, plain);
    if (!file) {
      missing.push(address);
      continue;
    }
    // "/images/a.png" works from a server and not from the disk.
    if (address.startsWith('/')) moved.set(address, plain);
    const to = resolve(out, relative(talk.folder, file));
    mkdirSync(dirname(to), { recursive: true });
    if (to !== file) copyFileSync(file, to);
  }
  const used = demosIn(text);
  const pieces = talk.pieces().filter((piece) => used.includes(piece.name));
  for (const { name, video } of pieces) {
    const from = talk.artifacts.map((dir) => resolve(dir, name)).find((dir) => existsSync(resolve(dir, 'artifact.json')));
    const to = resolve(out, 'artifacts', name);
    mkdirSync(to, { recursive: true });
    for (const part of ['artifact.json', 'still.png', ...(video?.available === false ? [] : ['clip.mp4'])]) {
      if (!from || !existsSync(resolve(from, part))) missing.push(`${name}/${part}`);
      else if (resolve(from, part) !== resolve(to, part)) copyFileSync(resolve(from, part), resolve(to, part));
    }
  }
  const local = movePictures(text, moved);
  const saved = resolve(talk.folder, 'talk.json');
  const settings = existsSync(saved) ? JSON.parse(readFileSync(saved, 'utf8')) : {};
  // The page holds the theme already, and paths to it would not lead anywhere from here.
  if (!repeat) for (const key of ['theme', 'demos', 'artifacts']) delete settings[key];
  writeFileSync(resolve(out, repeat ? talk.file : 'talk.md'), local);
  writeFileSync(resolve(out, 'talk.json'), `${JSON.stringify({ ...settings, id: talk.id, title }, null, 2)}\n`);
  writeFileSync(resolve(out, 'index.html'), fillPage(page, { id: talk.id, title, text: local, artifacts: './artifacts', pieces }));
  writeFileSync(resolve(out, 'READ ME.txt'), readMe(title, notes));
  return missing;
};
