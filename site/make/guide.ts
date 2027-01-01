// What every guide has: a lead, a list of what is on the page, its parts, and the way to the next one.
import { fingerprint, has, section, sectionsOf, slugOf, warn } from './docs';
import { GUIDES } from './map';
import { beside, esc, md, type Page } from './parts';

export interface Part {
  from: [file: string, title: string];
  /** Another heading than the one in the docs. */
  title?: string;
  /** Before the words of the docs: what the thing is, for somebody who meets it here. */
  lead?: string;
  /** Other words for a few of the docs'. Each has to be there, or the build says so. */
  swap?: [what: string | RegExp, by: string][];
  /** The same, for words that are on their way out of the docs. It's fine if they are gone. */
  fading?: [what: RegExp, by: string][];
  /** Sections inside it to leave out, by their titles. */
  drop?: string[];
  after?: string;
}

/** The words of a section, without some of the sections inside it. */
export const wordsOf = ({ from: [file, title], swap = [], fading = [], drop = [] }: Part) => {
  const one = section(file, title);
  const kids = sectionsOf(file).filter((kid) => kid.parent === title && kid.level === 3);
  for (const name of drop) if (one.raw && !kids.some((kid) => kid.title === name)) warn(`${file}, "${title}" has no "${name}" any more, and the site asks to leave it out.`);
  const raw = one.level === 2 && kids.length ? [one.own, ...kids.filter((kid) => !drop.includes(kid.title)).map((kid) => `### ${kid.written}\n\n${kid.raw}`)].join('\n\n') : one.raw;
  return swap.reduce((text, [what, by]) => {
    if (one.raw && !(typeof what === 'string' ? text.includes(what) : what.test(text))) warn(`${file}, "${title}" doesn't say "${what}" any more, and the site has other words for it.`);
    return text.replace(what, () => by);
  }, fading.reduce((text, [what, by]) => text.replace(what, () => by), raw));
};

export const part = (given: Part) => {
  const { from: [file, title], lead = '', after = '' } = given;
  if (!has(file, title)) { section(file, title); return ''; }
  return `<section class="part" id="${slugOf(title)}"><h2>${esc(given.title ?? title)}</h2>${lead}${md(wordsOf(given), file)}${after}</section>`;
};
/** A part that is only on the site. */
export const own = (id: string, title: string, html: string) => `<section class="part" id="${id}"><h2>${esc(title)}</h2>${html}</section>`;

/** Sections that hand-written words lean on. site/make/seen.json has how each one was when somebody last compared them. */
export const leansOn: Record<string, string> = {};
export const reads = (file: string, ...titles: string[]) => titles.forEach((title) => { leansOn[`${file}: ${title}`] = fingerprint(file, title); });

const inside = (body: string) => [...body.matchAll(/<section class="part" id="([^"]+)"><h2>(.+?)<\/h2>/g)].map(([, id, title]) => `<li><a href="#${id}">${title}</a></li>`);

export const guide = (id: string, lead: string, body: string, { ski = false, top = '' }: { ski?: boolean; /** Before the list of what is on the page. */ top?: string } = {}): Page => {
  const at = GUIDES.findIndex((one) => one.id === id);
  const next = GUIDES[at + 1];
  const on = inside(body);
  return {
    file: `${id}.html`, title: `${GUIDES[at].title} · Ski`, says: GUIDES[at].says, here: id === 'start' ? 'start.html' : 'guides.html', kind: 'guide', ski,
    body: `${beside(id)}<article class="prose"><h1>${esc(GUIDES[at].title)}</h1><p class="lead">${lead}</p>${top}
${on.length > 2 ? `<nav class="on-page" aria-label="On this page"><b>On this page</b><ul>${on.join('')}</ul></nav>` : ''}
${body}
${next ? `<p class="next"><a href="${next.id}.html"><span>Next guide</span><b>${esc(next.title)}</b></a></p>` : ''}</article>`,
  };
};
