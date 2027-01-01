// Reads Ski's own docs, one section at a time, so the site never holds a second copy of them.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const read = (path: string) => (existsSync(ROOT + path) ? readFileSync(ROOT + path, 'utf8') : (warn(`${path} is gone.`), ''));

/** The docs are replaced by newer ones before this runs again, so what doesn't fit is said, and never stops the build. */
export const warnings = new Set<string>();
export const warn = (says: string) => { warnings.add(says); };

const PACKAGE = JSON.parse(read('package.json')) as { version: string; repository: { url: string } | string; funding?: string };
export const REPO = (typeof PACKAGE.repository === 'string' ? PACKAGE.repository : PACKAGE.repository.url).replace(/^git\+|\.git$/g, '');
export const COFFEE = PACKAGE.funding;

/** One number for Ski and for the Gradle plugin. A release tag is checked against it, so nothing here types it by hand. */
export const VERSION = PACKAGE.version;

export const slugOf = (title: string) => title.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');

export interface Section { file: string; level: number; title: string; /** With its `code` marks. */ written: string; slug: string; parent?: string; raw: string; own: string }

const known = new Map<string, Section[]>();
/** Every heading of a file, with what is under it. `own` stops at the next heading of any level. */
export const sectionsOf = (file: string): Section[] => {
  if (known.has(file)) return known.get(file)!;
  const lines = read(file).replace(/^<!--[\s\S]*?-->\n/, (note) => note.replace(/[^\n]/g, '')).split('\n');
  const heads: { at: number; level: number; title: string; written: string }[] = [];
  let fence = '';
  lines.forEach((line, at) => {
    const mark = line.match(/^(`{3,})/)?.[1];
    if (mark && (!fence || mark.length >= fence.length)) fence = fence ? '' : mark;
    const head = !fence && line.match(/^(#{1,3}) (.+)$/);
    if (head) heads.push({ at, level: head[1].length, title: head[2].replace(/[*`]/g, ''), written: head[2] });
  });
  const found = heads.map(({ at, level, title, written }, i) => {
    const next = heads.slice(i + 1).find((one) => one.level <= level)?.at ?? lines.length;
    const parent = level === 3 ? heads.slice(0, i).reverse().find((one) => one.level < 3)?.title : undefined;
    return { file, level, title, written, slug: slugOf(title), parent, raw: lines.slice(at + 1, next).join('\n').trim(), own: lines.slice(at + 1, heads[i + 1]?.at ?? lines.length).join('\n').trim() };
  });
  known.set(file, found);
  return found;
};

export const section = (file: string, title: string): Section => {
  const found = sectionsOf(file).find((one) => one.title === title);
  if (!found) warn(`${file} has no section "${title}" any more, so the site leaves it out. See site/make/map.ts.`);
  return found ?? { file, title, written: title, level: 2, slug: slugOf(title), raw: '', own: '' };
};
export const has = (file: string, title: string) => sectionsOf(file).some((one) => one.title === title);

/** What the hand-written pages were written from. When one of these sections changes, somebody has to read the page again. */
export const fingerprint = (file: string, title: string) => createHash('sha256').update(section(file, title).raw.replace(/\d+\.\d+\.\d+/g, '')).digest('hex').slice(0, 12);

/** The code blocks of a section, in order, with the version of this release in them. */
export const codeIn = (file: string, title: string) => {
  const found = [...section(file, title).raw.matchAll(/^(`{3,})(\w*)[^\n]*\n([\s\S]*?)^\1$/gm)].map(([, , language, code]) => ({ language, code: withVersion(code.trimEnd()) }));
  /** One that isn't there is empty, so a page still has its words. */
  return (nth: number) => found[nth] ?? (warn(`${file}, "${title}" has no code block number ${nth + 1}.`), { language: '', code: '' });
};
export const withVersion = (text: string) => text.replace(/"v\d+\.\d+\.\d+"/g, `"v${VERSION}"`);

/** The first paragraph that is words, for an outline. */
export const firstWords = (raw: string) => raw.split(/\n{2,}/).find((part) => /^[A-Z*_`]/.test(part.trim()) && !part.startsWith('```')) ?? '';
