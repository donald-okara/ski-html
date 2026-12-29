import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * Seconds since `key` last changed, for drawings that are worked out from the
 * time alone. Infinity means "at rest", for people who ask for less motion.
 *
 * `next(seconds)` says when the drawing changes again: the same number while it
 * moves, a later one to sleep until then, or Infinity when it is finished. So
 * a drawing at rest costs nothing.
 */
export const useSeconds = (key: unknown, next: (seconds: number) => number, given?: number): number => {
  const reduced = usePrefersReducedMotion();
  const [now, setNow] = useState({ key, seconds: 0 });
  const latest = useRef(next);
  latest.current = next;
  useLayoutEffect(() => setNow({ key, seconds: 0 }), [key]);
  useEffect(() => {
    if (given !== undefined || reduced) return;
    const start = performance.now();
    let frame = 0;
    let sleep: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const seconds = (performance.now() - start) / 1000;
      setNow({ key, seconds });
      const then = latest.current(seconds);
      if (then <= seconds) frame = requestAnimationFrame(tick);
      else if (then < Infinity) sleep = setTimeout(tick, (then - seconds) * 1000);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(sleep);
    };
  }, [key, given === undefined, reduced]);
  if (given !== undefined) return given;
  if (reduced) return Infinity;
  return now.key === key ? now.seconds : 0;
};
