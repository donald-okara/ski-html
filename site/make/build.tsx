// Makes site/public from Ski itself: its docs, its theme, its drawings and its components.
//   npx tsx site/make/build.tsx
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';
import { ELSEWHERE, GUIDES, STAYS } from './map';
import { REPO, ROOT, section, sectionsOf, VERSION, warn, warnings } from './docs';
import { leansOn } from './guide';
import { addressOf, esc, icon, layout, sunguch, type Page } from './parts';
import { ADDRESS } from './settings';
import { compose } from './pages/compose';
import { guides } from './pages/guides';
import { home } from './pages/home';
import { privacy, terms } from './pages/legal';
import { start } from './pages/start';

const SITE = join(ROOT, 'site');
const PUBLIC = join(SITE, 'public');
/** Everything is made here first, and goes to public only when all of it is good. */
const OUT = join(SITE, '.making');
const DOCS = ['README.md', 'MANUAL.md', 'REFERENCE.md', 'THEMES.md', 'compose-plugin/README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'exporter/README.md', 'starter-theme/README.md'];
const SKILLS = readdirSync(join(ROOT, 'skills')).filter((name) => existsSync(join(ROOT, 'skills', name, 'SKILL.md'))).sort();

// ------------------------------------------------- Where every section goes
interface Row { file: string; title: string; level: number; goes: string; why?: string }
const rows: Row[] = [];
const lost: string[] = [];
for (const file of DOCS) for (const one of sectionsOf(file)) {
  const at = (title: string) => {
    const guide = GUIDES.flatMap((page) => page.from.filter((from) => from.file === file && from.title === title).map((from) => ({ page, from })))[0];
    if (guide) return { goes: guide.page.title, why: guide.from.hold };
    const other = ELSEWHERE.find((from) => from.file === file && from.title === title);
    if (other) return { goes: other.goes };
    const stays = STAYS.find((from) => from.file === file && from.title === title);
    return stays && { goes: 'Stays in the repo', why: stays.why };
  };
  const found = at(one.title) ?? (one.parent && at(one.parent));
  if (!found) lost.push(`${file}: "${one.title}"`);
  else rows.push({ file, title: one.title, level: one.level, ...found });
}
if (lost.length) warn(`These sections are in the docs, and site/make/map.ts doesn't say where they go: ${lost.join(', ')}. The site leaves them out until it does.`);
for (const { file, title } of [...GUIDES.flatMap(({ from }) => from), ...ELSEWHERE, ...STAYS]) section(file, title);

// ---------------------------------------------------------------- The pages
const index: Page = {
  file: 'guides.html', title: 'Guides · Ski', says: 'Every guide to Ski, one job at a time.', kind: 'text',
  body: `<article class="prose wide"><h1>Guides</h1><p class="lead">One page for each job. Start at the top if Ski is new to you.</p><ol class="guides">${GUIDES.map(({ id, title, says }) => `<li><a href="${id}.html"><b>${esc(title)}</b><span>${esc(says)}</span></a></li>`).join('')}</ol><p>Looking for more? Every detail is in <a href="${REPO}">the repository</a>.</p></article>`,
};

/** What Cloudflare Pages shows when an address leads nowhere. It can stand at any address, so its links start at the top. */
const lostPage: Page = {
  file: '404.html', title: 'This page isn’t here · Ski', says: 'This page isn’t here.', kind: 'text', hidden: true,
  body: `<article class="prose lost">${sunguch('surprised')}<div><h1>This page isn’t here</h1><p class="lead">The address may have a typo in it, or the page has moved.</p><p class="do"><a class="button big" href="index.html">Go to the first page</a></p><p>Or find what you need in <a href="guides.html">the guides</a>.</p></div></article>`,
};
const fromTheTop = (html: string) => html.replace(/(href|src)="(?!https?:|#|data:)([^"]+)"/g, '$1="/$2"').replaceAll('"/index.html"', '"/"');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'assets'), { recursive: true });
const pages = [home(), start(), index, compose(), privacy(), terms(), ...guides(SKILLS), lostPage];
const html = new Map(pages.map((page) => [page.file, layout(page)]));

// ------------------------------------------------- Styles, scripts and files
// The colours and the fonts come from the theme's own files, so a change there is a change here.
await build({
  entryPoints: { site: join(SITE, 'make/site.css') }, outdir: join(OUT, 'assets'), bundle: true, minify: true, logLevel: 'warning', target: 'es2022',
  loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]-[hash]',
});
await build({
  entryPoints: { first: join(SITE, 'make/browser/first.ts'), site: join(SITE, 'make/browser/site.ts'), ski: join(SITE, 'make/browser/ski.tsx') }, outdir: join(OUT, 'assets'),
  bundle: true, minify: true, format: 'iife', target: 'es2022', jsx: 'automatic', logLevel: 'warning', define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'linked',
});
for (const name of readdirSync(join(ROOT, 'themes/alpenglow/fonts')).filter((one) => one.endsWith('.txt'))) cpSync(join(ROOT, 'themes/alpenglow/fonts', name), join(OUT, 'assets/fonts', name));
mkdirSync(join(OUT, 'assets/pictures'));
// A picture of the site's own comes before one of the docs with the same name.
const used = [...html.values()].join('').matchAll(/assets\/pictures\/([\w-]+\.png)/g);
for (const name of new Set([...used].map(([, one]) => one))) {
  const at = [join(SITE, 'pictures', name), join(ROOT, 'images', name)].find(existsSync);
  if (at) cpSync(at, join(OUT, 'assets/pictures', name));
  else warn(`There is no picture ${name} any more.`);
}
cpSync(join(SITE, 'demos'), join(OUT, 'assets/demos'), { recursive: true });
const theme = readFileSync(join(ROOT, 'themes/alpenglow/theme.css'), 'utf8');
// A light slide on a dark page: the theme's own light values once more, for that one place.
const light = theme.match(/^\[data-ski-theme="ski"\] \{([^}]*)\}/m)![1].replace(/\/\*[\s\S]*?\*\//g, '');
writeFileSync(join(OUT, 'assets/site.css'), `${readFileSync(join(OUT, 'assets/site.css'), 'utf8')}.ski-dark .in-light[data-ski-theme="ski"],.ski-dark .in-light [data-ski-theme="ski"]{${light.replace(/\s+/g, ' ')}}.ski-dark .in-light .alp-tracks{opacity:1}`);
// An icon stands alone, so it takes the theme's colours with it.
const colour = (name: string) => theme.match(new RegExp(`${name}:\\s*(#\\w+)`))![1];
writeFileSync(join(OUT, 'assets/icon.svg'), icon(32).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/var\((--[\w-]+), #\w+\)/g, (_, name) => colour(name)));

// Every link inside the site has to lead somewhere. One to a part that a newer doc no longer has goes to the top of its page.
for (const [file, text] of html) html.set(file, text.replace(/(href|src)="([^"]+)"/g, (whole, kind: string, to: string) => {
  if (/^(https?:|data:)/.test(to)) return whole;
  const [path, hash] = to.split('#');
  const target = path || file;
  if (!html.has(target) && !existsSync(join(OUT, target))) { if (/^assets\/pictures\//.test(target)) return whole; throw new Error(`${file} has a link that leads nowhere: ${to}`); }
  if (!hash || html.get(target)?.includes(`id="${hash}"`)) return whole;
  warn(`${file} links to ${to}, and there is nothing with that name.`);
  return `${kind}="${path || '#main'}"`;
}));
for (const [file, text] of html) writeFileSync(join(OUT, file), file === lostPage.file ? fromTheTop(text) : text);

// What nobody has tested yet, and words that don't belong here. The docs may say them, so somebody has to look.
const HELD = /clickers?\b|projectors?\b|Safari|Firefox|iPad|(?:on|from) (?:a|your) phone or tablet/gi;
const FINE: Record<string, RegExp> = { 'present.html': /haven’t tested Ski with a projector, or with a clicker/, 'themes.html': /too weak on a projector/ };
for (const [file, text] of html) for (const found of text.replace(/<[^>]+>/g, '').matchAll(HELD)) {
  const around = text.replace(/<[^>]+>/g, '').slice(Math.max(0, found.index - 60), found.index + 60).replace(/\s+/g, ' ');
  if (!FINE[file]?.test(around)) warn(`${file} says "${found[0]}", which nobody has tested: …${around}…`);
}

// How search engines find the pages, and what Cloudflare sends with each one.
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter(({ hidden }) => !hidden).map(({ file }) => `<url><loc>${addressOf(file)}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${ADDRESS}sitemap.xml\n`);
cpSync(join(SITE, 'make/_headers'), join(OUT, '_headers'));

// One file at a time takes the place of the old one, so a page that is open never meets half a site.
const files = (folder: string) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).map((one) => join(one.parentPath, one.name).slice(folder.length + 1));
const made = files(OUT);
for (const name of [...made.filter((one) => !one.endsWith('.html')), ...made.filter((one) => one.endsWith('.html'))]) { mkdirSync(dirname(join(PUBLIC, name)), { recursive: true }); renameSync(join(OUT, name), join(PUBLIC, name)); }
for (const name of files(PUBLIC)) if (!made.includes(name)) rmSync(join(PUBLIC, name));
rmSync(OUT, { recursive: true });

// ------------------------------------------- What was written by hand from the docs
// `--seen` says: I compared the pages with the docs as they are now.
const SEEN = join(SITE, 'make/seen.json');
const seen: Record<string, string> = existsSync(SEEN) ? JSON.parse(readFileSync(SEEN, 'utf8')) : {};
if (process.argv.includes('--seen')) writeFileSync(SEEN, `${JSON.stringify(leansOn, null, 2)}\n`);
else for (const [name, now] of Object.entries(leansOn)) if (seen[name] !== now) warn(`${name} has changed. Read the page that was written from it once more, and then build with --seen.`);

// --------------------------------------------------------------- CONTENT.md
const table = DOCS.map((file) => `### ${file}\n\n| Section | Goes to | Why, or what to know |\n| --- | --- | --- |\n${rows.filter((row) => row.file === file).map(({ title, level, goes, why = '' }) => `| ${level === 3 ? '— ' : ''}${title.replace(/\|/g, '\\|')} | ${goes} | ${why} |`).join('\n')}`).join('\n\n');
const count = (stays: boolean) => rows.filter((row) => (row.goes === 'Stays in the repo') === stays).length;
writeFileSync(join(SITE, 'CONTENT.md'), readFileSync(join(SITE, 'make/CONTENT.top.md'), 'utf8')
  .replace('{{PAGES}}', [
    '| Page | File | What is on it | What you can look at or try |', '| --- | --- | --- | --- |',
    '| Home | `index.html` | What Ski is, shown with Ski itself | Six things to play with |', '| Guides | `guides.html` | Every guide, one job at a time | |',
    ...GUIDES.map(({ id, title, says, live }) => `| ${title} | \`${id}.html\` | ${says} | ${live} |`),
    '| Privacy | `privacy.html` | What the site and the tool do with data | |', '| Terms | `terms.html` | The licence in plain words | |', '| This page isn’t here | `404.html` | For an address that leads nowhere | |',
  ].join('\n'))
  .replace('{{COUNT}}', `${rows.length} headings: ${count(false)} go to the site and ${count(true)} stay in the repo`)
  .replace('{{SECTIONS}}', table)
  .replace('{{SKILLS}}', SKILLS.map((name) => `| \`skills/${name}\` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |`).join('\n')));

console.log(`site/public is ready: ${pages.length} pages, for Ski ${VERSION}. ${rows.length} sections of the docs have a place.`);
// On a build server each of these shows beside the build, and the site is still made.
for (const one of warnings) console.warn(process.env.GITHUB_ACTIONS ? `::warning title=The site and the docs::${one}` : `Look at this: ${one}`);
