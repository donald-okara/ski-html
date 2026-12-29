import { spawn } from 'node:child_process';

// Runs Ski's own code, with a theme and characters in it, outside a browser.
// A theme can come from anyone, so it runs in a Node that can't open files or start
// programs. In a page it couldn't either.

const [major, minor] = process.versions.node.split('.').map(Number);
const LOCKED = major > 23 || (major === 23 && minor >= 5) || (major === 22 && minor >= 13) ? '--permission' : '--experimental-permission';

/** Runs a module that calls `answer(value)` once. @param {string} code @param {unknown} [given] What `given` is in it. @returns {Promise<any>} */
export const runLocked = (code, given) => new Promise((done, failed) => {
  const child = spawn(process.execPath, [LOCKED, '--no-warnings', '--input-type=module', '-'], { stdio: ['pipe', 'pipe', 'pipe'], env: {}, windowsHide: true });
  /** @type {Buffer[]} */
  const said = [];
  let wrong = '';
  const slow = setTimeout(() => child.kill(), 30_000);
  child.stdout.on('data', (part) => said.push(part));
  child.stderr.on('data', (part) => (wrong += part));
  child.once('error', failed);
  child.once('close', () => {
    clearTimeout(slow);
    const text = Buffer.concat(said).toString('utf8');
    const mark = text.lastIndexOf('\u0000');
    if (mark >= 0) return done(JSON.parse(text.slice(mark + 1)));
    failed(new Error(wrong.match(/^\w*Error.*$/m)?.[0] ?? (wrong.trim() || 'It stopped without an answer.')));
  });
  child.stdin.on('error', () => undefined);
  child.stdin.end(`globalThis.require = process.getBuiltinModule('module').createRequire('file:///');\nglobalThis.given = ${JSON.stringify(given ?? null)};\nglobalThis.answer = (value) => process.stdout.write('\\u0000' + JSON.stringify(value));\n${code}`);
});
