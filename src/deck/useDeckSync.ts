import { useCallback, useEffect, useRef, useState } from 'react';

type Message = { type: 'hello' } | { type: 'step'; index: number };

/**
 * Keeps the recording and presenter windows on the same step. Either one can
 * lead. Works between windows of the same browser, with no server.
 */
export const useDeckSync = (deckId: string, count: number, start = 0) => {
  const [index, setIndex] = useState(start);
  const [connected, setConnected] = useState(false);
  const now = useRef(start);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const bus = new BroadcastChannel(`ski:${deckId}`);
    channel.current = bus;
    bus.onmessage = ({ data }: MessageEvent<Message>) => {
      setConnected(true);
      if (data.type === 'hello') bus.postMessage({ type: 'step', index: now.current } satisfies Message);
      else {
        now.current = data.index;
        setIndex(data.index);
      }
    };
    bus.postMessage({ type: 'hello' } satisfies Message);
    return () => bus.close();
  }, [deckId]);

  const go = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(count - 1, next));
      if (target === now.current) return;
      now.current = target;
      setIndex(target);
      channel.current?.postMessage({ type: 'step', index: target } satisfies Message);
    },
    [count]
  );
  const move = useCallback((by: number) => go(now.current + by), [go]);

  return { index: Math.min(index, Math.max(0, count - 1)), go, move, connected };
};

/** One step per key press: holding a key down does nothing extra. */
export const stepKey = (e: KeyboardEvent): number => {
  if (e.metaKey || e.ctrlKey || e.altKey) return 0;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) return 1;
  if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) return -1;
  return 0;
};
