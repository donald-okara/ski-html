// Works in a browser too: a site can build the same folder for a download.
import { marked } from 'marked';
import { readDemo } from '../src/format/demoLine.mjs';
export { LANGUAGES, languagesIn } from '../src/format/code/languages.mjs';
export { titleOf } from '../src/format/settings.mjs';

/** @typedef {{ id: string, title: string, text: string, artifacts: string, pieces: { name: string, title: string, alt: string, width: number, height: number }[] }} TalkData */

const DATA = /(<script type="application\/json" id="ski-talk">)([\s\S]*?)(<\/script>)/;
const CODE = /<script id="ski-code"[^>]*>[\s\S]*?<\/script>/;

/** Code that can stand in a page. A "<!--" in it could hide the end of the script. @param {string} js */
const inPage = (js) => js.replace(/<\/(script)/gi, '<\\/$1').replaceAll('<!--', '<\\x21--');

/** The page before any talk is in it. The code is in the head so it can choose light or dark before anything is drawn. @param {{ js: string, css: string, look?: string, cast?: string[] }} code */
export const emptyPage = ({ js, css, look, cast }) => `<!doctype html>
<html lang="en"${look ? ` data-look="${look}"` : ''}${cast?.length ? ` data-cast="${cast.join(' ')}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Talk</title>
<link rel="icon" href="data:,">
<style>${css.replace(/<\/(style)/gi, '<\\/$1')}</style>
<script type="application/json" id="ski-talk">null</script>
<script id="ski-code" data-languages=""></script>
<script>${inPage(js)}</script>
</head>
<body>
<div id="ski"></div>
</body>
</html>
`;

/** @param {string} html */
export const isTalkPage = (html) => DATA.test(html);

/** The theme id a page was made for, if a talk asked for one. @param {string} html */
export const lookOf = (html) => html.slice(0, 200).match(/<html[^>]* data-look="([^"]*)"/)?.[1];

/** The ids of the characters a page was made for, beside the theme's own. @param {string} html */
export const castOf = (html) => html.slice(0, 200).match(/<html[^>]* data-cast="([^"]*)"/)?.[1].split(' ') ?? [];

/**
 * Gives a page the rules that colour its code. A page from before Ski had them stays as it is.
 * @param {string} page @param {{ js: string, ids: string[] }} code `js` comes from `languageScript`.
 */
export const withLanguages = (page, { js, ids }) => page.replace(CODE, () => `<script id="ski-code" data-languages="${ids.join(' ')}">${inPage(js)}</script>`);

/** The languages a page can colour, or undefined for one that has no place for them. @param {string} html */
export const languagesOf = (html) => html.match(CODE)?.[0].match(/data-languages="([^"]*)"/)?.[1].split(' ').filter(Boolean);

/** @template {TalkData} T @param {string} page @param {T} data */
export const fillPage = (page, data) => {
  // "<" is escaped so no text can end the script early.
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return page.replace(DATA, (_, open, _old, close) => open + json + close);
};

/** Addresses of the pictures and videos a talk shows. @param {string} text @returns {string[]} */
export const picturesIn = (text) => {
  /** @type {Set<string>} */
  const found = new Set();
  marked.walkTokens(marked.lexer(text), (token) => {
    if (token.type === 'image') found.add(token.href);
    if (token.type === 'html') for (const [, , address] of token.raw.matchAll(/<(?:img|video|source)\b[^>]*?\ssrc=(["'])(.*?)\1/gi)) found.add(address);
  });
  return [...found].filter((address) => address && !address.startsWith('data:'));
};

/** Points a talk at other copies of its pictures. @param {string} text @param {Map<string, string>} moved */
export const movePictures = (text, moved) =>
  [...moved].sort(([a], [b]) => b.length - a.length).reduce((all, [from, to]) => all.split(from).join(to), text);

/** Names used by ":: demo name". @param {string} text */
export const demosIn = (text) => [...new Set([...text.matchAll(/^ {0,3}::\s*demo\s+(.+?)\s*$/gim)].map((m) => readDemo(m[1]).name))];

/** @param {string} title */
export const fileName = (title) =>
  title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'talk';

/** @param {string} type */
export const pictureEnding = (type) =>
  /** @type {Record<string, string>} */ ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg', 'video/mp4': 'mp4', 'video/webm': 'webm' })[type.split(';')[0].trim()];

/** What to do with the folder, for whoever opens it first. @param {string} title @param {boolean} [notes] */
export const readMe = (title, notes = true) => `${title}

1. Double-click index.html. Your window opens${notes ? ', with your notes' : ''}.
2. Press "Open the slides", then drag that window to the projector, click it and press F.
3. Press C in your window to see every key.

Nothing here needs the internet. Demos play as clips.
To change a word, edit talk.md and run "ski present" or "ski pack" on this folder. index.html keeps the old text until then.
${notes ? 'Your notes are in here too, so share it with care.\n' : ''}`;
