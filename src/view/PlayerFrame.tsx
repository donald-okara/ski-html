import React, { useLayoutEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ParsedDeck } from '../format/types';
import { accent, useSki, themed } from '../context';
import { isInteractive, type Step } from '../deck/steps';
import { Bubble } from './Bubble';
import { CharacterSpot, PairSpot, speechIn, usePlaced } from './CharacterSpot';
import { Safely } from './Safely';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import { SceneContent } from './SceneContent';

interface PlayerFrameProps {
  deck: ParsedDeck;
  steps: Step[];
  index: number;
  onGo: (index: number) => void;
  showProblems?: boolean;
  className?: string;
}

const SWIPE = 48;

/** The board a reader sees: one scene, the character beside it, controls below. */
export const PlayerFrame: React.FC<PlayerFrameProps> = themed(({ deck, steps, index, onGo, showProblems, className = '' }) => {
  const step = steps[index];
  const scene = deck.scenes[step.scene];
  const { theme } = useSki();
  const beat = scene.beats[step.beat];
  const placedOn = usePlaced();
  const placed = placedOn(scene);
  const two = placed.length > 1;
  // The place beside the words stays from scene to scene, but not on one that the writer switched off.
  const kept = !scene.standing && theme.character && deck.scenes.some((s) => !s.standing && placedOn(s).length > 0) ? { character: theme.character, side: 'right' as const } : undefined;
  const one = two ? undefined : placed[0] ?? kept;
  const speech = speechIn(placed, beat);
  const talks = deck.scenes.some((s) => s.beats.some((b) => b.says));
  const spot = { beat, speech, step: step.beat };
  const tone = accent(theme, step.scene);
  const Frame = theme.parts?.Frame;
  const last = steps.length - 1;
  const reduced = usePrefersReducedMotion();

  const scroller = useRef<HTMLDivElement>(null);
  const previous = useRef(step);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // A new scene starts at its top; a new beat scrolls into view if it needs to.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const before = previous.current;
    previous.current = step;
    if (before.scene !== step.scene) {
      el.scrollTop = 0;
    } else if (step.beat > before.beat) {
      const beats = el.querySelectorAll<HTMLElement>('.ski-beat');
      const added = beats[step.beat];
      if (added && added.offsetTop + added.offsetHeight > el.scrollTop + el.clientHeight) {
        el.scrollTo({ top: added.offsetTop - 16, behavior: reduced ? 'auto' : 'smooth' });
      }
    }
  }, [step, reduced]);

  const onClick = (e: React.MouseEvent) => {
    if (isInteractive(e.target) || window.getSelection()?.toString()) return;
    if (index < last) onGo(index + 1);
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const next = index + (dx < 0 ? 1 : -1);
    if (next >= 0 && next <= last) onGo(next);
  };

  return (
    <div className={`ski ski-frame ${className}`} onClick={onClick}>
      {Frame && <Safely><Frame /></Safely>}
      <div
        className={`ski-board${one?.side === 'left' ? ' ski-board-left' : ''}`}
        onTouchStart={(e) => {
          // Code and tables scroll sideways themselves.
          const sideways = e.target instanceof Element && e.target.closest('pre, table, [data-no-advance]');
          touch.current = sideways || e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={onTouchEnd}
      >
        <div ref={scroller} className="ski-scroller" aria-live="polite">
          <div key={step.scene} className={`ski-scene ${tone.className}`} style={tone.style}>
            <p className="ski-hidden">Scene {step.scene + 1} of {deck.scenes.length}</p>
            <SceneContent scene={scene} beatIndex={step.beat} showProblems={showProblems} />
          </div>
        </div>
        {one && <CharacterSpot placed={one} className="ski-character-side" bubble={talks && <Bubble speech={speech} />} {...spot} />}
      </div>
      {two && <PairSpot placed={placed} className="ski-frame-pair" {...spot} />}
      {/* On a phone the character is in the bar below, so what they say goes above it. */}
      {one && talks && <div className="ski-say-bar"><Bubble speech={speech} /></div>}

      <div className="ski-controls" data-no-advance>
        <button type="button" className="ski-nav" onClick={() => onGo(index - 1)} disabled={index === 0} aria-label="Back">
          <ArrowLeft />
        </button>
        {one && <CharacterSpot placed={one} className="ski-character-bar" small {...spot} />}
        <nav className="ski-progress" aria-label="Scenes">
          <div className="ski-progress-text">Scene {step.scene + 1} of {deck.scenes.length}</div>
          <div className="ski-progress-track">
            {deck.scenes.map((s, i) => {
              const done = i < step.scene ? 1 : i > step.scene ? 0 : (step.beat + 1) / s.beats.length;
              return (
                <button
                  key={s.slug}
                  {...accent(theme, i)}
                  type="button"
                  onClick={() => onGo(steps.findIndex((x) => x.scene === i))}
                  aria-label={`Scene ${i + 1}${s.title ? `: ${s.title}` : ''}`}
                  aria-current={i === step.scene ? 'step' : undefined}
                  title={s.title || `Scene ${i + 1}`}
                >
                  <span><i style={{ transform: `scaleX(${done})` }} /></span>
                </button>
              );
            })}
          </div>
        </nav>
        <button type="button" className="ski-nav ski-nav-next" onClick={() => onGo(index + 1)} disabled={index === last} aria-label="Next">
          <ArrowRight />
        </button>
      </div>
    </div>
  );
});
