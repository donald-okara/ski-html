import React, { useEffect, useRef, useState } from 'react';
import type { NotePart } from '../format/noteParts';
import { Notes } from '../view/Notes';
import { usePrefersReducedMotion } from '../view/usePrefersReducedMotion';

const COLOURS = 6;
const FAR = 0.3;

interface FlashcardsProps {
  cards: NotePart[][];
  /** The card the current step begins with. */
  start: number;
}

/** The slide's notes as index cards. Swipe or drag one away to see the next. */
export const Flashcards: React.FC<FlashcardsProps> = ({ cards, start }) => {
  const [at, setAt] = useState(start);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const from = useRef<{ x: number; y: number; width: number } | null>(null);
  const reduced = usePrefersReducedMotion();

  // The next step of the slide brings its own cards.
  const was = useRef(start);
  useEffect(() => {
    if (start !== was.current) setAt((now) => (start > was.current ? Math.max(now, start) : start));
    was.current = start;
  }, [start]);

  const next = () => {
    setLeaving(false);
    setDrag({ x: 0, y: 0 });
    setAt((now) => Math.min(cards.length, now + 1));
  };
  const flight = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(flight.current), []);
  const throwAway = (x: number, y: number) => {
    if (reduced) return next();
    setLeaving(true);
    setDrag({ x: x * 4, y: y * 4 });
    clearTimeout(flight.current);
    flight.current = setTimeout(next, 220);
  };
  const letGo = () => {
    const began = from.current;
    from.current = null;
    setHeld(false);
    if (!began) return;
    if (Math.hypot(drag.x, drag.y) > began.width * FAR) throwAway(drag.x, drag.y);
    else setDrag({ x: 0, y: 0 });
  };

  return (
    <section className="ski-cards" aria-label="Flashcards" data-no-advance>
      {cards.length === 0 ? (
        <div className="ski-card ski-card-0"><p>No flashcards on this slide</p></div>
      ) : at >= cards.length ? (
        <div className="ski-card ski-card-0">
          <p>All cards revealed</p>
          <footer><button type="button" onClick={() => setAt(0)}>Start over</button></footer>
        </div>
      ) : (
        [2, 1, 0].filter((behind) => at + behind < cards.length).map((behind) => {
          const card = at + behind;
          const top = behind === 0;
          return (
            <div
              key={card}
              className={`ski-card ski-card-${card % COLOURS} ${top && !held ? 'ski-card-free' : ''}`}
              aria-hidden={!top}
              style={{
                transform: top ? `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 25}deg)` : `translate(${behind * 2.5}%, ${behind * -3}%) rotate(${behind * 1.5}deg)`,
                opacity: top && leaving ? 0 : 1,
              }}
              {...(top && {
                onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
                  if (leaving || e.button !== 0 || (e.target as Element).closest('button')) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  from.current = { x: e.clientX, y: e.clientY, width: e.currentTarget.offsetWidth };
                  setHeld(true);
                },
                onPointerMove: (e: React.PointerEvent) => from.current && setDrag({ x: e.clientX - from.current.x, y: e.clientY - from.current.y }),
                onPointerUp: letGo,
                onPointerCancel: letGo,
              })}
            >
              <p><Notes notes={cards[card]} /></p>
              {top && (
                <footer>
                  <span>{card + 1} / {cards.length}</span>
                  <span>Swipe the card away</span>
                  <button type="button" onClick={() => throwAway(120, 0)}>Next card</button>
                </footer>
              )}
            </div>
          );
        })
      )}
    </section>
  );
};
