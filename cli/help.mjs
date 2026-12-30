import { MANUAL } from './bundle.mjs';
import { place, table } from './terminal.mjs';

/** @typedef {import('./terminal.mjs').Paint} Paint */
/** @typedef {{ name: string, takes: string, says: string, short?: string, example: string, more?: string, options?: Record<string, string> }} Command */

const LOOK = { 'theme name': 'Another theme: alpenglow, plain, a package, or a path to a folder', 'demos file': 'Your own demos', 'artifacts folder': 'Where exported Compose demos are' };
const HERE = "Inside a talk's folder you don't have to name it.";

/** Every command, in the order the help shows them. The parser below takes the options from here too. @type {{ title: string, front?: boolean, commands: Command[] }[]} */
export const GROUPS = [
  { title: 'Make a talk', front: true, commands: [
    { name: 'new', takes: '<name>', says: 'Makes a folder with a starter talk', short: 'Start a talk', example: 'ski new my-talk' },
    { name: 'edit', takes: '<folder or file>', says: 'Opens the editor', short: 'Write it, in your browser', example: 'ski edit my-talk', more: HERE,
      options: { 'port 4748': 'Another port, when this one is taken', 'no-open': "Don't open a browser", ...LOOK } },
    { name: 'present', takes: '<folder or file>', says: "Opens your window and the audience's, from this computer only", short: 'Give it: your window and theirs', example: 'ski present my-talk', more: HERE,
      options: { 'port 4747': 'Another port, when this one is taken', 'no-open': "Don't open a browser", ...LOOK } },
  ] },
  { title: 'Share it', front: true, commands: [
    { name: 'pack', takes: '<folder or file>', says: 'Writes a folder that opens with a double-click', short: 'A copy that opens with a double-click', example: 'ski pack my-talk', more: `Your notes are in it. ${HERE}`,
      options: { 'out folder': 'Where to put it', ...LOOK } },
    { name: 'pictures', takes: '<folder or file>', says: 'Saves a picture of every step, without your notes', short: 'A picture of every step', example: 'ski pictures my-talk --slide 3', more: `It needs Chrome, Edge, Brave or Chromium. ${HERE}`,
      options: { 'out folder': 'Where to put them', dark: 'The dark look', 'slide 3': 'Only that slide', ...LOOK } },
  ] },
  { title: 'Look after it', front: true, commands: [
    { name: 'check', takes: '<folder or file>', says: 'Says what is wrong in a talk, with line numbers', short: 'Find what is wrong in a talk', example: 'ski check my-talk', more: HERE, options: LOOK },
    { name: 'doctor', takes: '', says: 'Says what is missing on this computer', short: 'Find what is missing on this computer', example: 'ski doctor', more: 'It only looks. To see if there is a newer Ski, it asks npm.' },
  ] },
  { title: 'Themes', commands: [
    { name: 'new-theme', takes: '<name>', says: 'Makes a folder with a theme to change', example: 'ski new-theme my-look --for my-talk', more: 'With the folder of a theme you already have, --for and --add only connect it.',
      options: { 'for name': 'A talk that should use it', add: 'Let every talk in this project choose it' } },
    { name: 'check-theme', takes: '<folder>', says: 'Says what is wrong in a theme, and what is hard to read', example: 'ski check-theme my-look' },
  ] },
  { title: 'AI skills and the manual', commands: [
    { name: 'skills', takes: '', says: 'Lists the skills for AI assistants. "ski skills add" copies them here', example: 'ski skills add all --for claude', options: { 'for name': 'Your assistant' } },
    { name: 'manual', takes: '<page or word>', says: 'Shows a page of the manual', example: 'ski manual charts' },
    { name: 'help', takes: '<command>', says: 'Shows this list, or everything about one command', example: 'ski help present' },
  ] },
];
export const COMMANDS = GROUPS.flatMap(({ commands }) => commands);
export const commandNamed = (/** @type {string} */ name) => COMMANDS.find((one) => one.name === name);

/** For Node's own parser: every option of every command. "port 4747" takes a word after it, and "dark" doesn't. @type {Record<string, { type: 'string' | 'boolean', short?: string }>} */
export const OPTIONS = {
  help: { type: 'boolean', short: 'h' },
  ...Object.fromEntries(COMMANDS.flatMap(({ options }) => Object.keys(options ?? {})).map((written) => written.split(' ')).map(([name, takes]) => [name, { type: takes ? 'string' : 'boolean' }])),
};

const SHARED = 'Every talk run from a project can share settings. Put this in its package.json:\n  "ski": { "theme": "…", "artifacts": "…" }';

/** `ski` alone: only what most people need. @param {Paint} paint @param {string} version */
export const frontText = (paint, version) => {
  const width = Math.max(...COMMANDS.map(({ name }) => name.length)) + 4;
  return [
    `${paint.title('Ski')}${version && ` ${paint.soft(version)}`}`,
    'Slides from one text file.',
    ...GROUPS.filter(({ front }) => front).flatMap(({ title, commands }) => ['', paint.head(title), ...commands.map(({ name, short }) => `  ${paint.name(`ski ${name}`)}${' '.repeat(width - name.length)}${short}`)]),
    '',
    `${paint.soft('Themes, AI skills and the manual:')}   ski help`,
    `${paint.soft('Everything about one command:')}       ski help present`,
  ].join('\n');
};

/** `ski help`: every command. @param {Paint} paint */
export const helpText = (paint) => {
  const width = Math.max(...COMMANDS.map(({ name, takes }) => `ski ${name} ${takes}`.length)) + 3;
  return [
    ...GROUPS.flatMap(({ title, commands }) => [
      paint.head(title),
      ...commands.map(({ name, takes, says }) => `  ${paint.name(`ski ${name}`)}${takes && ` ${paint.soft(takes)}`}${' '.repeat(width - `ski ${name}${takes && ` ${takes}`}`.length)}${says}`),
      '',
    ]),
    `${paint.head('Options')}\n  Each command has its own. ${paint.name('ski help present')} shows those of present.`,
    '',
    SHARED,
    '',
    `The manual: press Help in the editor. As a file: ${place(MANUAL, paint)}`,
  ].join('\n');
};

/** `ski help present`: one command. @param {Command} command @param {Paint} paint */
export const commandText = ({ name, takes, says, example, more, options }, paint) => [
  `${paint.title(`ski ${name}`)}${takes && ` ${paint.soft(takes)}`}`,
  `${says}.`,
  ...(options ? ['', paint.head('Options'), table(Object.entries(options).map(([written, about]) => [`--${written}`, about]), paint.name)] : []),
  '',
  `${paint.head('For example')}\n  ${example}`,
  ...(more ? ['', more] : []),
  ...(options === LOOK || options?.['theme name'] ? ['', SHARED] : []),
].join('\n');
