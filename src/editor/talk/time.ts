import type { ParsedDeck } from '../../format';
import { readTime } from '../../format/lineRules';
import { planSteps } from '../../talk/plan';
import type { Outline } from '../text/outline';

export interface TimePlan {
  /** Seconds for each slide in the outline. null when nothing says. */
  slides: (number | null)[];
  /** All the times that were written, added up. */
  named: number;
  /** How many slides share what is left. */
  sharing: number;
  /** Past the end when over 0. null when the talk has no length. */
  over: number | null;
}

export const planTimes = (deck: ParsedDeck, { slides }: Outline): TimePlan => {
  const named = slides.reduce((sum, slide) => sum + (slide.time?.seconds ?? 0), 0);
  const sharing = deck.scenes.filter((scene) => scene.time === undefined).length;
  const starts = deck.time === undefined ? null : planSteps(deck, deck.time * 1000);
  let first = 0;
  const shares = new Map(deck.scenes.map((scene) => {
    const from = first;
    first += scene.beats.length;
    return [scene.line, starts ? (starts[first] - starts[from]) / 1000 : null] as const;
  }));
  return {
    slides: slides.map((slide) => slide.time?.seconds ?? shares.get((slide.head ?? 0) + 1) ?? null),
    named, sharing,
    over: deck.time === undefined ? null : named - deck.time,
  };
};

/** "2:30" */
export const clock = (seconds: number) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

/** What someone typed as a time. undefined when it makes no sense, null for nothing. */
export const typedTime = (words: string): number | null | undefined => (words.trim() ? readTime(words.trim()) ?? undefined : null);
