import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Ski is a package, so it can't lean on anything outside this folder.

const root = fileURLToPath(new URL('..', import.meta.url));
const source = readdirSync(resolve(root, 'src'), { recursive: true })
  .map((name) => resolve(root, 'src', String(name)))
  // The samples are code to look at, not code that runs.
  .filter((file) => /\.(ts|tsx|css)$/.test(file) && !/code[\\/]samples\.ts$/.test(file));
const { dependencies, peerDependencies } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const declared = Object.keys({ ...dependencies, ...peerDependencies });

/** Everything a file imports, loads or links to. */
const importsOf = (text: string) =>
  [
    /\bfrom\s*['"]([^'"]+)['"]/g,
    /(?<!@)\bimport\s*\(?\s*['"]([^'"]+)['"]/g,
    /new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url/g,
    /@import\s+(?:url\()?['"]?([^'")\s;]+)/g,
    /(?<!@import\s+)\burl\(\s*['"]?([^'")#]+)/g,
  ].flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[1]));

test('the check sees every kind of import', () => {
  const text = `import a from 'one'; import 'two'; import('three'); export * from "four"; new URL('five', import.meta.url); @import "six"; x { src: url(seven) }`;
  assert.deepEqual(importsOf(text).sort(), ['five', 'four', 'one', 'seven', 'six', 'three', 'two']);
});

test('Ski uses only its own files and the packages it declares', () => {
  assert.ok(source.length > 20);
  for (const file of source) {
    if (file === fileURLToPath(import.meta.url)) continue;
    for (const name of importsOf(readFileSync(file, 'utf8'))) {
      const where = `${relative(root, file)} uses "${name}"`;
      if (name.startsWith('.')) assert.ok(!relative(root, resolve(dirname(file), name)).startsWith('..'), `${where}, which is outside this folder`);
      else if (name.startsWith('node:')) assert.match(file, /\.test\.tsx?$/, `${where}, which a browser doesn't have`);
      else assert.ok(declared.some((dependency) => name === dependency || name.startsWith(`${dependency}/`)), `${where}, which package.json doesn't list`);
    }
  }
});

test('nothing loads from another site', () => {
  for (const file of source.filter((name) => !name.includes('.test.'))) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /https?:\/\//, relative(root, file));
  }
});
