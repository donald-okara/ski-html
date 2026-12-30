import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Minimize, Moon, PenLine, Sun, SquareArrowOutUpRight } from 'lucide-react';
import { Together } from '../compose/together';
import { themed } from '../context';
import type { ParsedDeck } from '../format';
import { deckSteps, isInteractive, stepFromHash } from '../deck/steps';
import { Stage } from '../view/Stage';
import type { Action } from './keys';
import { useSwipe } from './swipe';
import { undo, zoomBy } from './talkState';
import { addMinute } from './timer';
import { useOtherWindow } from './useOtherWindow';
import { useScheme } from './useScheme';
import { useTalk } from './useTalk';
import { useTalkKeys } from './useTalkKeys';
import { Whiteboard } from './Whiteboard';

export interface TalkWindowProps {
  deck: ParsedDeck;
  /** The same id keeps the two windows together, and finds a talk again after a reload. */
  id: string;
  title: string;
  /** The address of the other window. */
  otherUrl: string;
  /** True when there is no room for the other window, so it isn't opened or missed. */
  alone?: boolean;
}

/** The audience's window: the slide, and the whiteboard when it is open. Never notes, the clock or help. */
export const TalkSlides: React.FC<TalkWindowProps> = themed(({ deck, id, otherUrl }) => {
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const { state, latest, change, go, by } = useTalk(id, steps.length, 'slides');
  const { dark, toggle: toggleDark } = useScheme('slides', state, change);
  const { win, opened } = useOtherWindow(id, 'slides');
  const together = useMemo(() => ({ me: 'slides' as const, other: win }), [win]);
  const [awake, setAwake] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [full, setFull] = useState(false);
  const all = useRef<HTMLDivElement>(null);
  const sleep = useRef<ReturnType<typeof setTimeout>>(undefined);
  const planned = deck.time === undefined ? undefined : deck.time * 1000;

  // The bar and the pointer show while the mouse moves, then get out of the way.
  const wake = useCallback(() => {
    setAwake(true);
    clearTimeout(sleep.current);
    sleep.current = setTimeout(() => setAwake(false), 2500);
  }, []);
  useEffect(() => () => clearTimeout(sleep.current), []);
  useEffect(() => {
    const follow = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', follow);
    // A link can point at a slide: "?slides#its-title".
    const linked = stepFromHash(deck, window.location.hash);
    if (linked >= 0) go(linked);
    return () => document.removeEventListener('fullscreenchange', follow);
  }, [deck, go]);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  const toggleBoard = () => change({ blank: false, board: { open: !latest.current.board.open } });
  const run = (action: Action) => {
    const now = latest.current;
    if (action !== 'toolbar') setAwake(false);
    switch (action) {
      case 'next': return by(1);
      case 'previous': return by(-1);
      case 'first': return go(0);
      case 'last': return go(steps.length - 1);
      case 'blank': return change({ blank: !now.blank });
      case 'board': return toggleBoard();
      case 'undo': return now.board.open ? change(undo(now)) : undefined;
      case 'theme': return toggleDark?.();
      case 'fullscreen': return toggleFull();
      case 'toolbar': return setPinned(!pinned);
      case 'openPresenter': return opened(window.open(otherUrl, `ski-presenter-${id}`, 'popup,width=1280,height=800'));
      case 'longer': return change({ timer: addMinute(now.timer, 1, planned, Date.now()) });
      case 'shorter': return change({ timer: addMinute(now.timer, -1, planned, Date.now()) });
      case 'zoomIn': return change({ zoom: zoomBy(now.zoom, 1) });
      case 'zoomOut': return change({ zoom: zoomBy(now.zoom, -1) });
      case 'zoomReset': return change({ zoom: 1 });
      case 'dismiss':
        setPinned(false);
        if (now.blank || now.board.open) change({ blank: false, board: { open: false } });
    }
  };
  useTalkKeys('slides', run);
  useSwipe(all, (direction) => {
    if (latest.current.board.open) return;
    if (direction === 'left') by(1);
    else if (direction === 'right') by(-1);
    else if (direction === 'down') setPinned(true);
    else setPinned(false);
  });

  const step = steps[state.index];
  const { title } = deck.scenes[step.scene];
  const bar = awake || pinned;
  return (
    <div
      ref={all}
      className="ski ski-talk-slides"
      style={{ cursor: bar || state.board.open ? 'default' : 'none' }}
      onPointerMove={(e) => e.pointerType === 'mouse' && wake()}
      onClick={(e) => !state.board.open && !isInteractive(e.target) && by(1)}
    >
      <Together value={together}><Stage deck={deck} step={step} audience textZoom={state.zoom} /></Together>
      {state.board.open && <div className="ski-talk-cover"><Whiteboard state={state} change={change} windowDark={dark} /></div>}
      {state.blank && <div className="ski-talk-blank" />}
      {bar && !state.board.open && (
        <div className="ski-talk-bar" data-no-advance>
          <span>{step.scene + 1} / {deck.scenes.length}{title && ` · ${title}`}</span>
          <button type="button" onClick={toggleBoard}><PenLine />Whiteboard</button>
          {toggleDark && <button type="button" onClick={toggleDark}>{dark ? <Sun /> : <Moon />}{dark ? 'Light look' : 'Dark look'}</button>}
          <button type="button" onClick={toggleFull}>{full ? <Minimize /> : <Maximize />}{full ? 'Leave full screen' : 'Full screen'}</button>
          <button type="button" onClick={() => run('openPresenter')}><SquareArrowOutUpRight />Presenter</button>
        </div>
      )}
    </div>
  );
});
