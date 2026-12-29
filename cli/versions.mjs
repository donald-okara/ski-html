import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, relative, sep } from 'node:path';
import { gitIn, GitProblem, listed, unlisted } from './git.mjs';
import { isTalkPage } from './page.mjs';
import { Oops } from './talk.mjs';

// Versions of a talk, for a talk in a git repository. A version is a commit with
// this talk's files and nothing else. It never switches a branch, never changes
// an earlier commit, and leaves everything else in the project as it is.

/** @typedef {{ name: string, email: string }} Author */
/** @typedef {{ id: string, when: string, message: string }} Version */

const MOST = 100;
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const BUSY = [['MERGE_HEAD', 'a merge'], ['rebase-merge', 'a rebase'], ['rebase-apply', 'a rebase'], ['CHERRY_PICK_HEAD', 'a cherry-pick'], ['REVERT_HEAD', 'a revert']];

/**
 * Null when the talk isn't in a repository, or git isn't there.
 * @param {import('./talk.mjs').Talk} talk @param {{ author?: Author, leave?: string[] }} [options] `author` signs the versions, for a project that doesn't want the usual name and address. `leave` names files in the folder that aren't the talk's.
 */
export const openVersions = async (talk, { author, leave = [] } = {}) => {
  const git = gitIn(talk.folder);
  const top = await git.run(['rev-parse', '--show-toplevel']).catch(() => null);
  if (!top) return null;
  const root = realpathSync(top);
  const here = realpathSync(talk.folder);
  /** The talk's folder as git writes it: "" or "talks/plants/". */
  const prefix = here === root ? '' : `${relative(root, here).split(sep).join('/')}/`;
  const text = basename(talk.file);
  const all = gitIn(root);
  const signed = author ? { GIT_AUTHOR_NAME: author.name, GIT_AUTHOR_EMAIL: author.email, GIT_COMMITTER_NAME: author.name, GIT_COMMITTER_EMAIL: author.email } : {};

  /** Is this path part of the talk? @param {string} path From the talk's folder. */
  const mine = (path) => {
    const [first, ...rest] = path.split('/');
    if (path.endsWith('/') || path.split('/').some((part) => part.startsWith('.')) || leave.includes(path)) return false;
    // An offline copy is made from the talk, and holds a whole page of code.
    if (/^offline-copy(-\d+)?$/.test(first) && rest.length) return false;
    if (path === 'index.html') return !(existsSync(`${here}/index.html`) && isTalkPage(readFileSync(`${here}/index.html`, 'utf8')));
    // A talk at the top of a project shares its folder with everything else.
    return prefix !== '' || path === text || path === 'talk.json' || (rest.length > 0 && (first === 'images' || first === 'artifacts'));
  };
  const own = (/** @type {string} */ list) => unlisted(list).filter((path) => path.startsWith(prefix) && mine(path.slice(prefix.length)));

  /** Why a version can't be saved now, or undefined. */
  const obstacle = async () => {
    if (!(await all.maybe(['symbolic-ref', '-q', 'HEAD']))) return 'This project is not on a branch now, so a version could get lost. Switch to a branch first.';
    for (const [name, what] of BUSY) if (existsSync(await all.run(['rev-parse', '--path-format=absolute', '--git-path', name]))) return `Git is in the middle of ${what}. Finish that first.`;
    if ((await all.maybe(['check-ignore', '-q', '--', `./${prefix}${text}`], { env: { GIT_LITERAL_PATHSPECS: '0' } })) !== null) return 'This project tells git to leave this talk out (.gitignore), so it keeps no versions.';
    return undefined;
  };

  /**
   * The talk as it is in the folder, on top of the last commit.
   * @template T @param {(now: { head: string | null, files: { path: string, how: 'new' | 'changed' | 'gone' }[], env: { GIT_INDEX_FILE: string } }) => Promise<T>} work
   */
  const compare = async (work) => all.withIndex(async (env) => {
    const head = await all.maybe(['rev-parse', '-q', '--verify', 'HEAD^{commit}']);
    await all.run(head ? ['read-tree', head] : ['read-tree', '--empty'], { env });
    const files = own(await all.run(['ls-files', '-z', '--cached', '--others', '--exclude-standard', ...(prefix ? ['--', prefix] : [])], { env }));
    await all.run(['update-index', '--add', '--remove', '--replace', '-z', '--stdin'], { env, input: listed(files) });
    const parts = unlisted(await all.run(['diff-index', '--cached', '--name-status', '--no-renames', '-z', head ?? EMPTY], { env }));
    const changes = parts.flatMap((how, i) => (i % 2 ? [] : [{ path: parts[i + 1], how: /** @type {'new' | 'changed' | 'gone'} */ (how === 'A' ? 'new' : how === 'D' ? 'gone' : 'changed') }]));
    return work({ head, files: changes, env });
  });

  /** @returns {Promise<Version[]>} Newest first. Only commits that still had the talk. */
  const list = async () => {
    if (!(await all.maybe(['rev-parse', '-q', '--verify', 'HEAD']))) return [];
    // At the top of a project every commit is in the folder, so there the talk's own files count.
    const where = prefix ? [prefix] : [text, 'talk.json', 'images', 'artifacts'];
    const lines = (await all.run(['log', '-n', String(MOST), '--format=%H%x1f%cI%x1f%s', '--', ...where])).split('\n').filter(Boolean);
    const found = lines.map((line) => line.split('\x1f')).map(([id, when, message]) => ({ id, when, message }));
    if (!found.length) return [];
    const there = (await all.run(['cat-file', '--batch-check=%(objecttype)'], { input: found.map(({ id }) => `${id}:${prefix}${text}\n`).join('') })).split('\n');
    return found.filter((_, i) => there[i] === 'blob');
  };
  /** Only ids from the list, so nothing else in the repository can be asked for. @param {string} id */
  const known = async (id) => {
    const version = (await list()).find((one) => one.id === id);
    if (!version) throw new Oops('That version isn’t there any more');
    return version;
  };

  const state = async () => {
    const [branch, stop, versions, files] = await Promise.all([all.maybe(['symbolic-ref', '-q', '--short', 'HEAD']), obstacle(), list(), compare(async (now) => now.files)]);
    return { branch, stop, versions, files: files.map(({ path, how }) => ({ path: path.slice(prefix.length), how })) };
  };

  /** Saves the talk as it is in its folder. Null when nothing changed. @param {string} message @returns {Promise<{ id: string, files: number, note?: string } | null>} */
  const save = async (message) => {
    const why = await obstacle();
    if (why) throw new Oops(why);
    const branch = await all.run(['symbolic-ref', '-q', 'HEAD']);
    const words = message.replace(/\s+/g, ' ').trim().slice(0, 200) || `Save the talk “${talk.read().title}”`;
    for (let tries = 1; ; tries++) {
      const made = await compare(async ({ head, files, env }) => {
        if (!files.length) return null;
        const tree = await all.run(['write-tree'], { env });
        const id = await all.run(['commit-tree', tree, ...(head ? ['-p', head] : []), '-F', '-'], { env: signed, input: `${words}\n` }).catch((error) => {
          if (/tell me who you are|ident|user\.email/i.test(error.message)) throw new Oops('Git doesn’t know your name yet. Set it once with: git config --global user.name "Your Name" and git config --global user.email "you@example.com"');
          throw error;
        });
        return { id, head, files };
      });
      if (!made) return null;
      try {
        // Moves the branch only if it is still where this version began.
        await all.run(['update-ref', '--create-reflog', '-m', `ski: ${words}`, branch, made.id, made.head ?? '0'.repeat(made.id.length)], { env: signed });
      } catch (error) {
        if (tries < 3 && error instanceof GitProblem && !error.late) continue;
        throw error;
      }
      // The project's own index still has the talk as it was. Only these paths catch up.
      const caught = await all.maybe(['reset', '-q', '--pathspec-from-file=-', '--pathspec-file-nul', made.id], { input: listed(made.files.map(({ path }) => path)) });
      return { id: made.id, files: made.files.length, ...(caught === null && { note: 'Git is busy with something else, so it may show this talk as changed. The version is safe.' }) };
    }
  };

  /** Puts an earlier version in the folder, as a new version. What was there is saved first. @param {string} id */
  const bringBack = async (id) => {
    const why = await obstacle();
    if (why) throw new Oops(why);
    const version = await known(id);
    const kept = await save('Before going back to an earlier version');
    const then = own(await all.run(['ls-tree', '-r', '-z', '--name-only', id]));
    const now = own(await all.run(['ls-tree', '-r', '-z', '--name-only', 'HEAD']));
    await all.run(['restore', `--source=${id}`, '--worktree', '--no-overlay', '--pathspec-from-file=-', '--pathspec-file-nul'], { input: listed([...new Set([...then, ...now])]) });
    const saved = await save(`Bring back “${version.message.slice(0, 120)}”`);
    return { kept: kept !== null, changed: saved !== null, note: saved?.note };
  };

  /** One file as it was. @param {string} id @param {string} path From the talk's folder. @returns {Promise<Buffer | null>} */
  const fileAt = async (id, path) => {
    await known(id);
    if (!mine(path)) return null;
    return all.bytes(['cat-file', 'blob', `${id}:${prefix}${path}`]).catch(() => null);
  };
  /** The talk as it was, to look at. @param {string} id */
  const look = async (id) => ({ ...(await known(id)), text: (await fileAt(id, text))?.toString('utf8') ?? '' });

  // One change at a time: two at once would read the same last commit.
  let line = Promise.resolve();
  /** @template {unknown[]} A @template R @param {(...args: A) => Promise<R>} work @returns {(...args: A) => Promise<R>} */
  const inTurn = (work) => (...args) => {
    const mineNow = line.then(() => work(...args));
    line = mineNow.then(() => undefined, () => undefined);
    return mineNow;
  };
  return { root, prefix, state: inTurn(state), save: inTurn(save), bringBack: inTurn(bringBack), look, fileAt };
};
/** @typedef {NonNullable<Awaited<ReturnType<typeof openVersions>>>} Versions */
