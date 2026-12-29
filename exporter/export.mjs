// Exports every Compose piece: node export.mjs <folder>
//
//   <folder>/<name>/  still.png, clip.mp4 and artifact.json
//   <folder>/_app/    the live web build (large, so keep it out of git)
//
// Needs JDK 21. The clip also needs ffmpeg, on PATH or named in FFMPEG.
// Without it, existing stills and clips stay as they are.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const project = fileURLToPath(new URL('.', import.meta.url));
const drawn = join(project, 'build/artifacts');
if (!process.argv[2]) throw new Error('Say where the files should go: node export.mjs <folder>');
const site = resolve(process.argv[2]);
const app = join(site, '_app');

const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const canEncode = spawnSync(ffmpeg, ['-version']).status === 0;

const gradle = (...tasks) =>
  execFileSync(join(project, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'), [...tasks, '--console=plain'], { cwd: project, stdio: 'inherit' });
gradle('wasmJsBrowserDistribution', ...(canEncode ? ['renderArtifacts', `-Pout=${drawn}`] : []));

rmSync(app, { recursive: true, force: true });
cpSync(join(project, 'build/dist/wasmJs/productionExecutable'), app, {
  recursive: true,
  filter: (file) => !file.endsWith('.map'),
});
cpSync(join(project, 'FONTS-OFL.txt'), join(app, 'FONTS-OFL.txt'));

const filesIn = (folder) => readdirSync(folder, { recursive: true }).map((name) => join(folder, name)).filter((file) => statSync(file).isFile());
const mb = (bytes) => Math.round(bytes / 100_000) / 10;
let raw = 0;
let first = 0;
for (const file of filesIn(app)) {
  raw += statSync(file).size;
  // Emoji are only fetched when a piece shows one.
  if (!file.startsWith(join(app, 'fonts'))) first += gzipSync(readFileSync(file)).length;
}
// The slide looks for this file to know the live build is here, and shows the size to readers.
writeFileSync(join(app, 'build.json'), `${JSON.stringify({ megabytes: mb(first) })}\n`);

if (canEncode) {
  for (const name of readdirSync(join(drawn, 'frames'))) {
    const out = join(site, name);
    mkdirSync(out, { recursive: true });
    for (const file of ['still.png', 'artifact.json']) cpSync(join(drawn, name, file), join(out, file));
    execFileSync(ffmpeg, [
      '-loglevel', 'error', '-y', '-framerate', '30', '-i', join(drawn, 'frames', name, '%04d.png'),
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(out, 'clip.mp4'),
    ], { stdio: 'inherit' });
  }
} else {
  console.log('\nffmpeg was not found, so the stills and clips were left as they are.');
}

console.log(`\nLive build: ${mb(raw)} MB on disk, about ${mb(first)} MB to download the first time.`);
