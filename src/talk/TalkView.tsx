import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Maximize, Minimize, Moon, Sun } from 'lucide-react';
import { themed, useSki } from '../context';
import { deckSteps, isInteractive, stepFromHash } from '../deck/steps';
import type { ParsedDeck } from '../format';
import type { Theme } from '../theme';
import { Stage } from '../view/Stage';
import type { Action } from './keys';
import { useSwipe } from './swipe';
import { schemeOf, wearScheme } from './useScheme';
import { useTalkKeys } from './useTalkKeys';

export interface BackLink {
  href: string;
  label: string;
}

const LOOK = 'ski-view-dark';

/** The look someone chose before, or the one their device asks for. */
export const firstLook = (theme: Theme): boolean => {
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem(LOOK);
  } catch {
    // Switched off. The device still says.
  }
  return schemeOf(theme, chosen === null ? window.matchMedia('(prefers-color-scheme: dark)').matches : chosen === '1').dark;
};

/** A talk for someone reading it alone: the slides, and nothing that belongs to the speaker. */
export const TalkView: React.FC<{ deck: ParsedDeck; title: string; back?: BackLink; startsDark: boolean }> = themed(({ deck, title, back, startsDark }) => {
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const { theme } = useSki();
  const [index, setIndex] = useState(() => Math.max(0, stepFromHash(deck, window.location.hash)));
  const [wantsDark, setDark] = useState(startsDark);
  const [full, setFull] = useState(false);
  const [awake, setAwake] = useState(true);
  const slide = useRef<HTMLDivElement>(null);
  const { can, dark } = schemeOf(theme, wantsDark);
  useLayoutEffect(() => wearScheme(theme, dark), [theme, dark]);

  const go = useCallback((to: number) => setIndex(Math.max(0, Math.min(steps.length - 1, to))), [steps.length]);
  const step = steps[index];
  const scene = deck.scenes[step.scene];

  // The address follows the slide, so a link can point at it.
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return void (moved.current = true);
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, '', `${pathname}${search}${step.scene ? `#${scene.slug}` : ''}`);
  }, [step.scene, scene.slug]);
  useEffect(() => {
    const follow = () => {
      const linked = stepFromHash(deck, window.location.hash);
      if (linked >= 0) go(linked);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [deck, go]);

  // Full screen is for the slide, so the bar leaves after a moment without the mouse.
  useEffect(() => {
    const follow = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', follow);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, []);
  useEffect(() => {
    if (!full) return setAwake(true);
    let sleep = setTimeout(() => setAwake(false), 2500);
    const wake = () => {
      setAwake(true);
      clearTimeout(sleep);
      sleep = setTimeout(() => setAwake(false), 2500);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('focusin', wake);
    return () => {
      clearTimeout(sleep);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('focusin', wake);
    };
  }, [full]);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  const toggleDark = () => {
    setDark(!dark);
    try {
      localStorage.setItem(LOOK, dark ? '0' : '1');
    } catch {
      // It then lasts until the page closes.
    }
  };
  useTalkKeys('slides', (action: Action) => {
    if (action === 'next') go(index + 1);
    else if (action === 'previous') go(index - 1);
    else if (action === 'first') go(0);
    else if (action === 'last') go(steps.length - 1);
    else if (action === 'fullscreen') toggleFull();
    else if (action === 'theme' && can) toggleDark();
  });
  useSwipe(slide, (direction) => {
    if (direction === 'left') go(index + 1);
    else if (direction === 'right') go(index - 1);
  });

  return (
    <main className="ski ski-view" data-full={full || undefined} style={{ cursor: awake ? undefined : 'none' }}>
      <header>
        {back && <a href={back.href}><ArrowLeft />{back.label}</a>}
        <h1>{title}</h1>
      </header>
      <div ref={slide} className="ski-view-slide" onClick={(e) => !isInteractive(e.target) && go(index + 1)}>
        <Stage deck={deck} step={step} audience />
      </div>
      <nav aria-label="Slides" data-asleep={!awake || undefined}>
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0}><ArrowLeft /><span>Back</span></button>
        <p role="status">{step.scene + 1} of {deck.scenes.length}</p>
        <button type="button" className="ski-view-next" onClick={() => go(index + 1)} disabled={index === steps.length - 1}><span>Next</span><ArrowRight /></button>
        {can && <button type="button" onClick={toggleDark} title={`${dark ? 'Light' : 'Dark'} look (D)`} aria-label={dark ? 'Light look' : 'Dark look'}>{dark ? <Sun /> : <Moon />}</button>}
        {document.fullscreenEnabled && <button type="button" onClick={toggleFull} title="Full screen (F)" aria-label={full ? 'Leave full screen' : 'Full screen'}>{full ? <Minimize /> : <Maximize />}</button>}
      </nav>
    </main>
  );
});
