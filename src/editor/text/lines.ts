// A file as lines that remember how they ended, so it can be put back together
// byte for byte and an edit can replace only the lines it needs.

export interface Line {
  text: string;
  /** "\n", "\r\n" or "\r". Empty on the last line only. */
  end: string;
}

export interface Doc {
  /** A byte order mark, if the file starts with one. */
  mark: string;
  /** Never empty. A file that ends with a new line has an empty last line. */
  lines: Line[];
}

export const splitLines = (text: string): Doc => {
  const mark = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  const lines = [...text.slice(mark.length).matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)].map(([, words, end]) => ({ text: words, end }));
  // The pattern also matches the nothing after a last line that has no ending.
  const last = lines.findIndex((line) => line.end === '');
  return { mark, lines: lines.slice(0, last + 1) };
};

export const joinLines = ({ mark, lines }: Doc) => mark + lines.map((line) => line.text + line.end).join('');

/** How new lines should end in this file. */
export const usualEnd = ({ lines }: Doc) => {
  const count = (end: string) => lines.filter((line) => line.end === end).length;
  return ['\r\n', '\r'].find((end) => count(end) > count('\n')) ?? '\n';
};

/** Replaces `count` lines from `start`. The file keeps, or keeps lacking, its last new line. */
export const splice = (doc: Doc, start: number, count: number, added: string[]): Doc => {
  const end = usualEnd(doc);
  const lines = [...doc.lines.slice(0, start), ...added.map((text, i) => ({ text, end: (i < count && doc.lines[start + i]?.end) || end })), ...doc.lines.slice(start + count)];
  return tidyEnds({ mark: doc.mark, lines }, end);
};

/** Only the last line may lack an ending. */
export const tidyEnds = ({ mark, lines }: Doc, end: string): Doc => {
  if (lines.length === 0) return { mark, lines: [{ text: '', end: '' }] };
  return { mark, lines: lines.map((line, i) => (i === lines.length - 1 ? (line.end ? { ...line, end: '' } : line) : line.end ? line : { ...line, end })) };
};

/** The part of two lists that differs: where it starts, and how long it is in each. */
export const changed = (before: string[], after: string[]) => {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let tail = 0;
  while (tail < before.length - start && tail < after.length - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  return { start, was: before.length - start - tail, now: after.length - start - tail };
};

/** Puts text from a text box, which only knows "\n", back into the file it came from. */
export const retype = (file: string, typed: string): string => {
  const doc = splitLines(file);
  const after = typed.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const { start, was, now } = changed(doc.lines.map((line) => line.text), after);
  if (!was && !now) return file;
  return joinLines(splice(doc, start, was, after.slice(start, start + now)));
};
