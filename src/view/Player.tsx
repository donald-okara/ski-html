import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ParsedDeck } from '../format/types';
import { useSki, themed } from '../context';
import { deckSteps, isInteractive, stepFromHash } from '../deck/steps';
import { PlayerFrame } from './PlayerFrame';

// The reader's player. The board sticks to the screen inside a tall section, so
// ordinary scrolling moves through the steps and never gets trapped. Keys,
// clicks and swipes simply scroll to the right place; scroll position is the
// only source of truth.

const headerHeight = () => document.querySelector('header')?.offsetHeight ?? 0;

export const Player: React.FC<{ deck: ParsedDeck }> = themed(({ deck }) => {
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const { noun } = useSki();
  const track = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(() => Math.max(0, stepFromHash(deck, window.location.hash)));
  const [top, setTop] = useState(headerHeight);
  const [stepSize, setStepSize] = useState(400);
  const moved = useRef(false);
  const current = Math.min(index, steps.length - 1);

  const offset = useCallback(() => {
    const el = track.current;
    return el ? headerHeight() + 12 - el.getBoundingClientRect().top : 0;
  }, []);

  const go = useCallback(
    (next: number) => {
      const el = track.current;
      if (!el) return;
      const target = Math.max(0, Math.min(steps.length - 1, next));
      moved.current = true;
      setIndex(target);
      const distance = target * stepSize + (target ? stepSize / 2 : 1) - offset();
      window.scrollBy({ top: distance, behavior: 'instant' });
    },
    [offset, stepSize, steps.length]
  );

  // Measure the header and the board; both change with the screen size.
  useLayoutEffect(() => {
    const measure = () => {
      setTop(headerHeight());
      setStepSize(Math.max(240, window.innerHeight * 0.55));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Open at the linked scene, and follow later changes to the link.
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const follow = () => {
      const linked = stepFromHash(deck, window.location.hash);
      if (linked >= 0) goRef.current(linked);
    };
    // One frame later, once the page has its final height.
    const frame = requestAnimationFrame(follow);
    window.addEventListener('hashchange', follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', follow);
    };
  }, [deck]);

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = Math.max(0, Math.min(steps.length - 1, Math.floor(offset() / stepSize)));
        setIndex((now) => {
          if (now !== next) moved.current = true;
          return next;
        });
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [offset, stepSize, steps.length]);

  // Keep the address on the current scene, without filling up the back button.
  const sceneIndex = steps[current].scene;
  useEffect(() => {
    if (!moved.current) return;
    const hash = sceneIndex === 0 ? '' : `#${deck.scenes[sceneIndex].slug}`;
    if (window.location.hash === hash) return;
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search + hash);
  }, [deck, sceneIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const arrow = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      const page = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0;
      const direction = arrow || page;
      if (!direction) return;
      // Arrow keys work with a button focused; space there means "press it".
      if (isInteractive(e.target) && !(arrow && e.target instanceof Element && e.target.closest('.ski-controls'))) return;
      const el = track.current;
      if (!el) return;
      const at = offset();
      const box = el.getBoundingClientRect();
      const pinned = at > -8 && box.bottom > window.innerHeight * 0.6;
      if (!pinned) {
        // From the title, the first press brings the board into place.
        if (arrow > 0 && box.top > 0) {
          e.preventDefault();
          go(0);
        } else if (arrow < 0 && box.bottom < window.innerHeight) {
          e.preventDefault();
          go(steps.length - 1);
        }
        return;
      }
      const next = current + direction;
      if (next < 0 || next >= steps.length) return; // let the page scroll on
      e.preventDefault();
      go(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, go, offset, steps.length]);

  return (
    <section
      ref={track}
      aria-label={noun[0].toUpperCase() + noun.slice(1)}
      style={{ '--ski-top': `${top + 12}px` } as React.CSSProperties}
    >
      <PlayerFrame deck={deck} steps={steps} index={current} onGo={go} className="ski-frame-page" />
      {/* The room the board sticks for. Must be an element: padding does not count. */}
      <div aria-hidden="true" style={{ height: steps.length * stepSize }} />
    </section>
  );
});
