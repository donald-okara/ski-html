import { themeOf, withTheme, type Cues } from '../../format';
import { commandsWith, FENCE, fenceEnd, knownCommand, plainNote, UNKNOWN } from '../../format/lineRules';
import { changed, joinLines, splice, splitLines, tidyEnds, usualEnd, type Doc, type Line } from './lines';
import { outline, type NoteLine, type OutlineStep, type Slide } from './outline';

// Every change the editor can make. Each takes the file's text and gives back
// the new text, having touched only the lines it needs.

export interface Range {
  start: number;
  count: number;
}

const texts = (doc: Doc) => doc.lines.map((line) => line.text);
const oneLine = (words: string) => words.replace(/\s+/g, ' ').trim();
/** Lines about a whole slide, which stay with it when its first step goes. */
const WHOLE_SLIDE = ['character', 'mascot', 'transition'];
const isCommand = (line: string | undefined) => /^ {0,3}::/.test(line ?? '');

/** "2" for whole minutes, otherwise "2:30". */
export const writeTime = (seconds: number) => {
  const s = Math.max(1, Math.min(999 * 60, Math.round(seconds)));
  return s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s / 60);
};

export const makeEdits = (cues: Cues = {}) => {
  const KNOWN = knownCommand(commandsWith(cues));
  const read = (text: string) => {
    const doc = splitLines(text);
    return { doc, lines: texts(doc), ...outline(doc, cues) };
  };

  // ------------------------------------------------------------- Lines

  /** Replaces lines, leaving out the ones at either end that are the same. */
  const set = (doc: Doc, start: number, count: number, next: string[]) => {
    const diff = changed(texts(doc).slice(start, start + count), next);
    return splice(doc, start + diff.start, diff.was, next.slice(diff.start, diff.start + diff.now));
  };
  /** Adds lines with an empty one on each side, unless there is one. */
  const insert = (doc: Doc, at: number, added: string[]) => {
    const lines = texts(doc);
    const before = at > 0 && lines[at - 1].trim() && !isCommand(lines[at - 1]) ? [''] : [];
    const after = at < lines.length && lines[at].trim() ? [''] : [];
    return { doc: splice(doc, at, 0, [...before, ...added, ...after]), range: { start: at + before.length, count: added.length } };
  };
  /** Removes lines, and one of the two empty lines that would meet. */
  const remove = (doc: Doc, start: number, count: number) => {
    const lines = texts(doc);
    const empty = (i: number) => i >= 0 && i < lines.length && !lines[i].trim();
    const last = start + count >= lines.length || (start + count === lines.length - 1 && empty(start + count));
    const extra = empty(start - 1) && (empty(start + count) || last) ? 1 : 0;
    return splice(doc, start - extra, count + extra, []);
  };
  const removeLines = (doc: Doc, at: number[]): Doc => ({ ...doc, lines: doc.lines.filter((_, i) => !at.includes(i)) });
  /** Drops the empty lines at the end of a range. */
  const contentEnd = (lines: string[], start: number, end: number) => {
    let at = end;
    while (at > start && !lines[at - 1].trim()) at--;
    return at;
  };

  // Typed text can't be allowed to start a slide or leave a code block open.
  const protect = (typed: string[]) => {
    const out: string[] = [];
    for (let i = 0; i < typed.length; i++) {
      const fence = typed[i].match(FENCE);
      if (fence) {
        const end = fenceEnd(typed, i, fence[1]);
        out.push(...typed.slice(i, end + 1));
        if (end === typed.length) out.push(fence[1]);
        i = end;
      } else out.push(KNOWN.test(typed[i]) || UNKNOWN.test(typed[i]) ? typed[i].replace('::', '\\::') : typed[i]);
    }
    return out;
  };
  const unprotect = (lines: string[]) => {
    const out: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const fence = lines[i].match(FENCE);
      const end = fence ? fenceEnd(lines, i, fence[1]) : i;
      out.push(...(fence ? lines.slice(i, end + 1) : [plainNote(lines[i])]));
      i = end;
    }
    return out;
  };

  // ------------------------------------------------------------ Slides

  /** The line that would close the last code block, if it is open. */
  const missingFence = (lines: string[]) => {
    for (let i = 0; i < lines.length; i++) {
      const fence = lines[i].match(FENCE);
      if (!fence) continue;
      i = fenceEnd(lines, i, fence[1]);
      if (i >= lines.length) return fence[1];
    }
    return null;
  };
  /** Puts the file together from its settings and its slides, in any order. */
  const arrange = (doc: Doc, chunks: Line[][], from: Slide[]): Doc => {
    const end = usualEnd(doc);
    const endsWithLine = doc.lines.length > 1 && doc.lines.at(-1)!.text === '';
    const spaced = from.length < 2 || from.slice(1).some((slide) => slide.start > 0 && !doc.lines[slide.start - 1].text.trim());
    const top = doc.lines.slice(0, from[0]?.start ?? doc.lines.length);
    if (!from.length) while (top.length && !top.at(-1)!.text.trim()) top.pop();
    if (chunks.length && top.length && top.at(-1)!.text.trim()) top.push({ text: '', end });
    const lines = [...top];
    chunks.forEach((chunk, i) => {
      lines.push(...chunk);
      if (i === chunks.length - 1) return;
      const open = missingFence(chunk.map((line) => line.text));
      if (open) lines.push({ text: open, end });
      if (spaced && lines.at(-1)!.text.trim()) lines.push({ text: '', end });
    });
    if (endsWithLine && lines.at(-1)?.text !== '') lines.push({ text: '', end: '' });
    return tidyEnds({ mark: doc.mark, lines: lines.length === 1 && !lines[0].text ? [] : lines }, end);
  };
  const chunksOf = (doc: Doc, slides: Slide[]) => slides.map((slide) => doc.lines.slice(slide.start, slide.end));

  /** Gives words above the first ":: scene" a scene of their own. */
  const explicit = (text: string): string => {
    const { doc, slides, timeLines, body } = read(text);
    if (slides[0]?.head !== null || !slides.length) return text;
    // A time further down is about the whole talk, and must stay above.
    const late = timeLines.filter((line) => line >= body);
    const times = late.map((line) => doc.lines[line].text);
    return joinLines(splice(removeLines(doc, late), body, 0, [...times, ':: scene']));
  };
  const needsHead = (text: string, slide: number) => (slide === 0 && read(text).slides[0]?.head === null ? explicit(text) : text);

  /** An opening with nothing left in it would vanish while someone works on it, so it gets a scene first. */
  const keepOpening = (text: string, change: (from: string) => string) => {
    const next = change(text);
    const { slides } = read(text);
    return slides[0]?.head === null && read(next).slides.length < slides.length ? change(explicit(text)) : next;
  };

  const setTitle = (text: string, slide: number, title: string) => {
    const { doc, lines, slides } = read(needsHead(text, slide));
    const head = slides[slide].head!;
    const start = lines[head].match(/^ {0,3}::\s*scene/i)![0];
    const space = lines[head].slice(start.length).match(/^\s+(?=\S)/)?.[0] ?? ' ';
    const words = oneLine(title);
    return joinLines(set(doc, head, 1, [words ? start + space + words : start]));
  };

  const moveSlide = (text: string, from: number, to: number) => {
    const ready = Math.min(from, to) === 0 ? explicit(text) : text;
    const { doc, slides } = read(ready);
    if (from === to || !slides[from] || !slides[to]) return text;
    const chunks = chunksOf(doc, slides);
    chunks.splice(to, 0, ...chunks.splice(from, 1));
    return joinLines(arrange(doc, chunks, slides));
  };
  const copySlide = (text: string, slide: number) => {
    const { doc, slides } = read(needsHead(text, slide));
    const chunks = chunksOf(doc, slides);
    chunks.splice(slide + 1, 0, chunks[slide]);
    return joinLines(arrange(doc, chunks, slides));
  };
  /** Lines that start with ":: scene", as slides of their own. `after` is -1 for the very start. */
  const addSlides = (text: string, after: number, lines: string[]) => {
    const { doc, slides } = read(after < 0 ? explicit(text) : text);
    const end = usualEnd(doc);
    const chunks = chunksOf(doc, slides);
    chunks.splice(after + 1, 0, [...lines, ''].map((line) => ({ text: line, end })));
    return joinLines(arrange(doc, chunks, slides));
  };
  const addSlide = (text: string, after: number, title: string) => addSlides(text, after, [`:: scene ${oneLine(title)}`.trimEnd()]);
  const removeSlide = (text: string, slide: number) => {
    const { doc, slides } = read(needsHead(text, slide));
    const chunks = chunksOf(doc, slides);
    chunks.splice(slide, 1);
    if (!chunks.length && slides[0].start === 0) return doc.mark;
    return joinLines(arrange(doc, chunks, slides));
  };

  // ------------------------------------------------------------- Steps

  /** Closes this step's last code block if it is open, so something can follow it. */
  const closed = (text: string, slide: number, step: number) => {
    const { doc, lines, slides } = read(text);
    const { start, end } = slides[slide].steps[step];
    const open = missingFence(lines.slice(start, end));
    if (!open) return text;
    const at = contentEnd(lines, 0, lines.length);
    return joinLines(splice(doc, at, 0, [open]));
  };

  const addStep = (text: string, slide: number, after: number) => {
    const ready = closed(text, slide, after);
    const { doc, lines, slides } = read(ready);
    const step = slides[slide].steps[after];
    const at = contentEnd(lines, step.start, step.end);
    return joinLines(splice(doc, at, 0, at > step.start ? ['', ':: beat'] : [':: beat']));
  };
  const removeStep = (text: string, slide: number, step: number) => keepOpening(text, (from) => removeStepIn(from, slide, step));
  const removeStepIn = (text: string, slide: number, step: number) => {
    const { doc, lines, slides } = read(text);
    const { steps } = slides[slide];
    if (steps.length < 2) return text;
    const timeLines = [...slides[slide].timeLines, ...(slides[slide].head === null ? [] : steps[0].cues.filter((cue) => WHOLE_SLIDE.includes(cue.word)).map((cue) => cue.line))].sort((a, b) => a - b);
    const from = step === 0 ? steps[0].start : steps[step].head!;
    const to = step === 0 ? steps[1].start : steps[step].end;
    const kept = timeLines.filter((line) => line >= from && line < to).map((line) => lines[line]);
    // The last step of the last slide has no empty line after it to take along.
    const isEnd = to === lines.length && step > 0;
    const start = isEnd ? contentEnd(lines, 0, from) : from;
    const tail = isEnd && lines.at(-1) === '' ? [''] : [];
    return joinLines(splice(doc, start, to - start, [...kept, ...tail]));
  };

  // --------------------------------------------------- Times and theme words

  /** Where a slide's or step's own settings go: after its head and any others. */
  const afterSettings = (lines: string[], step: OutlineStep) => {
    let at = step.start;
    while (at < step.end && isSetting(lines[at])) at++;
    return at;
  };
  const isSetting = (line: string) => {
    const word = line.match(KNOWN)?.[1].toLowerCase();
    return word !== undefined && (['time', 'theme', 'character', 'mascot', 'hide', 'line', 'transition'].includes(word) || Object.hasOwn(cues, word));
  };
  const written = (line: string, value: string) => line.replace(KNOWN, (all, _word, rest: string) => `${all.slice(0, all.length - rest.length).replace(/([^\s])$/, '$1 ')}${value}`);

  const setSlideTime = (text: string, slide: number, seconds: number | null) => {
    const { doc, lines, slides } = read(needsHead(text, slide));
    const { time, timeLines, steps } = slides[slide];
    if (seconds === null) return joinLines(tidyEnds(removeLines(doc, timeLines), usualEnd(doc)));
    const line = time?.line ?? timeLines.at(-1);
    if (line !== undefined) return joinLines(set(doc, line, 1, [written(lines[line], writeTime(seconds))]));
    return joinLines(splice(doc, steps[0].start, 0, [`:: time ${writeTime(seconds)}`]));
  };
  /** Adds a line to the settings at the top of the file. */
  const addSetting = (text: string, line: string) => {
    const { doc, lines, timeLines, settings, body } = read(text);
    const last = Math.max(-1, ...[...timeLines, ...settings.map((cue) => cue.line)].filter((at) => at < body));
    if (last >= 0) return joinLines(splice(doc, last + 1, 0, [line]));
    return joinLines(splice(doc, 0, 0, lines.some((words) => words.trim()) && lines[0].trim() ? [line, ''] : [line]));
  };
  const setTalkTime = (text: string, seconds: number | null) => {
    const { doc, lines, time, timeLines } = read(text);
    if (seconds === null) return joinLines(tidyEnds(removeLines(doc, timeLines), usualEnd(doc)));
    const line = time?.line ?? timeLines.at(-1);
    if (line !== undefined) return joinLines(set(doc, line, 1, [written(lines[line], writeTime(seconds))]));
    return addSetting(text, `:: time ${writeTime(seconds)}`);
  };
  const setCueLines = (doc: Doc, at: number[], value: string | null) => {
    if (value === null) return tidyEnds(removeLines(doc, at), usualEnd(doc));
    return set(doc, at.at(-1)!, 1, [written(doc.lines[at.at(-1)!].text, oneLine(value))]);
  };
  /** null takes the word away, so the step goes back to what came before. `mine` picks among several lines with the same word. */
  const setCue = (text: string, slide: number, step: number, word: string, value: string | null, mine?: (written: string) => boolean) => keepOpening(text, (from) => setCueIn(from, slide, step, word, value, mine));
  const setCueIn = (text: string, slide: number, step: number, word: string, value: string | null, mine: (written: string) => boolean = () => true) => {
    const { doc, lines, slides } = read(text);
    const place = slides[slide].steps[step];
    const at = place.cues.filter((cue) => cue.word === word && mine(cue.written)).map((cue) => cue.line);
    if (at.length) return joinLines(setCueLines(doc, at, value));
    if (value === null) return text;
    const from = slides[slide].head === null && step === 0 ? slides[slide].start : afterSettings(lines, place);
    return joinLines(splice(doc, from, 0, [`:: ${word} ${oneLine(value)}`]));
  };
  /** A line about the whole slide, right below its ":: scene". */
  const setSlideCue = (text: string, slide: number, word: string, value: string | null) => {
    if (value === null && !read(text).slides[slide].steps[0].cues.some((cue) => cue.word === word)) return text;
    const { doc, slides } = read(needsHead(text, slide));
    const { start, cues: there } = slides[slide].steps[0];
    const at = there.filter((cue) => cue.word === word).map((cue) => cue.line);
    if (at.length) return joinLines(setCueLines(doc, at, value));
    if (value === null) return text;
    // Whether they show comes first, then who it is.
    const below = word === 'character' && there.some((cue) => cue.word === 'mascot' && cue.line === start) ? 1 : 0;
    return joinLines(splice(doc, start + below, 0, [`:: ${word} ${oneLine(value)}`]));
  };
  /** For the whole talk: above the first slide. */
  const setTalkCue = (text: string, word: string, value: string | null) => {
    const { doc, settings } = read(text);
    const at = settings.filter((cue) => cue.word === word).map((cue) => cue.line);
    if (at.length) return joinLines(setCueLines(doc, at, value));
    return value === null ? text : addSetting(text, `:: ${word} ${oneLine(value)}`);
  };
  /** Changes only the ":: theme" line. null takes it out, for the usual theme. */
  const setTheme = (text: string, id: string | null) => {
    const next = setTalkCue(text, 'theme', id);
    // Below words that come before the first slide, it isn't a setting here but the parser still reads it.
    return themeOf(next) === (id ?? undefined) ? next : withTheme(text, id);
  };

  // ------------------------------------------------------------- Notes

  const setNotes = (text: string, slide: number, step: number, notes: string) => keepOpening(text, (from) => writeNotes(from, slide, step, notes));
  const writeNotes = (text: string, slide: number, step: number, notes: string): string => {
    const { doc, lines, slides } = read(text);
    const place = slides[slide].steps[step];
    const before = place.noteLines.length ? place.notes.split('\n') : [];
    const typed = notes.replace(/\r\n?/g, '\n').replace(/^(\s*\n)+/, '').trimEnd();
    const after = typed ? typed.split('\n') : [];

    if (!after.length) {
      if (place.say === null) return text;
      const says = lines.map((_, i) => i).filter((i) => i >= place.start && i < place.end && !place.noteLines.some((note) => note.line === i && note.code) && lines[i].match(KNOWN)?.[1].toLowerCase() === 'say');
      const gone = [...new Set([...says, ...place.noteLines.map((note) => note.line)])].sort((a, b) => b - a);
      // From the bottom up, one run at a time, so the numbers stay right.
      let next = doc;
      for (let i = 0; i < gone.length; ) {
        let run = 1;
        while (gone[i + run] === gone[i] - run) run++;
        next = remove(next, gone[i] - run + 1, run);
        i += run;
      }
      return joinLines(next);
    }
    if (place.say === null) {
      const ready = closed(text, slide, step);
      const now = read(ready);
      const target = now.slides[slide].steps[step];
      const at = contentEnd(now.lines, target.start, target.end);
      const space = at > target.start && !isCommand(now.lines[at - 1]) ? [''] : [];
      return joinLines(splice(now.doc, at, 0, [...space, ':: say', ...protect(after)]));
    }
    if (!before.length) return joinLines(splice(doc, place.say + 1, 0, protect(after)));

    const safe = protect(after);
    // Compared as they are in the file, so an untouched line is never rewritten.
    const inFile = place.noteLines.map(({ line, before: head }) => lines[line].slice(head.length));
    const diff = changed(inFile, safe);
    if (!diff.was && !diff.now) return text;
    const now = replaceNotes(doc, place.noteLines, inFile, safe, diff);
    // A chart or a theme word can sit between the notes, and a line can share its
    // place with ":: say". A code block that would end up on both sides of one of
    // those comes apart, and its end opens a block over the slides that follow. So
    // if the notes don't read back as typed, they are written again in one piece.
    const reads = read(joinLines(now)).slides[slide]?.steps[step]?.notes;
    const whole = { start: 0, was: inFile.length, now: safe.length };
    return joinLines(reads === unprotect(safe).join('\n').trim() ? now : replaceNotes(doc, place.noteLines, inFile, safe, whole));
  };
  /** Puts one run of new notes in the place of an old one. */
  const replaceNotes = (doc: Doc, noteLines: NoteLine[], inFile: string[], safe: string[], diff: { start: number; was: number; now: number }): Doc => {
    const from = diff.start;
    let was = diff.was;
    let added = safe.slice(from, from + diff.now);
    // New words before ones that share a line with ":: say" go on that line.
    if (was === 0 && noteLines[from]?.before) {
      added = [...added, inFile[from]];
      was = 1;
    }
    const taken = noteLines.slice(from, from + was);
    const at = taken[0]?.line ?? noteLines[from]?.line ?? noteLines.at(-1)!.line + 1;
    const head = taken[0]?.before ?? '';
    // Behind ":: say" a code block would not start, so it gets a line of its own.
    if (head) added = added.length && !FENCE.test(added[0]) ? [head + added[0], ...added.slice(1)] : [head.trimEnd(), ...added];
    let next = doc;
    let run = taken.length;
    // Theme words can sit between the notes. They stay.
    while (run > 1 && taken[run - 1].line !== at + run - 1) {
      next = splice(next, taken[run - 1].line, 1, []);
      run--;
    }
    return splice(next, at, run, added);
  };

  // ------------------------------------------------------ Things on a slide

  /** Where a new thing goes: after item `after`, or first when it is -1. */
  const placeFor = (text: string, slide: number, step: number, after: number): Range => {
    const { lines, slides } = read(text);
    const place = slides[slide].steps[step];
    const items = place.items.filter((item) => place.say === null || item.start < place.say);
    const item = items[Math.min(after, items.length - 1)];
    if (item) return { start: item.end, count: 0 };
    return { start: slides[slide].head === null && step === 0 && !place.cues.length ? slides[slide].start : afterSettings(lines, place), count: 0 };
  };
  const insertItem = (text: string, slide: number, step: number, after: number, added: string[]) => {
    const ready = closed(text, slide, step);
    return joinLines(insert(splitLines(ready), placeFor(ready, slide, step, after).start, added).doc);
  };
  const setLines = (text: string, { start, count }: Range, next: string[]) => joinLines(set(splitLines(text), start, count, next));
  const setItem = (text: string, slide: number, step: number, item: number, next: string[]) => {
    const { start, end } = read(text).slides[slide].steps[step].items[item];
    return setLines(text, { start, count: end - start }, next);
  };
  const removeItem = (text: string, slide: number, step: number, item: number) => keepOpening(text, (from) => {
    const { doc, slides } = read(from);
    const { start, end } = slides[slide].steps[step].items[item];
    return joinLines(remove(doc, start, end - start));
  });
  /** Down past the last thing in a step, it joins the next step. Up past the first, the one before. */
  const moveItem = (text: string, slide: number, step: number, item: number, by: 1 | -1) => keepOpening(text, (from) => moveItemIn(from, slide, step, item, by));
  const moveItemIn = (text: string, slide: number, step: number, item: number, by: 1 | -1) => {
    const ready = closed(text, slide, step);
    const { doc, lines, slides } = read(ready);
    const { steps } = slides[slide];
    const { items } = steps[step];
    const other = items[item + by];
    const it = items[item];
    const own = lines.slice(it.start, it.end);
    if (!other) {
      const target = step + by;
      if (!steps[target]) return text;
      const put = (from: string) => insertItem(from, slide, target, by > 0 ? -1 : Infinity, own);
      const take = (from: string) => {
        const range = { start: it.start, count: it.end - it.start };
        return joinLines(remove(splitLines(from), range.start, range.count));
      };
      // Whichever is lower in the file first, so the other's lines keep their numbers.
      return by > 0 ? take(put(ready)) : put(take(ready));
    }
    const [a, b] = by > 0 ? [it, other] : [other, it];
    const between = lines.slice(a.end, b.start);
    const middle = between.some((line) => !line.trim() || isCommand(line)) ? between : ['', ...between];
    return joinLines(splice(doc, a.start, b.end - a.start, [...lines.slice(b.start, b.end), ...middle, ...lines.slice(a.start, a.end)]));
  };

  const readText = (text: string, { start, count }: Range) => unprotect(texts(splitLines(text)).slice(start, start + count)).join('\n');
  /** Text typed into a box. Gives back where it now is, so the box can stay with it. */
  const writeText = (text: string, range: Range, typed: string): { text: string; range: Range } => {
    const doc = splitLines(text);
    const words = typed.replace(/\r\n?/g, '\n').replace(/^([^\S\n]*\n)+/, '').trimEnd();
    const next = words ? protect(words.split('\n')) : [];
    if (!next.length) {
      const { slides, timeLines } = read(text);
      const emptied = joinLines(set(doc, range.start, range.count, next));
      if (slides[0]?.head !== null || read(emptied).slides.length === slides.length) return { text: emptied, range: { start: range.start, count: 0 } };
      const start = range.start + 1 + timeLines.filter((line) => line > range.start).length;
      return { text: joinLines(set(splitLines(explicit(text)), start, range.count, next)), range: { start, count: 0 } };
    }
    if (range.count) return { text: joinLines(set(doc, range.start, range.count, next)), range: { start: range.start, count: next.length } };
    // After a code block that never ends, the words would become part of it.
    const lines = texts(doc);
    const open = missingFence(lines.slice(0, range.start));
    const end = open ? contentEnd(lines, 0, range.start) : 0;
    const added = open ? insert(splice(doc, end, 0, [open]), end + 1, next) : insert(doc, range.start, next);
    return { text: joinLines(added.doc), range: added.range };
  };

  /** Ends an open code block before the first line that looks like a command. */
  const closeCode = (text: string, slide: number, step: number, item: number) => {
    const { doc, lines, slides } = read(text);
    const { start, end, closed: fine } = slides[slide].steps[step].items[item];
    if (fine) return text;
    let at = start + 1;
    while (at < end && !KNOWN.test(lines[at])) at++;
    at = contentEnd(lines, start + 1, at);
    return joinLines(splice(doc, at, 0, [lines[start].match(FENCE)![1]]));
  };

  return {
    setTitle, moveSlide, copySlide, addSlide, addSlides, removeSlide, addStep, removeStep, setSlideTime, setTalkTime, setCue, setSlideCue, setTalkCue, setTheme, setNotes,
    placeFor, insertItem, setItem, removeItem, moveItem, readText, writeText, closeCode,
  };
};

export type Edits = ReturnType<typeof makeEdits>;
