import { useEffect, useRef } from 'react';
import { talkKey, type Action, type TalkWindow } from './keys';

const TYPING = 'textarea, select, [contenteditable], input:not([type=button]):not([type=checkbox])';
const BUTTON = 'button, a, summary, input';

/** Sends each key press of this window to `run`, once however long it is held. */
export const useTalkKeys = (window_: TalkWindow, run: (action: Action) => void) => {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = e.target instanceof Element ? e.target : null;
      const action = talkKey(e, window_, Boolean(at?.closest(TYPING)) || e.isComposing);
      if (!action) return;
      // Someone using Tab presses a button with these.
      if ((e.key === 'Enter' || e.key === ' ') && at?.closest(BUTTON)) return;
      // The demo on stage listens for this one itself.
      if (action === 'swapDemo' && window_ === 'slides') return;
      e.preventDefault();
      if (!e.repeat) latest.current(action);
    };
    // After a click, a button would keep Space and Enter to itself. A clicker may send those.
    const onClick = (e: MouseEvent) => {
      const at = document.activeElement;
      if (e.detail > 0 && at instanceof HTMLElement && at.matches('button, summary, input[type=range]')) at.blur();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  }, [window_]);
};
