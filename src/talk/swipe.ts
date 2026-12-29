import { useEffect, useRef, type RefObject } from 'react';

export type Direction = 'left' | 'right' | 'up' | 'down';
const FAR = 64;

export const swipeDirection = (dx: number, dy: number): Direction | null => {
  const [x, y] = [Math.abs(dx), Math.abs(dy)];
  if (Math.max(x, y) < FAR || Math.max(x, y) < Math.min(x, y) * 1.5) return null;
  return x > y ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
};

/** Swipes with one finger or a pen. A mouse never swipes, and a second finger cancels. */
export const useSwipe = (area: RefObject<HTMLElement | null>, onSwipe: (direction: Direction) => void) => {
  const latest = useRef(onSwipe);
  latest.current = onSwipe;
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let from: { id: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      const own = e.target instanceof Element && e.target.closest('[data-no-advance], video, iframe, input, textarea');
      from = e.pointerType === 'mouse' || !e.isPrimary || own ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => {
      const began = from;
      from = null;
      const direction = began?.id === e.pointerId && swipeDirection(e.clientX - began.x, e.clientY - began.y);
      if (direction) latest.current(direction);
    };
    const cancel = () => (from = null);
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [area]);
};
