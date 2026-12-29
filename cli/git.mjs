import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Runs git the way a tool has to: with nothing to type into, no window to sign
// in, and an index of its own, so what someone prepared for a commit stays as it is.

/** What git said when it didn't work. */
export class GitProblem extends Error {
  /** @param {string} message @param {number | null} code @param {boolean} [late] It took too long, so nobody knows how it ended. */
  constructor(message, code, late = false) {
    super(message);
    this.code = code;
    this.late = late;
  }
}

/** Settings of the git command that may have started us. They would point it at another place. */
const INHERITED = /^GIT_(DIR|WORK_TREE|INDEX_FILE|PREFIX|OBJECT_DIRECTORY|COMMON_DIR|NAMESPACE|ALTERNATE_OBJECT_DIRECTORIES|CEILING_DIRECTORIES)$/;
const QUIET = {
  LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0', GIT_LITERAL_PATHSPECS: '1',
  // Never ask for a password or start a sign-in. What is already saved still works.
  GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: 'true', SSH_ASKPASS: 'true', SSH_ASKPASS_REQUIRE: 'never', GCM_INTERACTIVE: 'never',
};

/** @typedef {{ input?: string | Buffer, env?: Record<string, string>, wait?: number }} RunOptions */

/** Git in one folder. @param {string} folder */
export const gitIn = (folder) => {
  /** @param {string[]} args @param {RunOptions} [options] @returns {Promise<Buffer>} */
  const bytes = (args, { input = '', env = {}, wait = 60_000 } = {}) => new Promise((done, failed) => {
    const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !INHERITED.test(name)));
    const child = spawn('git', ['-c', 'credential.interactive=never', ...args], {
      cwd: folder, stdio: 'pipe',
      env: { ...clean, ...QUIET, GIT_SSH_COMMAND: `${clean.GIT_SSH_COMMAND ?? 'ssh'} -o BatchMode=yes`, ...env },
    });
    /** @type {Buffer[]} */
    const out = [];
    let said = '';
    let late = false;
    const clock = setTimeout(() => {
      late = true;
      child.kill();
    }, wait);
    child.stdout.on('data', (part) => out.push(part));
    child.stderr.on('data', (part) => (said += part));
    // Git may stop reading before the end. How it ended says enough.
    child.stdin.on('error', () => undefined);
    child.on('error', (error) => {
      clearTimeout(clock);
      failed(new GitProblem(/** @type {any} */ (error).code === 'ENOENT' ? 'Git isn’t installed on this computer' : error.message, null));
    });
    child.on('close', (code) => {
      clearTimeout(clock);
      if (code === 0) done(Buffer.concat(out));
      else failed(new GitProblem(late ? 'Git took too long' : said.trim() || Buffer.concat(out).toString().trim() || `git ${args[0]} stopped`, code, late));
    });
    child.stdin.end(input);
  });
  /** @param {string[]} args @param {RunOptions} [options] */
  const run = async (args, options) => (await bytes(args, options)).toString('utf8').replace(/\n$/, '');
  /** The same, with null when git says no. @param {string[]} args @param {RunOptions} [options] */
  const maybe = (args, options) => run(args, options).catch((error) => {
    if (error instanceof GitProblem && error.code !== null && !error.late) return null;
    throw error;
  });
  /** An index that is thrown away afterwards. @template T @param {(env: { GIT_INDEX_FILE: string }) => Promise<T>} work */
  const withIndex = async (work) => {
    const file = join(tmpdir(), `ski-index-${randomBytes(8).toString('hex')}`);
    try {
      return await work({ GIT_INDEX_FILE: file });
    } finally {
      for (const one of [file, `${file}.lock`]) rmSync(one, { force: true });
    }
  };
  return { bytes, run, maybe, withIndex };
};
/** @typedef {ReturnType<typeof gitIn>} Git */

/** Paths for a command that reads them with -z. @param {string[]} paths */
export const listed = (paths) => paths.map((path) => `${path}\0`).join('');
/** @param {string} text */
export const unlisted = (text) => text.split('\0').filter(Boolean);
