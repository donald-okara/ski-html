#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { serveEditor } from './edit.mjs';
import { doctor, doctorText, versionOfSki } from './doctor.mjs';
import { versionsFor } from './editVersions.mjs';
import { commandNamed, COMMANDS, commandText, frontText, helpText, OPTIONS } from './help.mjs';
import { newTalk } from './new.mjs';
import { addToProject, newTheme, themeFolder, useFor } from './newTheme.mjs';
import { fileName, picturesIn } from './page.mjs';
import { pack } from './pack.mjs';
import { HOST, serve } from './serve.mjs';
import { addedText, addSkills, skillsText } from './skills.mjs';
import { editorPageFor, findTalk, isTalkFolder, Oops, pageFor } from './talk.mjs';
import { closest, paintFor, place, table, terminalOf, withSunguch } from './terminal.mjs';

const paint = paintFor(terminalOf());

/** A path as somebody types it, or an argument with a space in it. @param {string} text */
const quoted = (text) => (/\s/.test(text) ? JSON.stringify(text) : text);

const openPage = (/** @type {string} */ address, /** @type {boolean | undefined} */ stay) => {
  if (stay) return;
  const [opener, ...args] = process.platform === 'darwin' ? ['open', address] : process.platform === 'win32' ? ['cmd', '/c', 'start', '', address] : ['xdg-open', address];
  spawn(opener, args, { stdio: 'ignore', detached: true }).on('error', () => console.log(`\nOpen ${address} in a browser.`)).unref();
};

/** A path as somebody would type it from here. @param {string} folder */
const typed = (folder) => {
  const where = relative(process.cwd(), folder);
  const short = !where || where.startsWith('..') ? folder : where;
  return quoted(short);
};

/** `ski new-theme`: makes one, or gives one that is there to a talk or a project. @param {string} path @param {{ for?: string, add?: boolean }} values */
const theme = async (path, { for: talk, add }) => {
  const there = resolve(path);
  const old = Boolean(path) && existsSync(there) && (talk !== undefined || add);
  const folder = old ? themeFolder(path) : newTheme(path).folder;
  if (!old) console.log(`Ready: ${folder}\n  theme.css   colours, fonts and surfaces, light and dark. Change this one\n  index.js    its name, and the theme it starts from\n  README.md   how to use it and how to share it`);
  const did = [
    ...(talk === undefined ? [] : [useFor(folder, talk)]),
    ...(add ? [addToProject(folder, (await (await import('./checkTheme.mjs')).factsOf(folder)).id ?? '')] : []),
  ];
  const [name, dotted] = [typed(folder), typed(folder).replace(/^(?=[^"./])/, './').replace(/^"(?=[^./])/, '"./')];
  if (did.length) return console.log(`${old ? '' : '\n'}${did.join('\n')}`);
  console.log(`\nSee it in a talk:                    ski edit my-talk --theme ${dotted}\nKeep it for one talk:                ski new-theme ${name} --for my-talk\nLet every talk here choose it:       ski new-theme ${name} --add\nCheck it when you have changed it:   ski check-theme ${name}`);
};

/** @typedef {{ port?: string, 'no-open'?: boolean, out?: string, help?: boolean, dark?: boolean, slide?: string, for?: string, add?: boolean, theme?: string, demos?: string, artifacts?: string }} Values */

/** @param {string} typo */
const noCommand = (typo) => {
  const paint = paintFor(terminalOf(process.stderr));
  const meant = closest(typo, COMMANDS.map(({ name }) => name));
  const say = (/** @type {string} */ words, /** @type {(text: string) => string} */ colour) => (paint.on ? colour(words) : `"${words}"`);
  const line = process.argv.slice(2);
  const at = line.indexOf(typo);
  const better = ['ski', ...line.map((word, i) => (i === at ? meant ?? '' : quoted(word)))].join(' ');
  return `There is no command called ${say(typo, paint.head)}. ${meant ? `Did you mean ${say(better, paint.name)}?` : `${say('ski help', paint.name)} lists them all.`}`;
};
/** An option that doesn't exist, in one line. The rest of what Node says about options is clear. @param {any} error */
const optionText = (error) => {
  const typo = error.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' && String(error.message).match(/'--?([^'\s]+)/)?.[1];
  if (!typo) return error.message;
  const meant = closest(typo, Object.keys(OPTIONS));
  return `There is no option --${typo}. ${meant ? `Did you mean --${meant}?` : '"ski help" and a command, such as "ski help present", lists its options.'}`;
};

/** How long a talk is, or nothing when its look can't be loaded. That is said elsewhere. @param {import('./talk.mjs').Talk} talk */
const lengthOf = async (talk) => {
  const { checkTalk, sizeText } = await import('./check.mjs');
  return checkTalk(talk).then(sizeText, () => '');
};
/** The first line about a talk. @param {string} title @param {string} [size] */
const heading = (title, size) => `${paint.title(title)}${size ? `  ${paint.soft(size)}` : ''}`;
/** Where what is made from a talk goes: here, or beside the talk when here is the talk itself. @param {import('./talk.mjs').Talk} talk @param {string} what */
const beside = (talk, what) => resolve(talk.folder === process.cwd() ? dirname(talk.folder) : '.', `${fileName(basename(talk.folder))}-${what}`);
const ready = (/** @type {string} */ words) => `${paint.good(paint.on ? '✓ ' : '')}${paint.title(words)}`;

const main = async () => {
  const { values: all, positionals: [command, path, ...rest] } = parseArgs({ allowPositionals: true, options: OPTIONS });
  const values = /** @type {Values} */ (all);
  if (!command) return console.log(values.help ? helpText(paint) : withSunguch('hello', (paint) => frontText(paint, versionOfSki())));
  const asked = command === 'help' ? path : values.help ? command : undefined;
  if (command === 'help' && !asked) return console.log(helpText(paint));
  const known = commandNamed(asked ?? command);
  if (!known && values.help) return console.log(helpText(paint));
  if (!known) throw new Oops(noCommand(asked ?? command));
  if (asked) return console.log(commandText(known, paint));
  if (command === 'new') {
    const folder = newTalk(path ?? '');
    return console.log(withSunguch('celebrate', (paint) => [
      `${paint.good(paint.on ? '✓ ' : '')}${paint.title(`${basename(folder)} is ready`)}`,
      `  ${paint.soft(place(folder, paint))}`,
      '',
      paint.head('Next'),
      ...(folder === process.cwd() ? [] : [`  ${paint.name(`cd ${typed(folder)}`)}`]),
      table([['ski edit', 'Write it'], ['ski present', 'Give it']], paint.name),
    ].join('\n')));
  }
  if (command === 'doctor') {
    const findings = await doctor();
    console.log(doctorText(findings, paint));
    if (findings.some(({ state }) => state === 'bad')) process.exitCode = 1;
    return;
  }
  if (command === 'new-theme') return theme(path ?? '', values);
  if (command === 'check-theme') {
    if (!path) throw new Oops('Which theme? For example: ski check-theme my-look');
    const { checkTheme, themeText } = await import('./checkTheme.mjs');
    const report = await checkTheme(path);
    console.log(themeText(report));
    if (report.fix.length) process.exitCode = 1;
    return;
  }
  if (command === 'skills') {
    if (path && path !== 'add') throw new Oops(`"ski skills ${path}" is not a command. "ski skills" lists them, and "ski skills add ${path} --for claude" copies one here`);
    return console.log(path ? addedText(addSkills(rest, values.for)) : skillsText());
  }
  if (command === 'manual') {
    const { manual } = await import('./manual.mjs');
    const { text, found } = await manual([path ?? '', ...rest].join(' '));
    console.log(text);
    if (!found) process.exitCode = 1;
    return;
  }
  if (!path && !isTalkFolder(process.cwd())) throw new Oops(`Which talk? This folder isn't one. For example: ski ${command} my-talk`);
  return withTalk(command, path ?? '.', values);
};

/** The commands for a talk. @param {string} command @param {string} path @param {Values} values */
const withTalk = async (command, path, values) => {
  const port = Number(values.port ?? (command === 'edit' ? 4748 : 4747));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Oops(`"${values.port}" is not a port`);

  const taken = (/** @type {any} */ error) => {
    if (error.code === 'EADDRINUSE') throw new Oops(`Port ${port} is taken. If that is this talk, it is already at http://${HOST}:${port}${command === 'edit' ? '/edit' : ''}\nOtherwise add --port ${port + 1}`);
    throw error;
  };

  if (command === 'check') {
    const { checkTalk, checkText } = await import('./check.mjs');
    const report = await checkTalk(findTalk(path, { ...values, packed: false }));
    console.log(checkText(report, paint));
    if (report.problems.length) process.exitCode = 1;
    return;
  }
  if (command === 'pictures') {
    const { pictures, picturesText } = await import('./pictures.mjs');
    const slide = values.slide === undefined ? undefined : Number(values.slide);
    if (slide !== undefined && !(Number.isInteger(slide) && slide > 0)) throw new Oops(`"${values.slide}" is not the number of a slide`);
    const talk = findTalk(path, { ...values, packed: false });
    const out = resolve(values.out ?? beside(talk, 'pictures'));
    return console.log(picturesText(await pictures(talk, out, { dark: values.dark, slide }), place(out, paint), paint));
  }

  if (command === 'edit') {
    const talk = findTalk(path, { ...values, packed: false });
    const pages = { editor: await editorPageFor(talk), talk: (/** @type {string} */ now) => pageFor(talk, now) };
    const extras = await versionsFor(talk).catch((error) => console.log(`Versions are off: ${error instanceof Error ? error.message : error}\n`));
    await serveEditor(talk, pages, port, extras ?? undefined).catch(taken);
    const address = `http://${HOST}:${port}/edit`;
    console.log(`${heading(talk.read().title, await lengthOf(talk))}\n\n  The editor   ${paint.name(address)}\n  The file     ${place(talk.file, paint)}\n\n${paint.soft('Changes are saved as you make them. Press Ctrl+C here when you are done.')}`);
    if (findTalk(path, values).code.packed) console.log('\nThis is a packed copy. The look packed inside it can\'t be used here. Add --theme to choose one.');
    return openPage(address, values['no-open']);
  }

  const talk = findTalk(path, values);
  const { text, title } = talk.read();
  const page = await pageFor(talk, text);

  if (command === 'pack') {
    const out = resolve(values.out ?? beside(talk, 'packed'));
    const missing = await pack(talk, page, out);
    console.log(`${ready(`${title} is packed`)}\n  ${paint.name(place(out, paint))}\n\nDouble-click index.html in it. Your notes are in there too.`);
    if (missing.length) console.log(`\nNot included:\n${missing.map((name) => `  ${name}`).join('\n')}`);
    return;
  }

  await serve(talk, (now) => pageFor(talk, now), port).catch(taken);
  const address = `http://${HOST}:${port}`;
  console.log(`${heading(title, await lengthOf(talk))}\n\n  Your window    ${paint.name(address)}\n  The audience   ${paint.name(`${address}/?slides`)}\n\n${paint.soft("Your window opens the audience's. Press Ctrl+C here when the talk is over.")}`);
  const online = picturesIn(text).filter((name) => /^https?:/i.test(name));
  if (online.length) console.log(`\nThese need the internet. "ski pack" saves copies:\n${online.map((name) => `  ${name}`).join('\n')}`);
  openPage(address, values['no-open']);
};

main().catch((error) => {
  console.error(error instanceof Oops ? error.message : error?.code?.startsWith?.('ERR_PARSE_ARGS') ? optionText(error) : error);
  process.exit(1);
});
