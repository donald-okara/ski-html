import React, { useEffect, useImperativeHandle, useRef } from 'react';

export interface Dot {
  down: (x: number, y: number) => void;
  move: (x: number, y: number) => void;
  up: () => void;
}
/** A quick tap would be gone before anyone looked. */
const STAY = 220;

/** Shows the audience where the speaker presses in the presenter window. It draws past React, to keep up with a finger. */
export const TouchDot: React.FC<{ ref: React.Ref<Dot> }> = ({ ref }) => {
  const el = useRef<HTMLElement>(null);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const since = useRef(0);
  useImperativeHandle(ref, () => {
    const put = (x: number, y: number) => {
      if (el.current) Object.assign(el.current.style, { left: `${x * 100}%`, top: `${y * 100}%` });
    };
    return {
      down: (x, y) => {
        clearTimeout(leaving.current);
        since.current = performance.now();
        put(x, y);
        if (el.current) el.current.dataset.down = '';
      },
      move: (x, y) => {
        // It then stays where the press began.
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) put(x, y);
      },
      up: () => {
        clearTimeout(leaving.current);
        leaving.current = setTimeout(() => { delete el.current?.dataset.down; }, Math.max(0, STAY - (performance.now() - since.current)));
      },
    };
  }, []);
  useEffect(() => () => clearTimeout(leaving.current), []);
  return <i ref={el} className="ski-dot" aria-hidden="true" />;
};
