import type { Cues } from '../../format';
import { commandsWith, FENCE, fenceEnd, knownCommand, plainNote, readTime, UNKNOWN } from '../../format/lineRules';
import type { Doc } from './lines';

// Which lines of the file belong to which slide, step and thing on it. The
// parser says what a slide shows; this says where to change it. Line numbers
// here start at 0, and `end` is the line after the last.

export type ItemKind = 'text' | 'picture' | 'code' | 'chart' | 'demo' | 'qr' | 'kept';

export interface Item {
  kind: ItemKind;
  start: number;
  end: number;
  /** False for a code block or chart without its last line. */
  closed: boolean;
}

export interface NoteLine {
  line: number;
  /** ":: say " when the words are on the same line. */
  before: string;
  /** Inside a code block, where nothing needs protecting. */
  code: boolean;
}

export interface OutlineStep {
  /** As the parser numbers it, from 1. */
  line: number;
  /** The line of the ":: beat" or ":: scene" that starts it. */
  head: number | null;
  /** The first line after the head. */
  start: number;
  end: number;
  items: Item[];
  cues: { word: string; written: string; line: number }[];
  /** The first ":: say". */
  say: number | null;
  notes: string;
  noteLines: NoteLine[];
}

export interface Time {
  seconds: number;
  line: number;
}

export interface Slide {
  title: string;
  /** The line of its ":: scene". null for words above the first one. */
  head: number | null;
  start: number;
  end: number;
  steps: OutlineStep[];
  time?: Time;
  /** Every ":: time" line, the ones that can't be read too. */
  timeLines: number[];
}

export interface Outline {
  slides: Slide[];
  /** The length of the whole talk. */
  time?: Time;
  timeLines: number[];
  /** Theme words above the first slide that last for the whole talk. */
  settings: { word: string; written: string; line: number }[];
  /** Where the settings end and slides begin. */
  body: number;
}

/** A picture on a line of its own. */
export const PICTURE = /^ {0,3}!\[((?:\\.|[^\]\\])*)\]\(\s*(<[^>]*>|[^\s()]+)((?:\s+(?:"[^"]*"|'[^']*'))?)\s*\)\s*$/;

const newStep = (line: number, head: number | null, start: number): OutlineStep => ({ line, head, start, end: start, items: [], cues: [], say: null, notes: '', noteLines: [] });

export const outline = ({ lines: source }: Doc, cues: Cues = {}): Outline => {
  const lines = source.map((line) => line.text);
  const KNOWN = knownCommand(commandsWith(cues));
  const blank = (i: number) => i < 0 || i >= lines.length || !lines[i].trim();

  const top: Outline = { slides: [], timeLines: [], settings: [], body: lines.length };
  let step = newStep(1, null, 0);
  let slide: Slide = { title: '', head: null, start: 0, end: 0, steps: [step], timeLines: [] };
  let inTalk = false;
  /** Where the words being read began, or null between them. */
  let words: number | null = null;

  const add = (kind: ItemKind, start: number, end: number, closed = true) => step.items.push({ kind, start, end, closed });
  const endWords = (at: number) => {
    if (words === null) return;
    let from = words;
    const text = (to: number) => {
      let [a, b] = [from, to];
      while (a < b && blank(a)) a++;
      while (b > a && blank(b - 1)) b--;
      if (b > a) add('text', a, b);
    };
    for (let i = words; i < at; i++) {
      const fence = lines[i].match(FENCE);
      if (fence) {
        const end = Math.min(at, fenceEnd(lines, i, fence[1]) + 1);
        if (/^[`~]/.test(lines[i])) {
          text(i);
          add('code', i, end, end <= lines.length && fenceEnd(lines, i, fence[1]) < lines.length);
          from = end;
        }
        i = end - 1;
      } else if (PICTURE.test(lines[i]) && (i === from || blank(i - 1)) && (i === at - 1 || blank(i + 1))) {
        text(i);
        add('picture', i, i + 1);
        from = i + 1;
      }
    }
    text(at);
    words = null;
  };
  const endStep = (at: number) => {
    endWords(at);
    step.end = at;
    const said = step.noteLines.map(({ line, before, code }) => (code ? lines[line] : plainNote(lines[line].slice(before.length))));
    step.notes = said.join('\n').trim();
    while (step.noteLines.length && !said[0].trim()) {
      said.shift();
      step.noteLines.shift();
    }
    while (step.noteLines.length && !said.at(-1)!.trim()) {
      said.pop();
      step.noteLines.pop();
    }
  };
  const endSlide = (at: number) => {
    endStep(at);
    slide.end = at;
    const [first] = slide.steps;
    // Above the first ":: scene" there may be only settings.
    if (slide.head !== null || first.head !== null || slide.steps.length > 1 || first.items.length || first.notes || first.cues.some((cue) => cue.word === 'line' || cues[cue.word]?.lasts === 'scene')) top.slides.push(slide);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(FENCE);
    if (fence) {
      const end = fenceEnd(lines, i, fence[1]);
      const after = Math.min(end + 1, lines.length);
      if (fence[2].trim().toLowerCase() === 'chart') {
        endWords(i);
        add(step.say === null ? 'chart' : 'kept', i, after, end < lines.length);
      } else if (step.say !== null) {
        for (let n = i; n < after; n++) step.noteLines.push({ line: n, before: '', code: true });
      } else words ??= i;
      i = after - 1;
      continue;
    }
    const known = line.match(KNOWN);
    if (!known) {
      if (UNKNOWN.test(line)) {
        endWords(i);
        add('kept', i, i + 1);
      } else if (step.say !== null) step.noteLines.push({ line: i, before: '', code: false });
      else words ??= i;
      continue;
    }
    endWords(i);
    const command = known[1].toLowerCase();
    const rest = known[2].trim();
    if (command === 'scene') {
      endSlide(i);
      if (!inTalk) top.body = Math.min(top.body, i);
      inTalk = true;
      step = newStep(i + 1, i, i + 1);
      slide = { title: rest, head: i, start: i, end: i, steps: [step], timeLines: [] };
    } else if (command === 'beat') {
      endStep(i);
      inTalk = true;
      step = newStep(i + 1, i, i + 1);
      // A file that begins with ":: beat" has nothing before it.
      if (i === 0) slide.steps.pop();
      slide.steps.push(step);
    } else if (command === 'say') {
      step.say ??= i;
      if (rest) step.noteLines.push({ line: i, before: line.slice(0, line.length - known[2].length), code: false });
    } else if (command === 'time') {
      const seconds = readTime(rest);
      const owner = inTalk ? slide : top;
      owner.timeLines.push(i);
      if (seconds) owner.time = { seconds, line: i };
    } else if (command === 'demo' || command === 'qr') add(step.say === null ? command : 'kept', i, i + 1);
    else {
      const cue = { word: command, written: rest, line: i };
      if (!inTalk && command !== 'line' && cues[command]?.lasts !== 'scene') top.settings.push(cue);
      step.cues.push(cue);
    }
  }
  endSlide(lines.length);

  // An opening without a ":: scene" starts after the settings.
  const [first] = top.slides;
  if (first?.head === null) {
    const setting = new Set([...top.timeLines, ...top.settings.map((cue) => cue.line)]);
    let body = 0;
    while (blank(body) || setting.has(body)) body++;
    top.body = body;
    first.start = body;
  }
  return top;
};
