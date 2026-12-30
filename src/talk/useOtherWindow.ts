import { useCallback, useEffect, useRef, useState } from 'react';
import type { TalkWindow } from './keys';

interface Hello {
  ski: 1;
  type: 'talk';
  talk: string;
  from: TalkWindow;
  answer: boolean;
}
const AGAIN = 2000;

type Introducer = Window & { skiWindows?: (Window | null)[] };
/** For a page that opens both windows itself, such as the editor: neither of them opened the other, so they look here. */
export const introduce = (...windows: (Window | null)[]) => {
  (window as Introducer).skiWindows = windows;
};
/** Whoever opened this window, and the windows it knows. */
const around = (): (Window | null)[] => {
  const opener = window.opener as Introducer | null;
  try {
    return [opener, ...(opener?.skiWindows ?? [])];
  } catch {
    // A page of another site opened it.
    return [];
  }
};

/** Is this the other window of the same talk? */
export const isOther = (data: unknown, talk: string, me: TalkWindow): data is Hello => {
  if (typeof data !== 'object' || data === null) return false;
  const { ski, type, talk: theirs, from } = data as Partial<Hello>;
  return ski === 1 && type === 'talk' && theirs === talk && (from === 'presenter' || from === 'slides') && from !== me;
};

/**
 * Finds the other window itself, which a live demo needs: useTalk only hears
 * from it. One of the two opened the other, or the same page opened both,
 * so one can be reached, and answers. It asks again now and then, as either may load again.
 */
export const useOtherWindow = (talk: string, me: TalkWindow) => {
  const [win, setWin] = useState<Window | null>(null);
  const child = useRef<Window | null>(null);
  const known = useRef<Window | null>(null);
  const greet = useCallback((to: Window | null | undefined, answer = false) => {
    if (!to || to === window || to.closed) return;
    try {
      to.postMessage({ ski: 1, type: 'talk', talk, from: me, answer } satisfies Hello, window.location.origin);
    } catch {
      // It went somewhere else.
    }
  }, [talk, me]);

  useEffect(() => {
    const ask = () => {
      for (const one of new Set([...around(), child.current, known.current])) greet(one);
      setWin((was) => (was?.closed ? null : was));
    };
    const hear = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !e.source || !isOther(e.data, talk, me)) return;
      const from = e.source as Window;
      known.current = from;
      setWin(from);
      if (!e.data.answer) greet(from, true);
    };
    window.addEventListener('message', hear);
    ask();
    const asking = setInterval(ask, AGAIN);
    return () => {
      window.removeEventListener('message', hear);
      clearInterval(asking);
    };
  }, [talk, me, greet]);

  /** Call with a window this one has just opened. */
  const opened = useCallback((next: Window | null) => {
    child.current = next ?? child.current;
  }, []);
  return { win, opened };
};
