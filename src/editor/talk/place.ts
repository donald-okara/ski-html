import type { ParsedDeck } from '../../format';
import type { Step } from '../../deck/steps';
import type { Outline } from '../text/outline';
import { changed, splitLines } from '../text/lines';

// Where someone is working, in the file and on the slide.

export interface Place {
  slide: number;
  step: number;
}

export const clamp = ({ slides }: Outline, { slide, step }: Place): Place => {
  const s = Math.max(0, Math.min(slides.length - 1, slide));
  return { slide: s, step: Math.max(0, Math.min((slides[s]?.steps.length ?? 1) - 1, step)) };
};

/** The step the parser made from this place. An empty step shows the one before it; an empty slide is null. */
export const onStage = (deck: ParsedDeck, { slides }: Outline, { slide, step }: Place): Step | null => {
  const it = slides[slide];
  if (!it) return null;
  const line = (it.head ?? 0) + 1;
  const scene = deck.scenes.findIndex((s) => s.line === line);
  if (scene < 0) return null;
  const wanted = it.steps[step]?.line ?? 1;
  const beat = deck.scenes[scene].beats.filter((b) => b.line <= wanted).length - 1;
  return { scene, beat: Math.max(0, beat) };
};

/** The place that holds a line of the file, from 0. */
export const placeOf = ({ slides }: Outline, line: number): Place => {
  const slide = Math.max(0, slides.filter((s) => s.start <= line).length - 1);
  return { slide, step: Math.max(0, (slides[slide]?.steps.filter((s) => (s.head ?? s.start) <= line).length ?? 1) - 1) };
};

/** The first line that is different, from 0. */
export const firstChange = (before: string, after: string) =>
  changed(splitLines(before).lines.map((line) => line.text), splitLines(after).lines.map((line) => line.text)).start;
