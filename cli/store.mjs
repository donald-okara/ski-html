import { createHash, randomBytes } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve, sep } from 'node:path';
import { fileName } from './page.mjs';
import { Oops } from './talk.mjs';

/** @typedef {{ text: string | null, version: string | null }} Contents `null` when the file is gone. */

const versionOf = (/** @type {Uint8Array} */ bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 24);

/** What kind of picture this is, from its contents. @param {Uint8Array} bytes */
const kindOf = (bytes) => {
  const start = Buffer.from(bytes.subarray(0, 1024)).toString('latin1');
  if (start.startsWith('\x89PNG')) return 'png';
  if (start.startsWith('\xff\xd8\xff')) return 'jpg';
  if (/^GIF8[79]a/.test(start)) return 'gif';
  if (/^RIFF[\s\S]{4}WEBP/.test(start)) return 'webp';
  if (/^[\s\S]{4}ftyp(avif|avis)/.test(start)) return 'avif';
  if (/^(\xef\xbb\xbf)?\s*(<\?xml|<!--|<!doctype svg|<svg)/i.test(start) && Buffer.from(bytes).includes('<svg')) return 'svg';
  return null;
};

/**
 * The only way the editor reads or changes files: the talk's own text, and new
 * pictures beside it.
 * @param {import('./talk.mjs').Talk} talk
 */
export const openStore = ({ file, folder }) => {
  const home = realpathSync(folder);
  const inside = (/** @type {string} */ path) => {
    if (!realpathSync(path).startsWith(home + sep)) throw new Oops(`${path} leads outside the talk's folder, so the editor leaves it alone`);
  };
  inside(file);

  /** @returns {{ text: string, version: string } | { text: null, version: null }} */
  const read = () => {
    if (!existsSync(file)) return { text: null, version: null };
    inside(file);
    const bytes = readFileSync(file);
    try {
      return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes), version: versionOf(bytes) };
    } catch {
      throw new Oops(`${basename(file)} isn't saved as UTF-8 text. Open it in a text editor and save it as UTF-8 first, so no letter gets lost`);
    }
  };

  /**
   * Saves, unless the file is no longer the version this text started from.
   * @param {string} text @param {string | null} base
   * @returns {{ ok: true, version: string } | ({ ok: false } & Contents)}
   */
  const write = (text, base) => {
    const bytes = Buffer.from(text, 'utf8');
    const version = versionOf(bytes);
    const now = read();
    if (now.version === version) return { ok: true, version };
    if (now.version !== base) return { ok: false, ...now };
    // A whole new file takes the old one's place, so a crash can't leave half of one.
    const half = resolve(dirname(file), `.${basename(file)}.${randomBytes(6).toString('hex')}`);
    try {
      const out = openSync(half, 'wx', now.version === null ? 0o644 : statSync(file).mode);
      try {
        writeFileSync(out, bytes);
        fsyncSync(out);
      } finally {
        closeSync(out);
      }
      const last = read();
      if (last.version !== base) return { ok: false, ...last };
      renameSync(half, file);
      return { ok: true, version };
    } finally {
      if (existsSync(half)) unlinkSync(half);
    }
  };

  /** Saves a picture and gives back its address in the talk. @param {string} name @param {Uint8Array} bytes */
  const addPicture = (name, bytes) => {
    const kind = kindOf(bytes);
    if (!kind) throw new Oops('That isn’t a picture Ski can show. Use PNG, JPG, GIF, WebP, AVIF or SVG');
    const images = resolve(home, 'images');
    if (!existsSync(images)) mkdirSync(images);
    inside(images);
    const plain = fileName(basename(name.replace(/\\/g, '/')).replace(/\.[^.]*$/, '')).slice(0, 60);
    for (let n = 1; ; n++) {
      const address = `images/${plain === 'talk' ? 'picture' : plain}${n > 1 ? `-${n}` : ''}.${kind}`;
      const to = resolve(home, address);
      if (existsSync(to)) {
        inside(to);
        if (statSync(to).isFile() && readFileSync(to).equals(bytes)) return address;
        continue;
      }
      writeFileSync(to, bytes, { flag: 'wx' });
      return address;
    }
  };

  return { read, write, addPicture };
};
