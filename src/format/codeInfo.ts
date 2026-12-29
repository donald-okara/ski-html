import type { Scene } from './types';

/** What a writer put after the ``` of a code block: ```ts start.ts "A note" {3,5-6} */
export interface CodeInfo {
  language: string;
  /** Usually a file name. */
  label: string;
  note: string;
  /** Lines to point out, counted from 1. */
  lines: number[];
}

export const readCodeInfo = (info: string): CodeInfo => {
  let note = '';
  const lines: number[] = [];
  const [language = '', ...label] = info
    .replace(/["“]([^"”]*)["”]/, (_, words: string) => ((note = words.trim()), ' '))
    .replace(/\{([\d\s,-]*)\}/, (_, list: string) => {
      for (const [, from, to = from] of list.matchAll(/(\d+)(?:\s*-\s*(\d+))?/g)) {
        for (let n = Number(from); n <= Math.min(Number(to), Number(from) + 500); n++) lines.push(n);
      }
      return ' ';
    })
    .trim().split(/\s+/);
  return { language: language.toLowerCase(), label: label.join(' '), note, lines };
};

/** The same line with another language. The file name, the note and the lines stay. */
export const withLanguage = (info: string, language: string): string => {
  const found = /^((?:\s|["“][^"”]*["”]|\{[\d\s,-]*\})*)([^\s"“{]*)/.exec(info)!;
  const rest = info.slice(found[0].length);
  // A file name can't come first: it would become the language.
  const name = language || (rest.trim() ? 'text' : '');
  return `${found[1]}${name}${rest}`.trimEnd();
};

/** The first scene, when it holds only a title and a few plain words. A theme can give it a drawing of its own. */
export const isTitleScene = (scene: Scene, index: number): boolean => {
  if (index !== 0 || !scene.title) return false;
  const blocks = scene.beats.flatMap((beat) => beat.blocks);
  const words = blocks.map((block) => (block.kind === 'markdown' ? block.text : '')).join('\n\n');
  return blocks.every((block) => block.kind === 'markdown') && words.length <= 240 && !/^\s*(?:[-*+]\s|\d+[.)]\s|[>|#<]|`{3}|~{3})|!\[|^ {4}/m.test(words);
};
