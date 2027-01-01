// The pieces every page is made of. Plain text in, plain HTML out.
import React from 'react';
import { renderToStaticMarkup as toHtml } from 'react-dom/server';
import { marked, Renderer, type Tokens } from 'marked';
import { codeName, colourCode, setEngine } from '../../src/format/code/colours';
import { everyLanguage } from '../../src/format/code/all';
import { PHONES } from '../../src/format/demoLine.mjs';
import { Peak } from '../../themes/alpenglow/Peak';
import { SunguchArt, SunguchIcon, type Pose } from '../../themes/alpenglow';
import { EMPTY, listFor } from '../../src/editor/manual/lists';
import { alpenglow } from '../../themes/alpenglow';
import { GUIDES } from './map';
import { ADDRESS } from './settings';
import { COFFEE, REPO, section, sectionsOf, slugOf, VERSION, warn, withVersion } from './docs';

setEngine(everyLanguage());

/** Every drawing gets names of its own for its gradients, so two on one page never share one. */
let drawn = 0;
const renderToStaticMarkup = (what: React.ReactNode) => toHtml(what, { identifierPrefix: `d${++drawn}` });

export const esc = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const sunguch = (pose: Pose, label = '') => `<span class="hare"${label ? ` role="img" aria-label="${esc(label)}"` : ''}>${renderToStaticMarkup(<SunguchArt pose={pose} />)}</span>`;
export const icon = (size = 30) => renderToStaticMarkup(<SunguchIcon size={size} />);
export const peak = () => renderToStaticMarkup(<Peak />);

const TALK_LINE = /^(\s*)(::)(\s*\S+)(.*)$/;
/** One line of code. Lines of a talk get the colours of Ski's own file view: the command stands out, the words don't. */
const rowsOf = (code: string, language: string) => language === 'talk'
  ? code.split('\n').map((line) => { const m = line.match(TALK_LINE); return m ? `<span class="ski-code-word">${esc(m[1] + m[2] + m[3])}</span>${esc(m[4])}` : esc(line); })
  : colourCode(code, language).map((row) => row.map(({ text, colour }) => (colour ? `<span class="ski-code-${colour}">${esc(text)}</span>` : esc(text))).join(''));

interface CodeOptions { name?: string; note?: string; /** Lines to light up, from 1. */ here?: number[]; /** A short label at the end of a line. */ tags?: Record<number, string>; copy?: boolean | string; /** Marks a line for the page's own script. */ ids?: Record<number, string> }
export const code = (language: string, text: string, { name, note, here = [], tags = {}, copy = true, ids = {} }: CodeOptions = {}) => {
  const rows = rowsOf(text, language).map((row, i) =>
    `<span class="ski-code-line${here.includes(i + 1) ? ' ski-code-here' : ''}"${ids[i + 1] ? ` data-line="${ids[i + 1]}"` : ''}>${row}${tags[i + 1] ? `<em class="tag">${esc(tags[i + 1])}</em>` : ''}</span>`).join('');
  const head = name || note ? `<figcaption>${name ? `<b>${esc(name)}</b>` : ''}${note ? `<span>${esc(note)}</span>` : ''}</figcaption>` : '';
  const shown = language === 'sh' ? 'Command' : language === 'talk' ? 'Lines of a talk' : codeName(language);
  return `<figure class="code${language === 'sh' ? ' shell' : ''}">${head}<div class="ski-code" role="group" aria-label="${esc(name ?? shown)}"><pre tabindex="0"><code>${rows}</code></pre>${copy ? `<button type="button" class="copy" data-copy="${esc(typeof copy === 'string' ? copy : text)}">Copy</button>` : ''}</div></figure>`;
};

/** A command in a line of its own, for the places where it is the thing to do. */
export const command = (text: string) => `<div class="command"><code>${esc(text)}</code><button type="button" class="copy" data-copy="${esc(text)}">Copy</button></div>`;

/** A box to type in, with its slide beside it. Without scripts it is the text alone. */
export const pair = (text: string, label = '') => `<div class="pair-live" data-ski="pair" data-text="${esc(text)}"${label ? ` data-label="${esc(label)}"` : ''}>${code('talk', text)}</div>`;

/** A list the manual fills in from Ski's own code, so it can't fall behind. */
export const list = (name: string) => {
  const rows = listFor(name, { cues: alpenglow.cues });
  if (!rows) { warn(`The manual asks for a list "${name}", and Ski has none.`); return ''; }
  if (!rows.length) return `<p>${esc(EMPTY[name] ?? '')}</p>`;
  if (name === 'languages') return `<ul class="languages">${rows.map(({ name: one, code: id, says }) => `<li><b>${esc(one!)}</b> <code>${esc(id!)}</code>${says ? `<span>${esc(says)}</span>` : ''}</li>`).join('')}</ul>`;
  // Ski is for giving a talk from a computer, so the site leaves out what a touch screen does.
  const cells = rows.map(({ keys, code: id, name: one, says }) => [
    keys ? keys.map((key) => `<kbd>${esc(key)}</kbd>`).join(' ') : one ? `<b>${esc(one)}</b>` : `<code>${esc(id!)}</code>`,
    ...(one && id ? [`<code>${esc(id)}</code>`] : []), ...(says ? [esc(says.replace(/\. On a touch screen, swipe \S+/, ''))] : []),
  ]);
  return `<div class="sideways" tabindex="0" role="group" aria-label="${esc(name)}"><table><tbody>${cells.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
};

const FILES: Record<string, string> = { 'images/': 'assets/pictures/' };
const PLACES: Record<string, string> = { light: 'Under “Light slides” in theme.css', dark: 'Under “Dark slides” in theme.css', add: 'At the end of theme.css' };
/** Where a link in the docs goes on the site: to the page that has that section, or to the repository. */
const linkFrom = (file: string) => (href: string) => {
  if (/^(https?:|mailto:)/.test(href)) return href;
  const [path, hash = ''] = href.split('#');
  const folder = file.includes('/') ? file.replace(/[^/]+$/, '') : '';
  const target = path ? new URL(path, `https://x/${folder}`).pathname.slice(1) : file;
  const home = GUIDES.find((guide) => guide.from.some((one) => one.file === target && (slugOf(one.title) === hash || sectionsOf(one.file).some((child) => child.parent === one.title && child.slug === hash))));
  if (hash && home) return `${home.id}.html#${hash}`;
  if (target === 'THEMES.md') return 'themes.html';
  if (target === 'compose-plugin/README.md') return hash ? `compose.html#${hash}` : 'compose.html';
  return `${REPO}/blob/main/${target}${hash && `#${hash}`}`;
};

/** A section of the docs as the page shows it. Words and facts are the docs' own. */
export const md = (raw: string, file: string, { down = 0 }: { down?: number } = {}) => {
  const link = linkFrom(file);
  const renderer = new Renderer();
  renderer.code = ({ text, lang = '' }: Tokens.Code) => {
    const [language, place] = lang.split(' ');
    // A demo that runs live needs its own app, which the site doesn't have.
    if (language === 'ski' && !/ live$/m.test(text)) return pair(text);
    if (language === 'ski' || (/^(text)?$/.test(language) && /^::/m.test(text))) return code('talk', text);
    return code(language || (/^(npm|ski|\.\/gradlew) /.test(text) ? 'sh' : ''), withVersion(text), { name: place && (PLACES[place] ?? place) });
  };
  renderer.link = function ({ href, tokens }: Tokens.Link) { return `<a href="${esc(link(href))}">${this.parser.parseInline(tokens)}</a>`; };
  renderer.heading = function ({ tokens, depth, text }: Tokens.Heading) { return `<h${depth + down} id="${slugOf(text)}">${this.parser.parseInline(tokens)}</h${depth + down}>`; };
  renderer.image = ({ href, text }: Tokens.Image) => `<img src="${esc(href.replace('images/', FILES['images/']))}" alt="${esc(text)}" loading="lazy">`;
  return (marked.parse(raw.replace(/<!-- list: (.+?) -->/g, (_, name: string) => list(name)).replace(/<!--[\s\S]*?-->/g, ''), { renderer, async: false }) as string)
    .replace(/(?<!aria-label="[^"]*">)<table>/g, '<div class="sideways" tabindex="0" role="group" aria-label="Table"><table>').replace(/<\/table>(?!<\/div>)/g, '</table></div>');
};
export const doc = (file: string, title: string, options?: { down?: number }) => md(section(file, title).raw, file, options);
export const line = (raw: string, file: string) => md(raw, file).replace(/^<p>|<\/p>\s*$/g, '');

/** One table out of a section that has several. */
export const tableIn = (file: string, title: string, nth = 0) => md(section(file, title).raw.match(/(?:^\|.*\n?)+/gm)?.[nth] ?? '', file);

export const phoneNames = PHONES.map(({ id }: { id: string }) => id);

const NAV = [['start.html', 'Getting started'], ['guides.html', 'Guides'], ['compose.html', 'Compose apps']];
export interface Page { file: string; title: string; says: string; body: string; /** The name of the page in the menu. */ here?: string; kind?: 'run' | 'guide' | 'text'; ski?: boolean; /** Not for search engines. */ hidden?: boolean }

const guideList = (here?: string) => GUIDES.map(({ id, title }) => `<li><a href="${id}.html"${here === id ? ' aria-current="page"' : ''}>${esc(title)}</a></li>`).join('');
/** The list of guides beside a guide. On a phone it folds away. */
export const beside = (here: string) => `<nav class="beside" aria-label="Guides"><details open><summary>All guides</summary><ul>${guideList(here)}</ul></details></nav>`;

/** Cloudflare serves start.html at /start, and sends people there. */
export const addressOf = (file: string) => ADDRESS + file.replace(/^index\.html$|\.html$/, '');

export const layout = ({ file, title, says, body, here, kind = 'text', ski = false, hidden = false }: Page) => `<!doctype html>
<html lang="en" data-ski-theme="ski">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(says)}">
${hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${addressOf(file)}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ski">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(says)}">
<meta property="og:url" content="${addressOf(file)}">
<meta property="og:image" content="${ADDRESS}assets/pictures/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Write your talk. Ski makes the slides. Three slides about keeping a plant alive, with Sunguch the hare">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/site.css">
<script src="assets/first.js"></script>
<script src="assets/site.js" defer></script>${ski ? '\n<script src="assets/ski.js" defer></script>' : ''}
</head>
<body class="${kind}">
<a class="skip" href="#main">Skip to the page</a>
<header class="top">
  <a class="brand" href="index.html" aria-label="Ski, home">${icon(30)}<b>Ski</b></a>
  <nav aria-label="Main" id="menu"><ul>${NAV.map(([to, name]) => `<li><a href="${to}"${(here ?? file) === to ? ' aria-current="page"' : ''}>${name}</a></li>`).join('')}<li><a href="${REPO}">Code on GitHub</a></li></ul></nav>
  <button type="button" class="look" data-look aria-keyshortcuts="D"><span class="to"><span class="on-light"><i class="unseen">Switch to </i><b>dusk</b></span><span class="on-dark"><i class="unseen">Switch to </i><b>dawn</b></span></span> <kbd aria-hidden="true">D</kbd></button>
  <button type="button" class="open-menu" aria-expanded="false" aria-controls="menu">Menu</button>
</header>
${kind === 'run' ? '<div class="strip" aria-hidden="true"><i></i>' + icon(24) + '</div>' : ''}
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="foot-in">
    <div><a class="brand" href="index.html" aria-label="Ski, home">${icon(30)}<b>Ski</b></a>
    <p>Version ${VERSION}. Free and open source, under the <a href="terms.html">Apache License 2.0</a>.</p>
    <p><a class="repo" href="${REPO}">All of the code, and every detail, on GitHub</a></p>${COFFEE ? `
    <p class="coffee"><a href="${esc(COFFEE)}">Buy the maker of Ski a coffee</a></p>` : ''}</div>
    <nav aria-label="Every guide"><h2>Guides</h2><ul class="two">${guideList()}</ul></nav>
    <nav aria-label="About this site"><h2>This site</h2><ul><li><a href="privacy.html">Privacy</a></li><li><a href="terms.html">Terms</a></li></ul></nav>
  </div>
</footer>
</body>
</html>
`;
