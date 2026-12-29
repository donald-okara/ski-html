import type { Scene } from '../format';
import { noteParts, type NotePart } from '../format/noteParts';

/** The lines of a step's notes. A picture is part of the line it is on. */
const linesOf = (notes: string): NotePart[][] => {
  const lines: NotePart[][] = [[]];
  for (const part of noteParts(notes)) {
    if (typeof part !== 'string') lines[lines.length - 1].push(part);
    else part.split('\n').forEach((words, i) => {
      if (i > 0) lines.push([]);
      const line = lines[lines.length - 1];
      const clean = line.length ? words : words.trimStart().replace(/^([-*+]|\d+[.)])\s+/, '');
      if (clean.trim()) line.push(clean.trimEnd());
    });
  }
  return lines.filter((line) => line.length);
};

/** One card for each line of a slide's notes, and the first card of each step. */
export const slideCards = (scene: Scene): { cards: NotePart[][]; starts: number[] } => {
  const cards: NotePart[][] = [];
  const starts = scene.beats.map((beat) => {
    const first = cards.length;
    cards.push(...linesOf(beat.script));
    return first;
  });
  return { cards, starts };
};
