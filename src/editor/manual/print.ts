import type { Cues } from '../../format';
import { EMPTY, listFor } from './lists';
import { idOf, search, type Page, type Part } from './read';

// The manual for a terminal, for people and for assistants that help them. The
// pages are the ones in the editor, with the same lists from the code.

const listText = (name: string, cues: Cues) => {
  const rows = listFor(name, { cues }) ?? [];
  return rows.length ? rows.map(({ name: title, code, keys, says }) => `- ${[title && `**${title}**`, code && `\`${code}\``, keys?.map((key) => `\`${key}\``).join(' or ')].filter(Boolean).join(' ')}${says && `: ${says}`}`).join('\n') : EMPTY[name] ?? '';
};
const fence = (text: string) => {
  const marks = '`'.repeat(Math.max(3, ...[...text.matchAll(/^`{3,}/gm)].map(([one]) => one.length + 1)));
  return `${marks}\n${text}\n${marks}`;
};
const pageText = (page: Page, cues: Cues) => [
  `# ${page.title}`,
  ...page.sections.flatMap((section) => [
    ...(section.title ? [`## ${section.title}`] : []),
    ...section.blocks.map((block) => (block.kind === 'list' ? listText(block.name, cues) : block.kind === 'example' ? fence(block.text) : block.text.trim())),
  ]),
].filter(Boolean).join('\n\n');

/** One page, what a search found, or the list of pages. `found` is false when there was nothing like it. */
export const printManual = (parts: Part[], wanted: string, cues: Cues = {}): { text: string; found: boolean } => {
  const pages = parts.flatMap((part) => part.pages);
  const contents = parts.map((part) => `${part.title}\n${part.pages.map((page) => `  ${page.id}`).join('\n')}`).join('\n\n');
  if (!wanted.trim()) return { found: true, text: `${contents}\n\nRead one:  ski manual ${pages.find((page) => page.id === 'charts')?.id ?? pages[0].id}\nAny other word searches for it.` };
  const page = pages.find((one) => one.id === idOf(wanted));
  if (page) return { found: true, text: pageText(page, cues) };
  const hits = search(parts, wanted, (name) => listText(name, cues));
  if (!hits.length) return { found: false, text: `Nothing about "${wanted}". These are the pages:\n\n${contents}` };
  return { found: true, text: `"${wanted}" is in:\n\n${hits.map(({ page: at, section, about }) => `  ski manual ${at.id}${section.title ? `  (${section.title})` : ''}\n    ${about}`).join('\n')}` };
};
