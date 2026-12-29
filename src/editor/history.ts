// Undo and redo, as whole texts. A talk is small enough for that, and it can
// never put a slide back differently from how it was.

export interface History {
  past: string[];
  now: string;
  future: string[];
  /** What the last change was typed into. Empty for a change that stands alone. */
  key: string;
  at: number;
}

const KEEP = 300;
const PAUSE = 1000;

export const begin = (text: string): History => ({ past: [], now: text, future: [], key: '', at: 0 });

/** Changes with the same key, close together, are undone as one. */
export const add = (h: History, text: string, key: string, at: number): History => {
  if (text === h.now) return h;
  const joins = key !== '' && key === h.key && at - h.at < PAUSE && h.future.length === 0;
  return { past: joins ? h.past : [...h.past, h.now].slice(-KEEP), now: text, future: [], key, at };
};
export const undo = (h: History): History =>
  h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], key: '', at: 0 } : h;
export const redo = (h: History): History =>
  h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), key: '', at: 0 } : h;
