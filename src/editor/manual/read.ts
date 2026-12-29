import { marked } from 'marked';
import type { Cues } from '../../format';
import { splitLines } from '../text/lines';
import { outline } from '../text/outline';

// Reads the manual (MANUAL.md, and a theme's own manual.md) into pages.

export type Block =
  | { kind: 'text'; text: string }
  | { kind: 'example'; text: string }
  /** Filled in from the product. See lists.ts. */
  | { kind: 'list'; name: string };

export interface Section {
  title: string;
  blocks: Block[];
}
export interface Page {
  /** What links call it: "two-windows-and-a-projector". */
  id: string;
  title: string;
  /** The first has no title of its own. */
  sections: Section[];
}
export interface Part {
  title: string;
  pages: Page[];
}

export const idOf = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

export const readManual = (source: string): Part[] => {
  const parts: Part[] = [];
  const page = () => parts.at(-1)?.pages.at(-1);
  const add = (block: Block) => {
    const blocks = page()?.sections.at(-1)?.blocks;
    const last = blocks?.at(-1);
    if (block.kind === 'text' && last?.kind === 'text') last.text += block.text;
    else blocks?.push(block);
  };
  for (const token of marked.lexer(source, { gfm: true })) {
    if (token.type === 'heading' && token.depth === 1) parts.push({ title: token.text, pages: [] });
    else if (token.type === 'heading' && token.depth === 2) parts.at(-1)?.pages.push({ id: idOf(token.text), title: token.text, sections: [{ title: '', blocks: [] }] });
    else if (token.type === 'heading' && token.depth === 3) page()?.sections.push({ title: token.text, blocks: [] });
    else if (token.type === 'code' && token.lang === 'ski') add({ kind: 'example', text: token.text });
    else if (token.type === 'html') {
      const name = token.raw.match(/^<!--\s*list:\s*(.+?)\s*-->\s*$/)?.[1];
      if (name) add({ kind: 'list', name });
    } else if (token.type !== 'space' || page()?.sections.at(-1)?.blocks.at(-1)?.kind === 'text') add({ kind: 'text', text: token.raw });
  }
  return parts;
};

/** Where an example can go: a slide of its own, on the slide someone is on, or nowhere by itself. */
export const placeForExample = (example: string, cues: Cues = {}): 'slide' | 'things' | null => {
  const doc = splitLines(example);
  const { slides, time, settings } = outline(doc, cues);
  if (time || settings.length || !slides.length) return null;
  if (slides[0].head !== null) return 'slide';
  const [step, ...more] = slides[0].steps;
  if (slides.length > 1 || more.length || step.head !== null || step.say !== null || step.cues.length || slides[0].timeLines.length) return null;
  return step.items.length && step.items.every((item) => item.kind !== 'kept') ? 'things' : null;
};

const wordsIn = (text: string) => text.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
/** Words someone would read, without the marks. */
const plainWords = (text: string) => text.replace(/\]\([^)]*\)/g, ']').replace(/[*`[\]|]/g, '');

export interface Hit {
  page: Page;
  section: Section;
  /** A few words from around what was found. */
  about: string;
}

/** Sections that have every word, best first. The last word may be half typed. */
export const search = (parts: Part[], query: string, listText: (name: string) => string = () => ''): Hit[] => {
  const wanted = wordsIn(query);
  if (!wanted.length) return [];
  const hits: (Hit & { score: number })[] = [];
  for (const page of parts.flatMap((part) => part.pages)) {
    for (const [i, section] of page.sections.entries()) {
      const text = section.blocks.map((block) => (block.kind === 'list' ? listText(block.name) : plainWords(block.text))).join('\n');
      const heading = wordsIn(section.title || page.title);
      const all = [...heading, ...wordsIn(i ? page.title : ''), ...wordsIn(text)];
      if (!wanted.every((word) => all.some((one) => one.startsWith(word)))) continue;
      const inHeading = wanted.filter((word) => heading.some((one) => one.startsWith(word))).length;
      const lines = text.split('\n').map((line) => line.replace(/^\s*([-#>]|\d+\.)\s*/, '').trim()).filter((line) => line && !/^[\s|:-]+$/.test(line));
      const about = lines.find((line) => wordsIn(line).some((one) => wanted.some((word) => one.startsWith(word)))) ?? lines[0] ?? '';
      hits.push({ page, section, about: about.length > 110 ? `${about.slice(0, 107).trimEnd()}…` : about, score: inHeading * 10 + (i === 0 ? 1 : 0) });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 12);
};
