import { createContext } from 'react';
import type { Frames } from './frames';

// How the two windows of a talk share one running demo. It runs in the
// audience's window. The presenter's shows a picture of it, and sends back what
// the speaker does there (see use.ts).

export interface Together {
  /** Which window this is. */
  me: 'presenter' | 'slides';
  /** The other one. null when it is closed, or was opened in a way that keeps it out of reach. */
  other: Window | null;
  /** The presenter window is told when a live demo there can only be a still picture. */
  onStill?: (still: boolean) => void;
  /** And when a demo there takes the keyboard, or gives it back. */
  onKeys?: (held: boolean) => void;
}
export const Together = createContext<Together | null>(null);

/** A live demo that this window runs. */
export interface Running {
  figure: Element;
  frames: Frames;
  ready: boolean;
}
type Shared = Window & { skiRunning?: (name: string, nth: number) => Running | undefined };

const running = new Set<Running>();

/** Puts a demo where the other window can find it. Gives a way to take it away. */
export const share = (one: Running, nthOf: (figure: Element) => number) => {
  running.add(one);
  (window as Shared).skiRunning = (name, nth) => [...running].find(({ figure }) => (figure as HTMLElement).dataset.piece === name && nthOf(figure) === nth);
  return () => {
    running.delete(one);
    one.frames.stop();
  };
};

/** Looks for a demo in another window. A window that went to another site can't be asked. */
export const findIn = (other: Window, name: string, nth: number): Running | undefined => {
  try {
    return (other as Shared).skiRunning?.(name, nth);
  } catch {
    return undefined;
  }
};
