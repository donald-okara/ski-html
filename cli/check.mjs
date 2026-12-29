import { partsCode } from './bundle.mjs';
import { picturesIn } from './page.mjs';
import { runLocked } from './run.mjs';
import { fileIn } from './serve.mjs';
import { Oops } from './talk.mjs';

/** @typedef {import('../src/check/start').TalkReport} TalkReport */

/** Asks about a talk with its own theme, characters and demos. @param {import('./talk.mjs').Talk} talk @param {string} call See `partsCode`. @param {unknown} [given] */
export const ask = async ({ code, themes, characters, cwd }, call, given) => {
  try {
    return await runLocked(await partsCode(call, { ...code, themes, characters, themesFrom: cwd }), given);
  } catch (error) {
    throw new Oops(`The theme, a character or the demos can't be loaded: ${error instanceof Error ? error.message : error}`);
  }
};

const decoded = (/** @type {string} */ address) => {
  try {
    return decodeURIComponent(address.replace(/[?#].*$/, ''));
  } catch {
    return address;
  }
};

/** Everything about a talk that can be known without looking at it. @param {import('./talk.mjs').Talk} talk @returns {Promise<TalkReport & { title: string }>} */
export const checkTalk = async (talk) => {
  const { text, title } = talk.read();
  const pieces = talk.pieces().map(({ name }) => name);
  // Without its own demos there is no list to compare with, only the exported ones.
  const known = `[...(parts.demos ?? []), ...given.pieces]`;
  /** @type {TalkReport} */
  const report = await ask(talk, `check.checkTalk(given.text, { ...parts, demos: ${known} })`, { text, pieces });
  const lines = text.split(/\r\n?|\n/);
  const lineOf = (/** @type {string} */ part) => Math.max(0, lines.findIndex((line) => line.includes(part))) + 1;
  for (const address of picturesIn(text)) {
    if (/^https?:/i.test(address)) report.looks.push({ line: lineOf(address), message: `This picture needs the internet during the talk: ${address}` });
    else if (!fileIn(talk.folder, decoded(address).replace(/^\.?\//, ''))) report.problems.push({ line: lineOf(address), message: `There is no picture at ${address}` });
  }
  const byLine = (/** @type {{ line: number }} */ a, /** @type {{ line: number }} */ b) => a.line - b.line;
  return { ...report, title, problems: report.problems.sort(byLine), looks: report.looks.sort(byLine) };
};

/** A calm pace for speaking. */
const WORDS_A_MINUTE = 130;

const minutes = (/** @type {number} */ seconds) => {
  const rounded = Math.round(seconds / 30) / 2;
  if (rounded < 1) return rounded ? 'half a minute' : 'a few seconds';
  return `${rounded} ${rounded === 1 ? 'minute' : 'minutes'}`;
};
const count = (/** @type {number} */ n, /** @type {string} */ one) => `${n} ${n === 1 ? one : `${one}s`}`;

/** The report in words. @param {Awaited<ReturnType<typeof checkTalk>>} report */
export const checkText = ({ title, problems, looks, slides, steps, time, said }) => [
  title,
  `${count(slides, 'slide')}, ${count(steps, 'step')}. ${time ? `Planned: ${minutes(time)}.` : 'No length yet: write ":: time 20" above the first scene.'}${said ? ` Reading the notes aloud takes about ${minutes((said / WORDS_A_MINUTE) * 60)}.` : ''}`,
  ...(problems.length ? ['', 'To fix', ...problems.map(({ line, message }) => `  line ${line}  ${message}`)] : []),
  ...(looks.length ? ['', 'Worth a look', ...looks.map(({ line, message }) => `  line ${line}  ${message}`)] : []),
  '',
  problems.length ? `${count(problems.length, 'thing')} to fix.` : 'Nothing to fix.',
].join('\n');

