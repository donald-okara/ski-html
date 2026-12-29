#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { MANUAL } from './bundle.mjs';
import { serveEditor } from './edit.mjs';
import { versionsFor } from './editVersions.mjs';
import { newTalk } from './new.mjs';
import { addToProject, newTheme, themeFolder, useFor } from './newTheme.mjs';
import { fileName, picturesIn } from './page.mjs';
import { pack } from './pack.mjs';
import { HOST, serve } from './serve.mjs';
import { addedText, addSkills, skillsText } from './skills.mjs';
import { editorPageFor, findTalk, Oops, pageFor } from './talk.mjs';

const HELP = `ski new <name>                 Makes a folder with a starter talk
ski edit <folder or file>      Opens the editor
ski present <folder or file>   Opens your window and the audience's, from this computer only
ski pack <folder or file>      Writes a folder that opens with a double-click
ski check <folder or file>     Says what is wrong in a talk, with line numbers
ski pictures <folder or file>  Saves a picture of every step, without your notes

ski new-theme <name>           Makes a folder with a theme to change
ski check-theme <folder>       Says what is wrong in a theme, and what is hard to read
ski skills                     Lists the skills for AI assistants. "ski skills add" copies them here
ski manual <page or word>      Shows a page of the manual

  --port 4747        for present, and 4748 for edit
  --no-open          for present and edit: don't open a browser
  --out folder       for pack and pictures
  --dark             for pictures: the dark look
  --slide 3          for pictures: only that slide
  --for name         for new-theme: a talk that should use it. For skills add: your assistant
  --add              for new-theme: let every talk in this project choose it
  --theme name       alpenglow, plain, a package, or a path to a folder
  --demos file       your own demos
  --artifacts folder exported Compose demos

Every talk run from a project can share settings: put "ski": { "theme": "…", "artifacts": "…" } in its package.json.

The manual: press Help in the editor. As a file: ${relative(process.cwd(), MANUAL)}`;

const COMMANDS = ['new', 'edit', 'present', 'pack', 'check', 'pictures', 'new-theme', 'check-theme', 'skills', 'manual'];

const openPage = (/** @type {string} */ address, /** @type {boolean | undefined} */ stay) => {
  if (stay) return;
  const [opener, ...args] = process.platform === 'darwin' ? ['open', address] : process.platform === 'win32' ? ['cmd', '/c', 'start', '', address] : ['xdg-open', address];
  spawn(opener, args, { stdio: 'ignore', detached: true }).on('error', () => console.log(`\nOpen ${address} in a browser.`)).unref();
};

/** A path as somebody would type it from here. @param {string} folder */
const typed = (folder) => {
  const where = relative(process.cwd(), folder);
  const short = !where || where.startsWith('..') ? folder : where;
  return /\s/.test(short) ? JSON.stringify(short) : short;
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

const main = async () => {
  const { values, positionals: [command, path, ...rest] } = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: 'string' }, 'no-open': { type: 'boolean' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' },
      dark: { type: 'boolean' }, slide: { type: 'string' }, for: { type: 'string' }, add: { type: 'boolean' },
      theme: { type: 'string' }, demos: { type: 'string' }, artifacts: { type: 'string' },
    },
  });
  if (values.help || !command) return console.log(HELP);
  if (!COMMANDS.includes(command)) throw new Oops(`"${command}" is not a command.\n\n${HELP}`);
  if (command === 'new') return console.log(`Ready: ${newTalk(path ?? '')}\n\nNext:  ski edit ${typed(resolve(path ?? ''))}`);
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
  if (!path) throw new Oops(`Which talk? For example: ski ${command} my-talk`);
  const port = Number(values.port ?? (command === 'edit' ? 4748 : 4747));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Oops(`"${values.port}" is not a port`);

  const taken = (/** @type {any} */ error) => {
    if (error.code === 'EADDRINUSE') throw new Oops(`Port ${port} is taken. If that is this talk, it is already at http://${HOST}:${port}${command === 'edit' ? '/edit' : ''}\nOtherwise add --port ${port + 1}`);
    throw error;
  };

  if (command === 'check') {
    const { checkTalk, checkText } = await import('./check.mjs');
    const report = await checkTalk(findTalk(path, { ...values, packed: false }));
    console.log(checkText(report));
    if (report.problems.length) process.exitCode = 1;
    return;
  }
  if (command === 'pictures') {
    const { pictures, picturesText } = await import('./pictures.mjs');
    const slide = values.slide === undefined ? undefined : Number(values.slide);
    if (slide !== undefined && !(Number.isInteger(slide) && slide > 0)) throw new Oops(`"${values.slide}" is not the number of a slide`);
    const talk = findTalk(path, { ...values, packed: false });
    const out = resolve(values.out ?? `${fileName(basename(talk.folder))}-pictures`);
    return console.log(picturesText(await pictures(talk, out, { dark: values.dark, slide }), out));
  }

  if (command === 'edit') {
    const talk = findTalk(path, { ...values, packed: false });
    const pages = { editor: await editorPageFor(talk), talk: (/** @type {string} */ now) => pageFor(talk, now) };
    const extras = await versionsFor(talk).catch((error) => console.log(`Versions are off: ${error instanceof Error ? error.message : error}\n`));
    await serveEditor(talk, pages, port, extras ?? undefined).catch(taken);
    const address = `http://${HOST}:${port}/edit`;
    console.log(`${talk.read().title}\n\nThe editor:  ${address}\nThe file:    ${talk.file}\n\nChanges are saved as you make them. Press Ctrl+C here when you are done.`);
    if (findTalk(path, values).code.packed) console.log('\nThis is a packed copy. The look packed inside it can\'t be used here. Add --theme to choose one.');
    return openPage(address, values['no-open']);
  }

  const talk = findTalk(path, values);
  const { text, title } = talk.read();
  const page = await pageFor(talk, text);

  if (command === 'pack') {
    const out = resolve(values.out ?? `${fileName(basename(talk.folder))}-packed`);
    const missing = await pack(talk, page, out);
    console.log(`${title}\n\nReady: ${out}\nDouble-click index.html in it.`);
    if (missing.length) console.log(`\nNot included:\n${missing.map((name) => `  ${name}`).join('\n')}`);
    return;
  }

  await serve(talk, (now) => pageFor(talk, now), port).catch(taken);
  const address = `http://${HOST}:${port}`;
  console.log(`${title}\n\nYour window:   ${address}\nThe audience:  ${address}/?slides\n\nYour window opens the audience's. If it can't, it shows a button.\nPress Ctrl+C here when the talk is over.`);
  const online = picturesIn(text).filter((name) => /^https?:/i.test(name));
  if (online.length) console.log(`\nThese need the internet. "ski pack" saves copies:\n${online.map((name) => `  ${name}`).join('\n')}`);
  openPage(address, values['no-open']);
};

main().catch((error) => {
  console.error(error instanceof Oops || error?.code?.startsWith?.('ERR_PARSE_ARGS') ? error.message : error);
  process.exit(1);
});
