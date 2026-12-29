import type { Draft } from './saving';

// Unsaved words, kept in the browser until they are on the disk. Each tab has
// its own copy. A tab holds a lock for as long as it lives, so words left by
// one that crashed can be told from those of one still open.

type Left = Draft & { at: number };

export const makeDrafts = (talk: string) => {
  const tab = Math.random().toString(36).slice(2);
  const prefix = `ski-unsaved:${talk}:`;
  const lock = (key: string) => `lock:${key}`;
  const mine = prefix + tab;
  void navigator.locks?.request(lock(mine), () => new Promise(() => undefined));

  return {
    put: (draft: Draft) => {
      try {
        localStorage.setItem(mine, JSON.stringify({ ...draft, at: Date.now() }));
      } catch {
        // Full, or switched off. The disk still gets every change.
      }
    },
    clear: () => {
      try {
        localStorage.removeItem(mine);
      } catch {
        // As above.
      }
    },
    /** What closed tabs left behind. `forget` is for once it is dealt with. */
    left: async (): Promise<{ drafts: Left[]; forget: () => void }> => {
      try {
        const open = new Set((await navigator.locks.query()).held?.map((held) => held.name));
        const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix) && key !== mine && !open.has(lock(key)));
        const drafts = keys.map((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as Left).filter((draft) => typeof draft?.text === 'string');
        return { drafts, forget: () => keys.forEach((key) => localStorage.removeItem(key)) };
      } catch {
        return { drafts: [], forget: () => undefined };
      }
    },
  };
};
