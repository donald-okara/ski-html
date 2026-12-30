import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify, stripVTControlCharacters } from 'node:util';
import { doctor, doctorText } from './doctor.mjs';
import { COMMANDS, commandNamed, commandText, frontText, GROUPS, helpText, OPTIONS } from './help.mjs';
import { closest, COLOURS, paintFor, PLAIN, sunguch, terminalOf, withSunguch } from './terminal.mjs';

const cli = fileURLToPath(new URL('./ski.mjs', import.meta.url));
const starter = fileURLToPath(new URL('../starter', import.meta.url));
const home = realpathSync(mkdtempSync(join(tmpdir(), 'ski-terminal-')));
after(() => rmSync(home, { recursive: true, force: true }));

const DOTS = /[\u2800-\u28ff]/;
const FULL = { colour: true, deep: true, drawings: true, width: 100 };
const run = async (args: string[], cwd = home, env = {}) => {
  try {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [cli, ...args], { cwd, env: { ...process.env, ...env } });
    return { code: 0, said: stdout + stderr };
  } catch (error) {
    const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string };
    return { code, said: stdout + stderr };
  }
};

test('colours and the picture are only for a terminal that can show them', () => {
  const screen = { isTTY: true, columns: 100 };
  const env = { TERM: 'xterm-256color', LANG: 'en_US.UTF-8' };
  assert.deepEqual(terminalOf(screen, { ...env, COLORTERM: 'truecolor' }, 'darwin'), FULL);
  for (const [stream, extra] of [[{ isTTY: false }, {}], [screen, { NO_COLOR: '1' }], [screen, { TERM: 'dumb' }], [screen, { CI: 'true' }], [screen, { CI: '1' }]] as const) {
    const { colour, drawings } = terminalOf(stream, { ...env, ...extra }, 'darwin');
    assert.ok(!colour && !drawings, JSON.stringify(extra));
  }
  // Letters that this place doesn't have would be boxes or question marks.
  for (const [extra, platform] of [[{ LC_ALL: 'C' }, 'linux'], [{ TERM: 'linux' }, 'linux'], [{}, 'win32']] as const) {
    assert.ok(!terminalOf(screen, { ...env, ...extra }, platform).drawings, `${JSON.stringify(extra)} ${platform}`);
  }
  assert.ok(terminalOf(screen, { WT_SESSION: 'x' }, 'win32').drawings);
});

test('Sunguch stands beside the words, or isn’t there at all', () => {
  const words = (paint: typeof PLAIN) => frontText(paint, '1.2.3');
  const beside = withSunguch('hello', words, FULL);
  assert.match(beside, DOTS);
  for (const line of words(PLAIN).split('\n').filter(Boolean)) assert.ok(stripVTControlCharacters(beside).includes(line), line);
  assert.ok(stripVTControlCharacters(beside).split('\n').every((line) => line.length <= 100));
  // Too narrow for both: the same words, with nothing else.
  assert.equal(withSunguch('hello', words, { ...FULL, width: 60 }), words(PLAIN));
  assert.equal(withSunguch('hello', words, { colour: false, deep: false, drawings: false, width: 200 }), words(PLAIN));
  assert.doesNotMatch(words(PLAIN), /\x1b/);
});

test('the dots are whole, and every pose is there', () => {
  for (const pose of ['hello', 'celebrate'] as const) {
    for (const deep of [true, false]) {
      const lines = sunguch(pose, deep);
      assert.ok(lines.length >= 10 && lines.length <= 16, pose);
      assert.match(stripVTControlCharacters(lines.join('')), /^[ \u2800-\u28ff]+$/);
      assert.ok(lines.every((line) => line.endsWith('\x1b[0m')));
    }
  }
});

test('every colour for words can be read on a dark and on a light background', () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((one) => (one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };
  for (const [name, colour] of Object.entries(COLOURS)) for (const back of ['#ffffff', '#1e1e1e']) assert.ok(contrast(colour, back) >= 3.9, `${name} on ${back}: ${contrast(colour, back)}`);
});

test('every command and every option can be found in the help', () => {
  const help = helpText(PLAIN);
  const front = frontText(PLAIN, '');
  for (const { name, options = {}, example } of COMMANDS) {
    assert.ok(help.includes(`  ski ${name}`), name);
    assert.ok(example.startsWith(`ski ${name}`), example);
    const own = commandText(commandNamed(name)!, PLAIN);
    for (const written of Object.keys(options)) assert.ok(own.includes(`  --${written} `), `${name} ${written}`);
  }
  assert.deepEqual(Object.keys(OPTIONS).sort(), ['add', 'artifacts', 'dark', 'demos', 'for', 'help', 'no-open', 'out', 'port', 'slide', 'theme']);
  for (const { front: early, commands } of GROUPS) for (const { name } of commands) assert.equal(front.includes(`\n  ski ${name} `), Boolean(early), name);
  assert.ok(!help.includes('../'), 'the path to the manual is whole');
});

test('piped, it is plain, and help says the same in both ways', async () => {
  const [alone, help, same, one, two] = await Promise.all([run([]), run(['help']), run(['--help']), run(['help', 'present']), run(['present', '--help'])]);
  for (const { code, said } of [alone, help, same, one, two]) {
    assert.equal(code, 0);
    assert.doesNotMatch(said, /\x1b|[\u2800-\u28ff]/);
  }
  assert.equal(help.said, same.said);
  assert.equal(one.said, two.said);
  assert.match(one.said, /--port 4747/);
});

test('a typo gets one line, with what was meant', async () => {
  assert.equal(closest('presnt', COMMANDS.map(({ name }) => name)), 'present');
  assert.equal(closest('banana', COMMANDS.map(({ name }) => name)), undefined);
  for (const [typed, meant] of [[['presnt', 'my-talk'], /presnt.*Did you mean "ski present my-talk"\?/], [['banana'], /banana.*"ski help"/], [['present', '--prot', '3'], /--prot.*Did you mean --port\?/], [['help', 'chekc'], /Did you mean "ski help check"\?/]] as const) {
    const { code, said } = await run([...typed]);
    assert.equal(code, 1, typed.join(' '));
    assert.match(said, meant);
    assert.equal(said.trim().split('\n').length, 1, said);
  }
});

test('in the folder of a talk its name can be left out', async () => {
  const talk = join(home, 'bread');
  cpSync(starter, talk, { recursive: true });
  const named = await run(['check', 'bread']);
  const inside = await run(['check'], talk);
  assert.deepEqual(inside, named);
  assert.equal(inside.code, 0);
  assert.match((await run(['pack'], talk)).said, /bread-packed/);
  // Beside the talk, so that the talk doesn't fill up with copies of itself.
  assert.ok(readFileSync(join(home, 'bread-packed/index.html')));
  for (const command of ['edit', 'present', 'check', 'pack', 'pictures']) {
    const { code, said } = await run([command]);
    assert.equal(code, 1);
    assert.equal(said, `Which talk? This folder isn't one. For example: ski ${command} my-talk\n`);
  }
});

test('in the folder of a talk, the settings of its project still count', async () => {
  const project = join(home, 'project');
  mkdirSync(project);
  cpSync(starter, join(project, 'talk'), { recursive: true });
  writeFileSync(join(project, 'package.json'), JSON.stringify({ ski: { theme: './nowhere' } }));
  for (const [args, cwd] of [[['check', 'talk'], project], [['check'], join(project, 'talk')]] as const) {
    const { said } = await run([...args], cwd);
    assert.match(said, /nowhere/, cwd);
  }
});

test('the doctor looks, says what is missing, and carries on without npm', async () => {
  let newest = '9.0.0';
  const asked: string[] = [];
  const npm = createServer((request, reply) => {
    asked.push(request.url!);
    reply.end(JSON.stringify({ version: newest }));
  }).listen(0, '127.0.0.1');
  await new Promise((done) => npm.once('listening', done));
  const registry = `http://127.0.0.1:${(npm.address() as AddressInfo).port}/`;
  const bin = join(home, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'broken'), '#!/bin/sh\nexit 1\n');
  chmodSync(join(bin, 'broken'), 0o755);
  const look = (given: Parameters<typeof doctor>[0]) => doctor({ version: '1.2.0', node: '22.1.0', platform: 'darwin', ...given, env: { npm_config_registry: registry, FFMPEG: join(bin, 'broken'), ...given?.env } });

  const old = await look({});
  assert.deepEqual(old.map(({ state }) => state), ['look', 'good', 'look']);
  assert.match(doctorText(old, PLAIN), /there is a newer one, 9\.0\.0\n +npm install -g /);
  assert.match(old[2].says, /doesn't start/);
  newest = '1.2.0';
  assert.equal((await look({}))[0].says, 'the newest');
  newest = 'rm -rf /; \x1b[31m';
  assert.match((await look({}))[0].says, /didn't answer/);
  npm.close();
  npm.closeAllConnections();
  assert.match((await look({}))[0].says, /didn't answer/);
  assert.equal((await look({ node: '20.9.0' }))[1].state, 'bad');
  // A copy without a version has nothing to ask for.
  const before = asked.length;
  await look({ version: '' });
  assert.equal(asked.length, before);
  assert.ok(asked.every((path) => path.endsWith('/latest')));
  assert.match(stripVTControlCharacters(doctorText(old, paintFor(FULL))), /^! Ski 1\.2\.0/);
});

test('ffmpeg: how to get it, on this system', async () => {
  const [mac, windows] = await Promise.all(['darwin', 'win32'].map((platform) => doctor({ version: '', env: { PATH: home }, platform })));
  if (mac[2].state === 'look') assert.equal(mac[2].run, 'brew install ffmpeg');
  assert.equal(windows[2].run, 'winget install ffmpeg');
});

