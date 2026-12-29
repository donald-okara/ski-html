import { useCallback, useEffect, useRef, useState } from 'react';
import { apply, move, readState, save, type Change, type TalkState } from './talkState';
import type { TalkWindow } from './keys';

type Message = { from: TalkWindow } & (
  | { type: 'hello' }
  | { type: 'state'; state: TalkState }
  | { type: 'change'; change: Change }
  | { type: 'swapDemo' }
  /** Asked every so often, so a window that crashed is noticed too. */
  | { type: 'there?' }
  | { type: 'here'; full: boolean }
  | { type: 'bye' }
);

const ASK = 2000;
const keyOf = (id: string) => `ski-talk:${id}`;
const load = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
export const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Full, or switched off. The talk goes on without it.
  }
};

/** The talk as this computer last knew it. */
export const savedTalk = (id: string, count: number) => readState(typeof window === 'undefined' ? null : load(keyOf(id)), count, Date.now());

export interface OtherWindow {
  /** undefined until there has been time to answer. */
  open: boolean | undefined;
  full: boolean;
}

/**
 * Keeps both windows of a talk the same. Either can lead, with no server. The
 * state is also saved, so a window that reloads, or both, carry on.
 */
export const useTalk = (id: string, count: number, me: TalkWindow) => {
  const key = keyOf(id);
  const [state, setState] = useState<TalkState>(() => savedTalk(id, count));
  const [other, setOther] = useState<OtherWindow>({ open: undefined, full: false });
  const now = useRef(state);
  const bus = useRef<BroadcastChannel | null>(null);
  const saving = useRef<ReturnType<typeof setTimeout>>(undefined);

  const post = useCallback((message: Message) => bus.current?.postMessage(message), []);
  const adopt = useCallback(
    (next: TalkState) => {
      now.current = next;
      setState(next);
      saving.current ??= setTimeout(() => {
        saving.current = undefined;
        store(key, save(now.current, Date.now()));
      }, 150);
    },
    [key]
  );
  const change = useCallback(
    (what: Change) => {
      adopt(apply(now.current, what));
      post({ from: me, type: 'change', change: what });
    },
    [adopt, me, post]
  );

  useEffect(() => {
    const channel = new BroadcastChannel(key);
    bus.current = channel;
    let missed = 0;
    channel.onmessage = ({ data }: MessageEvent<Message>) => {
      if (data.from !== me) missed = 0;
      if (data.type === 'hello') post({ from: me, type: 'state', state: now.current });
      if (data.type === 'hello' || data.type === 'there?') post({ from: me, type: 'here', full: Boolean(document.fullscreenElement) });
      if (data.type === 'state') adopt(apply(now.current, { ...data.state, index: Math.min(data.state.index, count - 1) }));
      if (data.type === 'change') adopt(apply(now.current, data.change));
      if (data.type === 'here' && data.from !== me) setOther((was) => (was.open && was.full === data.full ? was : { open: true, full: data.full }));
      if (data.type === 'bye' && data.from !== me) setOther({ open: false, full: false });
      if (data.type === 'swapDemo' && me === 'slides') window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l' }));
    };
    const saveNow = () => store(key, save(now.current, Date.now()));
    const bye = () => {
      saveNow();
      post({ from: me, type: 'bye' });
    };
    const tellFull = () => post({ from: me, type: 'here', full: Boolean(document.fullscreenElement) });
    window.addEventListener('pagehide', bye);
    document.addEventListener('fullscreenchange', tellFull);
    post({ from: me, type: 'hello' });
    tellFull();
    const first = setTimeout(() => setOther((was) => (was.open === undefined ? { open: false, full: false } : was)), 700);
    const asking = setInterval(() => {
      missed += 1;
      if (missed > 2) setOther((was) => (was.open ? { open: false, full: false } : was));
      post({ from: me, type: 'there?' });
    }, ASK);
    return () => {
      clearTimeout(first);
      clearInterval(asking);
      window.removeEventListener('pagehide', bye);
      document.removeEventListener('fullscreenchange', tellFull);
      saveNow();
      bus.current = null;
      channel.close();
    };
  }, [key, me, count, adopt, post]);

  const go = useCallback(
    (to: number) => {
      const what = move(now.current, to, count, Date.now());
      // "Next" also brings a blank screen back, or puts the board away, at the ends of the deck.
      if (what) change(what);
      else if (now.current.blank || now.current.board.open) change({ blank: false, board: { open: false } });
    },
    [change, count]
  );
  const by = useCallback((steps: number) => go(now.current.index + steps), [go]);
  const swapDemo = useCallback(() => post({ from: me, type: 'swapDemo' }), [me, post]);

  return { state, latest: now, change, go, by, other, swapDemo };
};

export type Talk = ReturnType<typeof useTalk>;
