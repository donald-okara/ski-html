import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Oops } from './talk.mjs';

// Instructions for AI assistants, one text file for each job. Nothing here runs by
// itself: a skill is copied when somebody asks, and an assistant reads it when it helps.

const SKILLS = fileURLToPath(new URL('../skills/', import.meta.url));
const AGENTS = '.agents/skills';
/** Where each assistant looks for a project's skills, by its own documentation in December 2026. @type {Record<string, string>} */
export const PLACES = { claude: '.claude/skills', codex: AGENTS, cursor: AGENTS, gemini: AGENTS, vscode: AGENTS, opencode: AGENTS };

const COPY = /^metadata:\n {2}ski-copy: "([0-9a-f]{64})"\n/m;
const hash = (/** @type {string} */ text) => createHash('sha256').update(text).digest('hex');
/** The copy carries a fingerprint of itself, so a later Ski can tell one nobody touched. @param {string} text */
const signed = (text) => text.replace(/\n---\n/, () => `\nmetadata:\n  ski-copy: "${hash(text)}"\n---\n`);
const untouched = (/** @type {string} */ text) => {
  const plain = text.replaceAll('\r\n', '\n');
  return plain.match(COPY)?.[1] === hash(plain.replace(COPY, ''));
};

/** Every skill Ski has: its name, what it is for in one line, and its text. */
export const allSkills = () => readdirSync(SKILLS, { withFileTypes: true }).filter((one) => one.isDirectory()).map(({ name }) => {
  const text = readFileSync(join(SKILLS, name, 'SKILL.md'), 'utf8');
  // In quotes, because of the colons in it. YAML reads such a line the same way as JSON.
  const about = JSON.parse(text.match(/^description: (".*")$/m)?.[1] ?? '""');
  return { name, about: about.match(/^.*?\.(?= |$)/)?.[0] ?? about, text };
});

/** @param {string} [cwd] */
export const skillsText = (cwd = process.cwd()) => {
  const all = allSkills();
  const wide = Math.max(...all.map(({ name }) => name.length)) + 2;
  const here = Object.values(PLACES).filter((place, i, places) => places.indexOf(place) === i).flatMap((place) => all.filter(({ name }) => existsSync(join(cwd, place, name))).map(({ name }) => `  ${place}/${name}`));
  return [
    'Skills are instructions an AI assistant reads when you ask it for help with a talk.',
    '',
    ...all.map(({ name, about }) => `  ${name.padEnd(wide)}${about}`),
    ...(here.length ? ['', 'In this folder already', ...here] : []),
    '',
    'Copy one into this folder, or all of them:',
    `  ski skills add ${all[0].name} --for claude`,
    '  ski skills add all --for codex',
    '',
    `--for is the assistant you use: ${Object.keys(PLACES).join(', ')}.`,
  ].join('\n');
};

/** Copies skills into a project. It changes nothing else, and never a file somebody changed. @param {string[]} names @param {string | undefined} who @param {string} [cwd] */
export const addSkills = (names, who, cwd = process.cwd()) => {
  const all = allSkills();
  if (!names.length) throw new Oops(`Which skill? "ski skills" lists them. For example: ski skills add ${all[0].name} --for claude`);
  const place = who && Object.hasOwn(PLACES, who.toLowerCase()) ? PLACES[who.toLowerCase()] : undefined;
  if (!place) throw new Oops(`${who ? `Ski doesn't know "${who}".` : 'Which assistant is it for?'} Add --for and one of ${Object.keys(PLACES).join(', ')}`);
  const wanted = names.includes('all') ? all : names.map((name) => all.find((one) => one.name === name) ?? (() => { throw new Oops(`There is no skill called "${name}". Choose from ${all.map((one) => one.name).join(', ')}, or all`); })());

  // A link could lead out of the project.
  const home = realpathSync(cwd);
  for (let folder = resolve(home, place); folder !== home; folder = resolve(folder, '..')) {
    if (existsSync(folder) && !(realpathSync(folder) + sep).startsWith(home + sep)) throw new Oops(`${relative(home, folder)} is a link to another folder, so nothing was copied`);
  }
  /** @type {Record<'copied' | 'updated' | 'same' | 'left', string[]>} */
  const did = { copied: [], updated: [], same: [], left: [] };
  for (const { name, text } of wanted) {
    const folder = join(home, place, name);
    const file = join(folder, 'SKILL.md');
    const shown = `${place}/${name}`;
    const link = [folder, file].some((one) => lstatSync(one, { throwIfNoEntry: false })?.isSymbolicLink());
    const now = !link && existsSync(file) ? readFileSync(file, 'utf8') : undefined;
    if (link || (now !== undefined && !untouched(now)) || (now === undefined && existsSync(folder) && readdirSync(folder).length)) did.left.push(shown);
    else if (now === signed(text)) did.same.push(shown);
    else {
      mkdirSync(folder, { recursive: true });
      writeFileSync(file, signed(text));
      did[now === undefined ? 'copied' : 'updated'].push(shown);
    }
  }
  return did;
};

/** What it did, in words. @param {ReturnType<typeof addSkills>} did */
export const addedText = ({ copied, updated, same, left }) => {
  const part = (/** @type {string} */ title, /** @type {string[]} */ all) => (all.length ? [`${title}\n${all.map((one) => `  ${one}`).join('\n')}`] : []);
  return [
    ...part('Copied', copied), ...part('Brought up to date', updated), ...part('Already there', same), ...part('Left alone, because it was changed here or isn\'t from Ski', left),
    ...(copied.length || updated.length ? ['Start your assistant again in this folder, and ask it for help in your own words.'] : []),
  ].join('\n\n');
};
