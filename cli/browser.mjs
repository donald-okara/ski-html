import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Oops } from './talk.mjs';

// Opens a browser that is already on this computer, without a window, with a
// profile of its own that is deleted afterwards. It never sees yours.

const NAMES = ['Google Chrome', 'Microsoft Edge', 'Brave Browser', 'Chromium'];

/** Where a browser that can do this may be. @returns {string | undefined} */
export const findBrowser = (env = process.env, platform = process.platform) => {
  if (env.SKI_BROWSER) {
    if (!existsSync(env.SKI_BROWSER)) throw new Oops(`SKI_BROWSER says ${env.SKI_BROWSER}, and there is nothing there`);
    return env.SKI_BROWSER;
  }
  if (platform === 'darwin') return ['/Applications', join(homedir(), 'Applications')].flatMap((folder) => NAMES.map((name) => join(folder, `${name}.app/Contents/MacOS/${name}`))).find(existsSync);
  if (platform === 'win32') {
    const folders = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter((one) => one !== undefined);
    return folders.flatMap((folder) => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe', 'BraveSoftware/Brave-Browser/Application/brave.exe', 'Chromium/Application/chrome.exe'].map((path) => join(folder, path))).find(existsSync);
  }
  return (env.PATH ?? '').split(':').flatMap((folder) => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].map((name) => join(folder, name))).find(existsSync);
};

/**
 * Opens a page, gives it to `work`, and leaves nothing behind.
 * @template T @param {string} address
 * @param {(page: { run: (code: string) => Promise<any>, picture: (width: number, height: number) => Promise<Buffer>, go: (address: string) => Promise<void> }) => Promise<T>} work @returns {Promise<T>}
 */
export const withPage = async (address, work) => {
  const browser = findBrowser();
  if (!browser) throw new Oops('This needs Chrome, Edge, Brave or Chromium on this computer. If yours is somewhere unusual, put its path in SKI_BROWSER');
  const profile = mkdtempSync(join(tmpdir(), 'ski-browser-'));
  const child = spawn(browser, [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync',
    '--disable-background-networking', '--disable-component-update', '--disable-default-apps', '--password-store=basic', '--use-mock-keychain', '--mute-audio', '--hide-scrollbars', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  const [to, from] = [/** @type {import('node:stream').Writable} */ (child.stdio[3]), /** @type {import('node:stream').Readable} */ (child.stdio[4])];
  const closed = new Promise((done) => child.once('close', done));
  const tidy = () => {
    if (process.platform === 'win32' && child.pid) spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
    else child.kill('SIGKILL');
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  };
  const stopped = () => {
    tidy();
    process.exit(130);
  };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, stopped);

  /** @type {Map<number, { done: (value: any) => void, failed: (error: Error) => void }>} */
  const waiting = new Map();
  /** @type {Map<string, () => void>} */
  const events = new Map();
  const over = (/** @type {Error} */ error) => {
    for (const { failed } of waiting.values()) failed(error);
    waiting.clear();
  };
  child.once('error', over);
  child.once('exit', () => over(new Error('The browser stopped.')));
  to.on('error', () => undefined);
  let half = Buffer.alloc(0);
  from.on('data', (part) => {
    half = Buffer.concat([half, part]);
    for (let end = half.indexOf(0); end >= 0; end = half.indexOf(0)) {
      const { id, method, result, error } = JSON.parse(half.subarray(0, end).toString('utf8'));
      half = half.subarray(end + 1);
      if (method) events.get(method)?.();
      const one = waiting.get(id);
      waiting.delete(id);
      if (error) one?.failed(new Error(error.message));
      else one?.done(result);
    }
  });
  let last = 0;
  /** @type {string | undefined} */
  let session;
  /** @param {string} method @param {object} [params] @returns {Promise<any>} */
  const send = (method, params = {}) => new Promise((done, failed) => {
    const id = ++last;
    const slow = setTimeout(() => { waiting.delete(id); failed(new Error('The browser did not answer.')); }, 30_000);
    waiting.set(id, { done: (value) => { clearTimeout(slow); done(value); }, failed: (error) => { clearTimeout(slow); failed(error); } });
    to.write(`${JSON.stringify({ id, method, params, ...(session && { sessionId: session }) })}\0`);
  });

  try {
    const { targetInfos } = await send('Target.getTargets');
    const tab = targetInfos.find((/** @type {{ type: string }} */ one) => one.type === 'page')?.targetId ?? (await send('Target.createTarget', { url: 'about:blank' })).targetId;
    session = (await send('Target.attachToTarget', { targetId: tab, flatten: true })).sessionId;
    await send('Page.enable');
    // Drawings then show how they end, not a moment of a move.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const size = (/** @type {number} */ width, /** @type {number} */ height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await size(1920, 1080);
    const go = async (/** @type {string} */ to) => {
      const loaded = new Promise((/** @type {(value?: unknown) => void} */ done) => events.set('Page.loadEventFired', () => done()));
      const { errorText } = await send('Page.navigate', { url: to });
      if (errorText) throw new Error(`The page didn't open: ${errorText}`);
      await loaded;
    };
    await go(address);
    return await work({
      go,
      run: async (code) => {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description?.split('\n')[0] ?? exceptionDetails.text);
        return result.value;
      },
      picture: async (width, height) => {
        await size(width, height);
        return Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
      },
    });
  } finally {
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.removeListener(signal, stopped);
    child.kill();
    await Promise.race([closed, new Promise((done) => setTimeout(done, 3000).unref())]);
    tidy();
  }
};
