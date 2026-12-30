import { deckSteps } from '../../deck/steps';
import type { ParsedDeck } from '../../format';
import type { Step } from '../../deck/steps';
import { begin, save } from '../../talk/talkState';
import { introduce } from '../../talk/useOtherWindow';
import { store } from '../../talk/useTalk';
import type { EditorApi } from '../api';

// Opens the talk's two windows, the ones `ski present` uses, on one step. Each
// press is a rehearsal of its own, so its place and clock start fresh.

/** Two windows, or only one of them where there is no room for both. */
export type Windows = 'both' | 'slides' | 'notes';

export const makePresent = (api: EditorApi) => {
  /** The rehearsal that was started last, and whether its audience window is open. */
  let last: { id: string; bus: BroadcastChannel; slides: boolean } | null = null;

  /** `dark` is how the slides start. Must run straight from a click or a key, or the browser blocks the window. Gives back a problem, if there is one. */
  return async (deck: ParsedDeck, step: Step | null, dark: boolean, flush: () => Promise<boolean>, windows: Windows = 'both'): Promise<string | null> => {
    // The old audience window is reused: it may already be on the projector.
    const old = windows === 'both' && last?.slides ? window.open('', `ski-slides-${last.id}`) : null;
    const mine = window.open('', 'ski-editor-presenter', 'popup,width=1280,height=800');
    if (!mine) return 'The browser blocked the window. Allow pop-ups for this address, then press Present again.';
    try {
      if (!(await flush())) {
        if (mine.location.href === 'about:blank') mine.close();
        return 'The talk has to be saved first. See the message at the top.';
      }
      const id = await api.newRun();
      last?.bus.close();
      const now = { id, bus: new BroadcastChannel(`ski-talk:${id}`), slides: false };
      now.bus.onmessage = ({ data }) => {
        if (windows === 'both' && data?.from === 'slides') now.slides = data.type !== 'bye';
      };
      last = now;
      const index = step ? deckSteps(deck).findIndex((one) => one.scene === step.scene && one.beat === step.beat) : 0;
      store(`ski-talk:${id}`, save({ ...begin, index: Math.max(0, index), dark: { ...begin.dark, slides: dark } }, Date.now()));
      introduce(mine, old);
      if (old && !old.closed) {
        old.name = `ski-slides-${id}`;
        old.location.replace('/?slides');
      }
      mine.location.replace({ both: '/', slides: '/?slides', notes: '/?notes' }[windows]);
      mine.focus();
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };
};
