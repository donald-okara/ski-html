import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Looks at what Ski needs on this computer. It never installs or changes anything.

const PACKAGE = 'ski-html';

/** The version of this Ski, or an empty text when it runs from a copy without one. */
export const versionOfSki = () => {
  for (const path of ['../package.json', '../../package.json']) {
    const file = fileURLToPath(new URL(path, import.meta.url));
    if (!existsSync(file)) continue;
    const { name, version } = JSON.parse(readFileSync(file, 'utf8'));
    if (name === PACKAGE) return version === '0.0.0' ? '' : String(version);
  }
  return '';
};

/** @param {string} a @param {string} b */
const isNewer = (a, b) => {
  const [x, y] = [a, b].map((one) => one.split(/[-+]/)[0].split('.').map(Number));
  const at = x.findIndex((part, i) => part !== y[i]);
  return at >= 0 && x[at] > y[at];
};

/** The newest version on npm, or undefined when it can't be asked. @param {string} registry @returns {Promise<string | undefined>} */
const newestOnNpm = async (registry) => {
  try {
    const reply = await fetch(`${registry.replace(/\/$/, '')}/${PACKAGE}/latest`, { signal: AbortSignal.timeout(4000) });
    const { version } = reply.ok ? /** @type {{ version?: unknown }} */ (await reply.json()) : {};
    return typeof version === 'string' && /^\d+\.\d+\.\d+/.test(version) ? version : undefined;
  } catch {
    return undefined;
  }
};

/** Where ffmpeg is. The usual places too, as the Gradle plugin does it. @param {NodeJS.ProcessEnv} env @param {string} platform */
const findFfmpeg = (env, platform) => {
  if (env.FFMPEG) return env.FFMPEG;
  const usual = platform === 'win32' ? [] : ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'];
  return [...(env.PATH ?? env.Path ?? '').split(delimiter), ...usual].filter(Boolean).map((folder) => join(folder, platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg')).find((file) => existsSync(file));
};

/** @param {string} platform */
const howToGetFfmpeg = (platform) => {
  if (platform === 'darwin') return 'brew install ffmpeg';
  if (platform === 'win32') return 'winget install ffmpeg';
  return [['/usr/bin/dnf', 'sudo dnf install ffmpeg'], ['/usr/bin/pacman', 'sudo pacman -S ffmpeg']].find(([file]) => existsSync(file))?.[1] ?? 'sudo apt install ffmpeg';
};

const OLDEST_NODE = 22;

/** @typedef {{ state: 'good' | 'look' | 'bad', name: string, says: string, run?: string }} Finding `bad` when Ski can't work without it. */

/** @param {{ version?: string, node?: string, env?: NodeJS.ProcessEnv, platform?: string }} [given] @returns {Promise<Finding[]>} */
export const doctor = async ({ version = versionOfSki(), node = process.versions.node, env = process.env, platform = process.platform } = {}) => {
  /** @type {Finding} */
  let ski = { state: 'good', name: 'Ski', says: 'running from its source, so there is no version to compare' };
  if (version) {
    const newest = await newestOnNpm(env.npm_config_registry || 'https://registry.npmjs.org');
    ski = !newest ? { state: 'good', name: `Ski ${version}`, says: "npm didn't answer, so there may be a newer one" }
      : isNewer(newest, version) ? { state: 'look', name: `Ski ${version}`, says: `there is a newer one, ${newest}`, run: `npm install -g ${PACKAGE}` }
        : { state: 'good', name: `Ski ${version}`, says: 'the newest' };
  }
  const old = Number(node.split('.')[0]) < OLDEST_NODE;
  const ffmpeg = findFfmpeg(env, platform);
  const works = ffmpeg && spawnSync(ffmpeg, ['-version'], { stdio: 'ignore', windowsHide: true }).status === 0;
  return [
    ski,
    { state: old ? 'bad' : 'good', name: `Node ${node}`, says: old ? `Ski needs ${OLDEST_NODE} or newer, from https://nodejs.org` : '' },
    works ? { state: 'good', name: 'ffmpeg', says: 'makes the videos of Compose demos' }
      : ffmpeg ? { state: 'look', name: 'ffmpeg', says: `is at ${ffmpeg}, but doesn't start. Without it, Compose demos have no video` }
        : { state: 'look', name: 'ffmpeg', says: 'is missing. Without it, Compose demos have no video, only a still', run: howToGetFfmpeg(platform) },
  ];
};

/** @param {Finding[]} findings @param {import('./terminal.mjs').Paint} paint */
export const doctorText = (findings, paint) => {
  const width = Math.max(...findings.map(({ name }) => name.length)) + 3;
  const marks = paint.on ? { good: paint.good('✓'), look: paint.head('!'), bad: paint.head('✗') } : { good: 'ok     ', look: 'look   ', bad: 'problem' };
  const indent = ' '.repeat((paint.on ? 1 : 7) + 1 + width);
  return findings.flatMap(({ state, name, says, run }) => [`${marks[state]} ${says ? `${name}${' '.repeat(width - name.length)}${paint.soft(says)}` : name}`, ...(run ? [`${indent}${paint.name(run)}`] : [])]).join('\n');
};
