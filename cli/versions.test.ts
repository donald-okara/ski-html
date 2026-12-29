import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { emptyPage } from './page.mjs';
import { findTalk } from './talk.mjs';
import { openVersions } from './versions.mjs';

// A name set where the tests run must not stand in for the one a project lacks.
for (const name of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL']) delete process.env[name];
const home = realpathSync(mkdtempSync(join(tmpdir(), 'ski-versions-')));
after(() => rmSync(home, { recursive: true, force: true }));
const author = { name: 'Someone', email: 'someone@example.com' };
let count = 0;

/** A project with a talk in it and one other file. Its own settings must never be used or changed. */
const project = ({ inside = 'talks/plants/', commit = true } = {}) => {
  const root = join(home, `project ${++count}`);
  const folder = join(root, inside);
  const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const write = (path: string, text: string | Buffer) => {
    mkdirSync(join(root, path, '..'), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  mkdirSync(folder, { recursive: true });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Private');
  git('config', 'user.email', 'private@example.com');
  write(`${inside}talk.md`, ':: scene Plants\nOne');
  write('other.txt', 'one');
  if (commit) {
    git('add', '-A');
    git('commit', '-qm', 'Start');
  }
  const open = async (options = {}) => (await openVersions(findTalk(folder, { cwd: root }), { author, ...options }))!;
  return { root, folder, git, write, open, read: (path: string) => readFileSync(join(root, path), 'utf8') };
};
const last = (git: (...args: string[]) => string, format: string) => git('log', '-1', `--format=${format}`);

test('a version has this talk and nothing else, whatever else is going on', async () => {
  const { git, write, open } = project();
  write('other.txt', 'staged');
  git('add', 'other.txt');
  write('other.txt', 'changed again');
  write('new.txt', 'new');
  write('talks/plants-2/talk.md', 'another talk');
  write('talks/plants/talk.md', ':: scene Plants\nTwo');
  write('talks/plants/images/a [1].png', Buffer.from([1, 2, 255, 0]));
  const versions = await open();
  assert.deepEqual((await versions.state()).files, [{ path: 'images/a [1].png', how: 'new' }, { path: 'talk.md', how: 'changed' }]);
  const saved = await versions.save('  Two\nlines ');
  assert.equal(saved!.files, 2);
  assert.equal(saved!.note, undefined);
  assert.equal(git('show', '--format=%s', '--name-only', 'HEAD'), 'Two lines\n\ntalks/plants/images/a [1].png\ntalks/plants/talk.md');
  assert.equal(last(git, '%an %ae %cn %ce'), 'Someone someone@example.com Someone someone@example.com');
  assert.equal(git('reflog', '-1', '--format=%gn %ge'), 'Someone someone@example.com');
  // The rest is as it was: one change prepared, one not, two new.
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), 'MM other.txt\n?? new.txt\n?? talks/plants-2/talk.md');
  assert.equal(git('show', ':other.txt'), 'staged');
  assert.equal(git('config', 'user.email'), 'private@example.com');
  assert.deepEqual((await versions.state()).files, []);
  const before = git('rev-parse', 'HEAD');
  assert.equal(await versions.save('again'), null);
  assert.equal(git('rev-parse', 'HEAD'), before);
});

test('it stays on the branch that is open, and needs one', async () => {
  const { git, write, open } = project();
  git('switch', '-qc', 'work');
  write('talks/plants/talk.md', 'Two');
  const versions = await open();
  assert.equal((await versions.state()).branch, 'work');
  await versions.save('On work');
  assert.equal(git('branch', '--show-current'), 'work');
  assert.equal(git('rev-parse', 'work^'), git('rev-parse', 'main'));
  git('switch', '-q', '--detach');
  write('talks/plants/talk.md', 'Three');
  assert.match((await versions.state()).stop!, /not on a branch/);
  await assert.rejects(versions.save('lost'), /not on a branch/);
  assert.equal(git('rev-parse', 'HEAD'), git('rev-parse', 'work'));
});

test('nothing is saved in the middle of a merge, or for a talk git leaves out', async () => {
  const { git, write, open } = project();
  git('switch', '-qc', 'work');
  write('other.txt', 'two');
  git('commit', '-qam', 'two');
  git('switch', '-q', 'main');
  write('other.txt', 'three');
  git('commit', '-qam', 'three');
  assert.throws(() => git('merge', 'work'));
  write('talks/plants/talk.md', 'Two');
  await assert.rejects((await open()).save('x'), /middle of a merge/);
  git('merge', '--abort');
  const ignored = project({ commit: false });
  ignored.write('.gitignore', 'talks/');
  await assert.rejects((await ignored.open()).save('x'), /leave this talk out/);
});

test('earlier versions can be looked at and brought back, and none is ever lost', async () => {
  const { root, git, write, open, read } = project();
  const versions = await open();
  write('talks/plants/talk.md', ':: scene Plants\nTwo');
  write('talks/plants/images/two.png', 'two');
  await versions.save('Two');
  write('talks/plants/talk.md', ':: scene Plants\nNot saved yet');
  write('other.txt', 'mine');
  const { versions: before } = await versions.state();
  assert.deepEqual(before.map(({ message }) => message), ['Two', 'Start']);
  const [two, start] = before;
  assert.equal((await versions.look(start.id)).text, ':: scene Plants\nOne');
  assert.equal(String(await versions.fileAt(two.id, 'images/two.png')), 'two');
  assert.equal(await versions.fileAt(start.id, 'images/two.png'), null);
  assert.equal(await versions.fileAt(two.id, '../../other.txt'), null);

  assert.deepEqual(await versions.bringBack(start.id), { kept: true, changed: true, note: undefined });
  assert.equal(read('talks/plants/talk.md'), ':: scene Plants\nOne');
  assert.equal(existsSync(join(root, 'talks/plants/images/two.png')), false);
  assert.equal(read('other.txt'), 'mine');
  const { versions: now } = await versions.state();
  assert.deepEqual(now.map(({ message }) => message), ['Bring back “Start”', 'Before going back to an earlier version', 'Two', 'Start']);
  assert.equal((await versions.look(now[1].id)).text, ':: scene Plants\nNot saved yet');
  assert.equal(git('status', '--porcelain'), 'M other.txt');
  // And forward again.
  await versions.bringBack(two.id);
  assert.equal(read('talks/plants/images/two.png'), 'two');
  await assert.rejects(versions.bringBack('HEAD'), /isn’t there/);
  await assert.rejects(versions.look('main'), /isn’t there/);
});

test('leaves out offline copies, hidden files and what the project keeps for itself', async () => {
  const { write, open, git } = project();
  write('talks/plants/offline-copy/index.html', 'x');
  write('talks/plants/offline-copy-2/talk.md', 'x');
  write('talks/plants/.env', 'secret');
  write('talks/plants/.git-things/a', 'x');
  write('talks/plants/index.html', emptyPage({ js: '', css: '' }));
  write('talks/plants/settings.json', '{}');
  const versions = await open({ leave: ['settings.json'] });
  assert.deepEqual((await versions.state()).files, []);
  assert.equal(await versions.save('x'), null);
  assert.equal(git('ls-files'), 'other.txt\ntalks/plants/talk.md');
});

test('at the top of a project, only the files of the talk count', async () => {
  const { write, open, git } = project({ inside: '' });
  write('images/a.png', 'a');
  write('src/code.ts', 'code');
  write('other.txt', 'two');
  write('talk.md', 'Two');
  const versions = await open();
  await versions.save('Two');
  assert.equal(git('show', '--format=', '--name-only', 'HEAD'), 'images/a.png\ntalk.md');
  git('commit', '-qam', 'Not the talk');
  assert.deepEqual((await versions.state()).versions.map(({ message }) => message), ['Two', 'Start']);
});

test('the first version of a new project', async () => {
  const { open, git } = project({ commit: false });
  const versions = await open();
  assert.deepEqual((await versions.state()).versions, []);
  await versions.save('');
  assert.equal(last(git, '%s'), 'Save the talk “Plants”');
  assert.equal(git('status', '--porcelain'), '?? other.txt');
});

test('two at once are both kept, and a busy git doesn’t lose one', async () => {
  const { root, open, write, git } = project();
  const versions = await open();
  write('talks/plants/talk.md', 'Two');
  const [a, b] = await Promise.all([versions.save('a'), versions.save('b')]);
  assert.ok(a && !b);
  write('talks/plants/talk.md', 'Three');
  writeFileSync(join(root, '.git/index.lock'), '');
  const saved = await versions.save('c');
  assert.match(saved!.note!, /safe/);
  assert.equal(last(git, '%s'), 'c');
});

test('says when git has no name for the person, and when there is no repository', async () => {
  const { root, open, write, git } = project();
  git('config', '--unset', 'user.name');
  git('config', '--unset', 'user.email');
  git('config', 'user.useConfigOnly', 'true');
  write('talks/plants/talk.md', 'Two');
  const versions = await open({ author: undefined });
  const before = { ...process.env };
  Object.assign(process.env, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' });
  try {
    await assert.rejects(versions.save('x'), /doesn’t know your name/);
  } finally {
    for (const name of ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM']) if (before[name] === undefined) delete process.env[name];
  }
  assert.ok(root);
  const alone = join(home, 'alone');
  mkdirSync(alone);
  writeFileSync(join(alone, 'talk.md'), 'Hi');
  assert.equal(await openVersions(findTalk(alone, { cwd: alone })), null);
});
