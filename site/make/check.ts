// Looks at site/public as it was built. Ends with 1 if something is wrong.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './docs';
import { ADDRESS } from './settings';

const PUBLIC = join(ROOT, 'site/public');
const wrong: string[] = [];
const pages = new Map(readdirSync(PUBLIC).filter((name) => name.endsWith('.html')).map((name) => [name, readFileSync(join(PUBLIC, name), 'utf8')]));
for (const [file, html] of pages) {
  const say = (what: string) => wrong.push(`${file}: ${what}`);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
  for (const id of new Set(ids)) if (ids.filter((one) => one === id).length > 1) say(`"${id}" is there twice`);
  for (const [, to] of html.matchAll(/ (?:href|src)="([^"]+)"/g)) {
    if (/^(https:|data:)/.test(to)) continue;
    const [path, hash] = to.replace(/^\//, '').split('#');
    const target = path || (to.startsWith('/') ? 'index.html' : file);
    if (!existsSync(join(PUBLIC, target))) say(`${to} leads nowhere`);
    else if (hash && !pages.get(target)?.includes(` id="${hash}"`)) say(`${to} has no such place`);
    if (to.startsWith('/') && file !== '404.html') say(`${to} isn't a relative link`);
  }
  // Only links may go to another website. Nothing is loaded from one.
  for (const [tag] of html.matchAll(/<(?:script|img|link|source|video|iframe)\b[^>]*>/g)) if (/(?:src|href)="https?:/.test(tag) && !tag.includes('rel="canonical"')) say(`loads something from elsewhere: ${tag}`);
  if (/<script(?![^>]* src=)[^>]*>/.test(html)) say('has a script inside the page, which _headers refuses');
  for (const need of ['<title>', 'name="description"', 'property="og:image"']) if (!html.includes(need)) say(`has no ${need}`);
  if ((html.match(/<h1[ >]/g) ?? []).length !== 1) say('needs one h1');
}
const css = readFileSync(join(PUBLIC, 'assets/site.css'), 'utf8');
for (const [one] of css.matchAll(/url\(["']?https?:[^)]*\)/g)) wrong.push(`site.css loads ${one}`);
for (const need of ['404.html', '_headers', 'robots.txt', 'sitemap.xml', 'assets/pictures/share.png']) if (!existsSync(join(PUBLIC, need))) wrong.push(`${need} is missing`);
if (!/^https:\/\/[\w.-]+\/$/.test(ADDRESS)) wrong.push('ADDRESS in settings.ts needs https:// and a / at its end');
console.log(wrong.length ? `To fix:\n  ${wrong.join('\n  ')}` : `${pages.size} pages, and nothing to fix.`);
process.exitCode = wrong.length ? 1 : 0;
