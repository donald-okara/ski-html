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

export type Colour = 'word' | 'text' | 'note';
export interface Piece { text: string; colour?: Colour }

const WORDS = new Set(
  ('abstract and as assert async await break by case catch class const constructor continue data def default defer del do elif else enum except export extends false final finally fn for from fun func function get go guard if impl implements import in inline inner interface internal is it lambda lateinit let match mod mut namespace new nil none not null object of operator or out override package pass private protected pub public raise readonly return sealed select self set static struct super suspend switch template this throw trait true try type typealias typeof undefined union unsafe use val var virtual void when where while with yield')
    .split(' ')
);
const HASH = new Set(['py', 'python', 'sh', 'bash', 'zsh', 'shell', 'rb', 'ruby', 'yaml', 'yml', 'toml', 'dockerfile']);
const DASH = new Set(['sql', 'lua']);
const SLASH = new Set(['ts', 'tsx', 'js', 'jsx', 'mjs', 'typescript', 'javascript', 'kt', 'kts', 'kotlin', 'java', 'swift', 'go', 'rust', 'rs', 'c', 'cpp', 'cs', 'csharp', 'dart', 'php', 'scala', 'groovy', 'css', 'scss', 'json']);

/**
 * Colours code just enough to read it from the back of a room: comments, text
 * in quotes and key words. Returns one list for each line. A language it
 * doesn't know stays plain.
 */
export const colourCode = (code: string, language: string): Piece[][] => {
  const comment = HASH.has(language) ? '#[^\\n]*' : DASH.has(language) ? '--[^\\n]*' : SLASH.has(language) ? '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)' : '';
  if (!comment) return code.split('\n').map((text) => [{ text }]);
  const token = new RegExp(`(${comment})|("""[\\s\\S]*?"""|"(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|([A-Za-z_$][\\w$]*)`, 'g');
  const rows: Piece[][] = [[]];
  const add = (text: string, colour?: Colour) =>
    text.split('\n').forEach((part, i) => {
      if (i) rows.push([]);
      const row = rows[rows.length - 1];
      const last = row[row.length - 1];
      if (last && last.colour === colour) last.text += part;
      else if (part) row.push(colour ? { text: part, colour } : { text: part });
    });
  const upper = DASH.has(language);
  let at = 0;
  for (const found of code.matchAll(token)) {
    add(code.slice(at, found.index));
    const [text, isComment, isText] = found;
    add(text, isComment ? 'note' : isText ? 'text' : WORDS.has(upper ? text.toLowerCase() : text) ? 'word' : undefined);
    at = found.index + text.length;
  }
  add(code.slice(at));
  return rows;
};

/** The first scene, when it holds only a title and a few plain words. A theme can give it a drawing of its own. */
export const isTitleScene = (scene: Scene, index: number): boolean => {
  if (index !== 0 || !scene.title) return false;
  const blocks = scene.beats.flatMap((beat) => beat.blocks);
  const words = blocks.map((block) => (block.kind === 'markdown' ? block.text : '')).join('\n\n');
  return blocks.every((block) => block.kind === 'markdown') && words.length <= 240 && !/^\s*(?:[-*+]\s|\d+[.)]\s|[>|#<]|`{3}|~{3})|!\[|^ {4}/m.test(words);
};
