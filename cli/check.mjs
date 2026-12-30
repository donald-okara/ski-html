import { partsCode } from './bundle.mjs';
import { picturesIn } from './page.mjs';
import { runLocked } from './run.mjs';
import { fileIn } from './serve.mjs';
import { Oops } from './talk.mjs';
import { PLAIN } from './terminal.mjs';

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
  const all = talk.pieces();
  const pieces = all.map(({ name }) => name);
  const notLive = Object.fromEntries(all.filter(({ interactive }) => interactive?.available === false).map(({ name, interactive }) => [name, String(interactive.reason ?? '')]));
  const noClip = Object.fromEntries(all.filter(({ video }) => video?.available === false).map(({ name, video }) => [name, { chosen: video.chosen !== false, reason: String(video.reason ?? '') }]));
  // Without its own demos there is no list to compare with, only the exported ones.
  const known = `[...(parts.demos ?? []), ...given.pieces]`;
  /** @type {TalkReport} */
  const report = await ask(talk, `check.checkTalk(given.text, { ...parts, demos: ${known}, notLive: given.notLive, noClip: given.noClip })`, { text, pieces, notLive, noClip });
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

/** How long a talk is, in a few words. @param {{ slides: number, time?: number }} report */
export const sizeText = ({ slides, time }) => `${count(slides, 'slide')}${time ? `, ${minutes(time)}` : ''}`;

/** The report in words. @param {Awaited<ReturnType<typeof checkTalk>>} report @param {import('./terminal.mjs').Paint} [paint] */
export const checkText = ({ title, problems, looks, slides, steps, time, said }, paint = PLAIN) => {
  const list = (/** @type {{ line: number, message: string }[]} */ all) => all.map(({ line, message }) => `  ${paint.name(`line ${line}`)}  ${message}`);
  return [
    paint.title(title),
    paint.soft(`${count(slides, 'slide')}, ${count(steps, 'step')}. ${time ? `Planned: ${minutes(time)}.` : 'No length yet: write ":: time 20" above the first scene.'}${said ? ` Reading the notes aloud takes about ${minutes((said / WORDS_A_MINUTE) * 60)}.` : ''}`),
    ...(problems.length ? ['', paint.head('To fix'), ...list(problems)] : []),
    ...(looks.length ? ['', paint.head('Worth a look'), ...list(looks)] : []),
    '',
    problems.length ? paint.head(`${count(problems.length, 'thing')} to fix.`) : paint.good(`${paint.on ? '✓ ' : ''}Nothing to fix.`),
  ].join('\n');
};
