// Makes dist/, which is what people install: JavaScript, types, styles and fonts.
// It keeps the shape of the source, so a file finds its neighbours in both places.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const all = ['src', 'cli', 'themes'].flatMap((folder) =>
  readdirSync(join(root, folder), { recursive: true, withFileTypes: true }).filter((file) => file.isFile()).map((file) => join(file.parentPath, file.name).slice(root.length).replaceAll('\\', '/')));
const files = all.filter((file) => !file.includes('.test.'));

rmSync(dist, { recursive: true, force: true });

// Everything somebody can import, the pages the command makes, and the languages a page takes one by one. What they share goes in
// chunks, so a theme and the slides it draws always meet in the same copy of Ski.
const entries = files.filter((file) => /^(src\/index|src\/format\/index|src\/\w+\/start(View)?|src\/format\/code\/(engine|load|grammars\/\w+)|themes\/\w+\/(index|cues)|themes\/\w+\/\w+\/index)\.tsx?$/.test(file));
await build({
  entryPoints: entries.map((file) => join(root, file)),
  outdir: dist, outbase: root, chunkNames: 'chunks/[hash]',
  bundle: true, splitting: true, packages: 'external', format: 'esm', target: 'es2022', jsx: 'automatic', logLevel: 'warning',
});

// The command is plain JavaScript already. Styles, fonts and texts go as they are.
for (const file of files.filter((name) => !/\.tsx?$/.test(name))) cpSync(join(root, file), join(dist, file));
for (const extra of ['MANUAL.md', 'THEMES.md', 'starter', 'starter-theme', 'skills']) if (existsSync(join(root, extra))) cpSync(join(root, extra), join(dist, extra), { recursive: true });

const tsc = join(dirname(fileURLToPath(import.meta.resolve('typescript/package.json'))), 'bin/tsc');
execFileSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.build.json')], { stdio: 'inherit' });

// Node's own rules for types need the whole file name: './theme' becomes './theme.js'.
for (const name of readdirSync(dist, { recursive: true }).map(String)) {
  const file = join(dist, name);
  if (/\.d\.m?ts$/.test(name)) {
    writeFileSync(file, readFileSync(file, 'utf8').replace(/((?:from|import)\s*\(?\s*['"])(\.[^'"]+)(['"])/g, (whole, start, path, end) => {
      if (/^\.(m?js|css)$/.test(extname(path))) return whole;
      const ending = existsSync(resolve(dirname(file), `${path}.d.ts`)) ? '.js' : '/index.js';
      return `${start}${path}${ending}${end}`;
    }));
  }
}
console.log(`dist/ is ready: ${entries.length} parts, ${readdirSync(dist, { recursive: true }).length} files.`);
