#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { basename, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { MANUAL } from './bundle.mjs';
import { serveEditor } from './edit.mjs';
import { versionsFor } from './editVersions.mjs';
import { newTalk } from './new.mjs';
import { fileName, picturesIn } from './page.mjs';
import { pack } from './pack.mjs';
import { HOST, serve } from './serve.mjs';
import { editorPageFor, findTalk, Oops, pageFor } from './talk.mjs';

const HELP = `ski new <name>                 Makes a folder with a starter talk
ski edit <folder or file>      Opens the editor
ski present <folder or file>   Opens your window and the audience's, from this computer only
ski pack <folder or file>      Writes a folder that opens with a double-click

  --port 4747        for present, and 4748 for edit
  --no-open          for present and edit: don't open a browser
  --out folder       for pack
  --theme name       alpenglow, plain, a package, or a path to a folder
  --demos file       your own demos
  --artifacts folder exported Compose demos

Every talk run from a project can share settings: put "ski": { "theme": "…", "artifacts": "…" } in its package.json.

The manual: press Help in the editor. As a file: ${relative(process.cwd(), MANUAL)}`;

const openPage = (/** @type {string} */ address, /** @type {boolean | undefined} */ stay) => {
  if (stay) return;
  const [opener, ...args] = process.platform === 'darwin' ? ['open', address] : process.platform === 'win32' ? ['cmd', '/c', 'start', '', address] : ['xdg-open', address];
  spawn(opener, args, { stdio: 'ignore', detached: true }).on('error', () => console.log(`\nOpen ${address} in a browser.`)).unref();
};

const main = async () => {
  const { values, positionals: [command, path] } = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: 'string' }, 'no-open': { type: 'boolean' }, out: { type: 'string' }, help: { type: 'boolean', short: 'h' },
      theme: { type: 'string' }, demos: { type: 'string' }, artifacts: { type: 'string' },
    },
  });
  if (values.help || !command) return console.log(HELP);
  if (!['new', 'edit', 'present', 'pack'].includes(command)) throw new Oops(`"${command}" is not a command.\n\n${HELP}`);
  if (command === 'new') {
    const folder = newTalk(path ?? '');
    const where = relative(process.cwd(), folder);
    const short = !where || where.startsWith('..') ? folder : where;
    return console.log(`Ready: ${folder}\n\nNext:  ski edit ${/\s/.test(short) ? JSON.stringify(short) : short}`);
  }
  if (!path) throw new Oops(`Which talk? For example: ski ${command} my-talk`);
  const port = Number(values.port ?? (command === 'edit' ? 4748 : 4747));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Oops(`"${values.port}" is not a port`);

  const taken = (/** @type {any} */ error) => {
    if (error.code === 'EADDRINUSE') throw new Oops(`Port ${port} is taken. If that is this talk, it is already at http://${HOST}:${port}${command === 'edit' ? '/edit' : ''}\nOtherwise add --port ${port + 1}`);
    throw error;
  };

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
