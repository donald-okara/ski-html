import type { ParsedDeck } from '../format/types';

/** One press of "next": a scene with this many of its beats showing. */
export interface Step {
  scene: number;
  beat: number;
}

export const deckSteps = (deck: ParsedDeck): Step[] =>
  deck.scenes.flatMap((scene, s) => scene.beats.map((_, b) => ({ scene: s, beat: b })));

/** The step a link points at: "#scene-title" or "#3". -1 when there is no match. */
export const stepFromHash = (deck: ParsedDeck, hash: string): number => {
  let wanted = hash.replace(/^#/, '');
  try {
    wanted = decodeURIComponent(wanted);
  } catch {
    return -1;
  }
  if (!wanted) return -1;
  let scene = deck.scenes.findIndex((s) => s.slug === wanted.toLowerCase());
  if (scene < 0 && /^\d+$/.test(wanted)) scene = Number(wanted) - 1;
  return deckSteps(deck).findIndex((step) => step.scene === scene);
};

/** Is this event on something with its own use for clicks and keys? */
export const isInteractive = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(target.closest('a, button, input, textarea, select, summary, details, video, iframe, [contenteditable], [data-no-advance]'));
