import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

// How Ski looks in a terminal. Anywhere else, such as a file, another program or a
// build server, it is the same words without colours and without the picture.

/** Each is easy to read on a dark and on a light background, because a program can't know which one it is on. */
export const COLOURS = { head: '#d0591f', name: '#9862e2', good: '#2f8f55', soft: '#7f7f7f' };

/** @typedef {{ colour: boolean, deep: boolean, drawings: boolean, width: number }} Terminal `deep` when it has every colour, and not only 256. */

/** What the place can show where the words go. @param {{ isTTY?: boolean, columns?: number }} [stream] @param {NodeJS.ProcessEnv} [env] @param {string} [platform] @returns {Terminal} */
export const terminalOf = (stream = process.stdout, env = process.env, platform = process.platform) => {
  const colour = Boolean(stream.isTTY) && !env.NO_COLOR && env.TERM !== 'dumb' && (!env.CI || /^(0|false)$/i.test(env.CI));
  // The picture needs letters that an old Windows window and a Linux console without a desktop don't have.
  const words = env.LC_ALL || env.LC_CTYPE || env.LANG;
  const letters = platform === 'win32' ? Boolean(env.WT_SESSION || env.TERM_PROGRAM) : env.TERM !== 'linux' && (words ? /utf-?8/i.test(words) : platform === 'darwin');
  return { colour, deep: /^(truecolor|24bit)$/i.test(env.COLORTERM ?? ''), drawings: colour && letters, width: stream.columns || 80 };
};

/** The nearest of the 256 colours that every terminal has. @param {number[]} rgb */
const nearest = (rgb) => {
  if (Math.max(...rgb) === Math.min(...rgb) && rgb[0] < 239) return Math.max(16, 232 + Math.round((rgb[0] - 8) / 10));
  const [r, g, b] = rgb.map((one) => (one < 48 ? 0 : one < 115 ? 1 : Math.floor((one - 35) / 40)));
  return 16 + 36 * r + 6 * g + b;
};
/** @param {string} hex @param {boolean} deep */
const ink = (hex, deep) => {
  const rgb = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return deep ? `\x1b[38;2;${rgb.join(';')}m` : `\x1b[38;5;${nearest(rgb)}m`;
};

/** Ways to say a word. Without colours, each gives the word back as it is. @param {Terminal} terminal */
export const paintFor = ({ colour, deep }) => {
  const as = (/** @type {string} */ start) => (/** @type {string} */ text) => (colour && text ? `${start}${text}\x1b[0m` : text);
  return {
    on: colour,
    title: as('\x1b[1m'),
    head: as(ink(COLOURS.head, deep)),
    name: as(ink(COLOURS.name, deep)),
    good: as(ink(COLOURS.good, deep)),
    soft: as(ink(COLOURS.soft, deep)),
  };
};
/** @typedef {ReturnType<typeof paintFor>} Paint */
/** @type {Paint} */
export const PLAIN = paintFor({ colour: false, deep: false, drawings: false, width: 80 });

const DOTS = fileURLToPath(new URL('./sunguch.txt', import.meta.url));

/** Sunguch, one line of dots after another. @param {'hello' | 'celebrate'} pose @param {boolean} deep */
export const sunguch = (pose, deep) => {
  const part = readFileSync(DOTS, 'utf8').split(/\r?\n\r?\n/).map((one) => one.trim().split(/\r?\n/)).find(([name]) => name === pose);
  return (part ?? []).slice(1).map((line) => `${line.replace(/#[0-9a-f]{6}/g, (hex) => ink(hex, deep)).replace(/\./g, ' ')}\x1b[0m`);
};

const wide = (/** @type {string} */ text) => [...stripVTControlCharacters(text)].length;
const GAP = 4;

/**
 * Words with Sunguch beside them. Without room for both, or without colours, it is only the words, and plain.
 * @param {'hello' | 'celebrate'} pose @param {(paint: Paint) => string} words @param {Terminal} [terminal]
 */
export const withSunguch = (pose, words, terminal = terminalOf()) => {
  const lines = words(paintFor(terminal)).split('\n');
  if (!terminal.drawings) return lines.join('\n');
  const picture = sunguch(pose, terminal.deep);
  const left = Math.max(...picture.map(wide)) + GAP;
  if (left + Math.max(...lines.map(wide)) > terminal.width) return words(PLAIN);
  const [above, below] = [picture, lines].map((one) => Math.max(0, Math.floor((Math.max(picture.length, lines.length) - one.length) / 2)));
  return Array.from({ length: Math.max(picture.length + above, lines.length + below) }, (_, at) => {
    const [dots, text] = [picture[at - above] ?? '', lines[at - below] ?? ''];
    return text ? `${dots}${' '.repeat(left - wide(dots))}${text}` : dots;
  }).join('\n');
};

/** A path to read: from ~ in a terminal, and whole for a program. @param {string} path @param {Paint} paint */
export const place = (path, { on }) => {
  const home = homedir();
  return on && process.platform !== 'win32' && path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
};

/** Rows with the first part in one column. @param {[string, string][]} rows @param {(text: string) => string} first @param {string} [indent] */
export const table = (rows, first, indent = '  ') => {
  const width = Math.max(...rows.map(([name]) => wide(name))) + 3;
  return rows.map(([name, says]) => (says ? `${indent}${first(name)}${' '.repeat(width - wide(name))}${says}` : `${indent}${first(name)}`)).join('\n');
};

/** How many letters to change, add, drop or swap to get from one word to the other. @param {string} a @param {string} b */
const steps = (a, b) => {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    rows.push([i]);
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
};
/** The word somebody most likely meant, or undefined when none is close. @param {string} typed @param {string[]} words */
export const closest = (typed, words) => {
  const word = typed.toLowerCase();
  const [best] = words.map((one) => ({ one, far: one.startsWith(word) && word.length > 1 ? 1 : steps(word, one) })).sort((a, b) => a.far - b.far);
  return best && best.far <= Math.max(1, Math.floor(best.one.length / 3)) ? best.one : undefined;
};
