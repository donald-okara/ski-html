import type { ParsedDeck, Transition } from '../format/types';

// Which transition there is between two slides, and the sums behind it. What it looks like is in view/moves.ts.

export interface Move {
  kind: Transition;
  /** Going back undoes the move the later slide came in with. */
  back: boolean;
}

/** Only between neighbours. Steps of one slide and far jumps change at once. */
export const moveBetween = (deck: ParsedDeck, from: number, to: number): Move | undefined => {
  const kind = Math.abs(to - from) === 1 ? deck.scenes[Math.max(from, to)]?.transition : undefined;
  return kind && { kind, back: to < from };
};

/** For each new thing, which old one is the same: the first that isn't taken yet. */
export const pairUp = (before: string[], after: string[]): (number | undefined)[] => {
  const taken = new Set<number>();
  return after.map((key) => {
    const found = before.findIndex((one, i) => one === key && !taken.has(i));
    if (found < 0) return undefined;
    taken.add(found);
    return found;
  });
};

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * How to put something back where it was, with CSS `translate` and `scale`, which grow from its middle.
 * `then` and `now` are what people see of it, such as the words themselves. `around` is its whole box now.
 * Everything is in pixels of the screen, and `unit` says how many of those one of its own pixels takes.
 */
export const wayFrom = ({ then, now, around, unit, by, scale = then.width / now.width }: { then: Box; now: Box; around: Box; unit: number; by: 'middle' | 'corner'; scale?: number }) => {
  const part = by === 'middle' ? 0.5 : 0;
  const along = (start: 'left' | 'top', size: 'width' | 'height') => {
    const middle = around[start] + around[size] / 2;
    return (then[start] + then[size] * part - middle - scale * (now[start] + now[size] * part - middle)) / unit;
  };
  return { x: along('left', 'width'), y: along('top', 'height'), scale };
};
