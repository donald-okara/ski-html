// Does what a new person does: packs Ski, installs it in an empty folder with an empty
// cache, and makes, shows and packs a talk with it. Fails if any of that does.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'ski-html-'));
const shell = process.platform === 'win32';
const run = (command, args, cwd = home) => execFileSync(command, args, { cwd, encoding: 'utf8', shell, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, npm_config_cache: join(home, 'cache') } });
const say = (text) => console.log(`✓ ${text}`);

try {
  run('npm', ['pack', '--pack-destination', home], root);
  const file = readdirSync(home).find((name) => name.endsWith('.tgz'));
  writeFileSync(join(home, 'package.json'), '{ "private": true, "type": "module" }');
  run('npm', ['install', '--no-audit', '--no-fund', `./${file}`]);
  say(`${file} installs in an empty folder`);

  const ski = (...args) => run(process.execPath, [join(home, 'node_modules/ski-html/dist/cli/ski.mjs'), ...args]);
  if (/^ *ski new/m.test(ski('--help'))) {
    ski('new', 'my-talk');
    assert.ok(existsSync(join(home, 'my-talk/talk.md')));
    say('ski new makes a talk');
  } else {
    mkdirSync(join(home, 'my-talk'));
    writeFileSync(join(home, 'my-talk/talk.md'), ':: scene Hello\nWords\n');
  }

  assert.match(ski('check', 'my-talk'), /Nothing to fix/);
  assert.match(ski('manual', 'charts'), /^# Charts/);
  say('ski check and ski manual answer');

  ski('new-theme', 'my-look', '--for', 'my-talk', '--add');
  assert.doesNotMatch(ski('check-theme', 'my-look'), /To fix/);
  assert.equal(JSON.parse(readFileSync(join(home, 'my-talk/talk.json'), 'utf8')).theme, '../my-look');
  assert.equal(JSON.parse(readFileSync(join(home, 'package.json'), 'utf8')).ski.themes['my-look'].from, './my-look');
  say('ski new-theme makes a theme, and the talk uses it');

  ski('skills', 'add', 'all', '--for', 'claude');
  assert.ok(existsSync(join(home, '.claude/skills/ski-write-talk/SKILL.md')));
  say('ski skills copies the skills');

  // The guide's third level, with a theme that has a drawing in it.
  const guide = readFileSync(join(home, 'node_modules/ski-html/dist/THEMES.md'), 'utf8');
  for (const [, name, text] of guide.matchAll(/^```\w+ (my-poster\/[\w.]+)\n([\s\S]*?)^```$/gm)) {
    mkdirSync(join(home, 'my-poster'), { recursive: true });
    writeFileSync(join(home, name), text);
  }
  assert.doesNotMatch(ski('check-theme', 'my-poster'), /To fix/);
  say('the theme from the guide works');

  // It needs a browser. A computer without one can still do everything else.
  try {
    ski('pictures', 'my-talk');
    assert.ok(existsSync(join(home, 'my-talk-pictures/all.png')));
    say('ski pictures saves the slides');
  } catch (error) {
    if (process.env.CI || error instanceof assert.AssertionError) throw error;
    say('ski pictures was left out: no browser here');
  }

  ski('pack', 'my-talk', '--out', 'packed');
  const page = readFileSync(join(home, 'packed/index.html'), 'utf8');
  assert.match(page, /data:font\/woff2/, 'the fonts are inside');
  assert.doesNotMatch(page, /<script[^>]+src=|<link[^>]+stylesheet|@import/, 'nothing is left to load');
  say('ski pack writes a page with everything in it');

  // The commands that keep running: start each one, ask for its page, stop it.
  for (const [command, path, port] of [['present', '/', 4797], ['edit', '/edit', 4798]]) {
    if (!ski('--help').includes(`ski ${command}`)) continue;
    const child = spawn(process.execPath, [join(home, 'node_modules/ski-html/dist/cli/ski.mjs'), command, 'my-talk', '--no-open', '--port', String(port)], { cwd: home, stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      await new Promise((ready, failed) => {
        child.stdout.once('data', ready);
        child.once('exit', () => failed(new Error(`ski ${command} stopped`)));
      });
      const reply = await fetch(`http://127.0.0.1:${port}${path}`);
      assert.equal(reply.status, 200);
      assert.match(await reply.text(), /id="ski-talk"/);
      say(`ski ${command} answers`);
    } finally {
      child.kill();
    }
  }

  // As a library: in Node, and for TypeScript under both ways of finding files.
  writeFileSync(join(home, 'use.mjs'), "import { parseDeck } from 'ski-html/format';\nimport { Player } from 'ski-html';\nimport { alpenglow } from 'ski-html/alpenglow';\nif (parseDeck(':: scene Hi').scenes.length !== 1 || !Player || alpenglow.id !== 'ski') process.exit(1);\n");
  run(process.execPath, ['use.mjs']);
  // Both kinds of page: with your window, and the one for people who only watch.
  writeFileSync(join(home, 'pages.mjs'), "import { talkPage } from 'ski-html/bundle';\nfor (const view of [false, true]) if (!(await talkPage({ view })).includes('ski-talk')) process.exit(1);\n");
  run(process.execPath, ['pages.mjs']);
  writeFileSync(join(home, 'use.ts'), "import { parseDeck, SkiProvider, type ParsedDeck } from 'ski-html';\nimport { alpenglow } from 'ski-html/alpenglow';\nimport { zip } from 'ski-html/zip';\nexport const deck: ParsedDeck = parseDeck('', { cues: alpenglow.cues });\nexport const all = [SkiProvider, zip];\n// @ts-expect-error a deck isn't a number\nexport const wrong: number = parseDeck('');\n");
  const tsc = join(root, 'node_modules/typescript/bin/tsc');
  run('npm', ['install', '--no-audit', '--no-fund', '@types/react@19']);
  for (const [module, resolution] of [['nodenext', 'nodenext'], ['esnext', 'bundler']]) run(process.execPath, [tsc, '--noEmit', '--strict', '--module', module, '--moduleResolution', resolution, '--target', 'es2022', '--lib', 'es2022,dom,dom.iterable', 'use.ts']);
  say('it can be imported, and its types are right');
} finally {
  rmSync(home, { recursive: true, force: true });
}
