import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { themed } from '../context';
import type { ParsedDeck } from '../format/types';
import { deckSteps, isInteractive, stepFromHash } from '../deck/steps';
import { stepKey, useDeckSync } from '../deck/useDeckSync';
import { Stage } from '../view/Stage';

export interface AudienceWindowProps {
  deck: ParsedDeck;
  /** The same id keeps this window and the presenter's in step. */
  id: string;
  /** Address of the presenter window. */
  presenterUrl: string;
  onLeave: () => void;
}

/** Fills the window with the stage: what an audience or a screen recorder sees. */
export const AudienceWindow: React.FC<AudienceWindowProps> = themed(({ deck, id, presenterUrl, onLeave }) => {
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const { index, go, move } = useDeckSync(id, steps.length, Math.max(0, stepFromHash(deck, window.location.hash)));
  const [hint, setHint] = useState(true);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The help strip and the pointer show while the mouse moves, then get out of
  // the shot. Any key hides them at once.
  const wake = useCallback(() => {
    setHint(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setHint(false), 2500);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const openPresenter = useCallback(() => {
    const opened = window.open(presenterUrl, `presenter-${id}`, 'popup,width=1100,height=760');
    setPopupBlocked(!opened);
    if (!opened) setHint(true);
  }, [id, presenterUrl]);
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const by = stepKey(e);
      if (!by && !['home', 'end', 'p', 'f', 'escape'].includes(key)) return;
      if (isInteractive(e.target) && (e.key === 'Enter' || e.key === ' ')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (key !== 'p') setHint(false);
      if (by) move(by);
      else if (key === 'home') go(0);
      else if (key === 'end') go(steps.length - 1);
      else if (key === 'p') openPresenter();
      else if (key === 'f') toggleFullscreen();
      else if (!document.fullscreenElement) onLeave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, move, onLeave, openPresenter, steps.length, toggleFullscreen]);

  return (
    <div
      className="ski ski-window"
      style={{ cursor: hint ? 'default' : 'none' }}
      onMouseMove={wake}
      onClick={(e) => !isInteractive(e.target) && move(1)}
    >
      <Stage deck={deck} step={steps[index]} audience />
      {hint && (
        <div data-no-advance className="ski-hint">
          <span>→ next</span>
          <span>← back</span>
          <button type="button" onClick={openPresenter}>P presenter window</button>
          <button type="button" onClick={toggleFullscreen}>F full screen</button>
          <button type="button" onClick={onLeave}>Esc leave</button>
          {popupBlocked && <span className="ski-warning">The browser blocked the window. Allow pop-ups, then press P.</span>}
        </div>
      )}
    </div>
  );
});
