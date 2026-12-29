import React, { memo, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, CopyPlus, PersonStanding, Plus, Trash2 } from 'lucide-react';
import type { ParsedDeck } from '../../format';
import { themed } from '../../context';
import { Stage } from '../../view/Stage';
import { IconButton } from '../controls';
import { actionFor } from '../keys';
import type { Outline } from '../text/outline';
import { onStage } from './place';
import { clock, type TimePlan } from './time';

/** A slide in the theme its talk asks for. */
export const SlideStage = themed(Stage);

/** Drawn again only when this slide changes, and only once it has been in sight. */
const Thumb = memo<{ deck: ParsedDeck; scene: number; drawn: string; lookClass?: string }>(({ deck, scene, lookClass = '' }) => {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((all) => all.some((one) => one.isIntersecting) && setSeen(true), { rootMargin: '400px' });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <div className={`ski-thumb ${lookClass}`} ref={box} inert>
      {seen && scene >= 0 && <SlideStage deck={deck} step={{ scene, beat: deck.scenes[scene].beats.length - 1 }} />}
    </div>
  );
}, (a, b) => a.drawn === b.drawn && a.lookClass === b.lookClass);

export const nameOf = (title: string, i: number) => title || `Slide ${i + 1}`;

interface Props {
  deck: ParsedDeck;
  /** The names of who shows on each slide of the deck. */
  standing: string[][];
  lookClass?: string;
  outline: Outline;
  plan: TimePlan;
  at: number;
  onGo: (slide: number) => void;
  onAdd: () => void;
  onCopy: () => void;
  onRemove: () => void;
  onMove: (by: 1 | -1) => void;
  onWrite: () => void;
}

export const SlideList: React.FC<Props> = ({ deck, standing, lookClass, outline, plan, at, onGo, onAdd, onCopy, onRemove, onMove, onWrite }) => {
  const { slides } = outline;
  const list = useRef<HTMLOListElement>(null);
  const hasKeys = useRef(false);
  // One stop for Tab. The arrows move inside the list.
  useEffect(() => {
    const now = list.current?.querySelector<HTMLElement>('[aria-current]');
    now?.scrollIntoView({ block: 'nearest' });
    if (hasKeys.current) now?.focus({ preventScroll: true });
  }, [at, slides.length]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    const run = {
      nextSlide: () => at < slides.length - 1 && onGo(at + 1), previousSlide: () => at > 0 && onGo(at - 1),
      moveDown: () => at < slides.length - 1 && onMove(1), moveUp: () => at > 0 && onMove(-1), removeSlide: onRemove, editTitle: onWrite,
    }[actionFor(e, { typing: false, inList: true }) as string];
    if (!run) return;
    e.preventDefault();
    e.stopPropagation();
    run();
  };
  return (
    <nav className="ski-slides" aria-label="Slides">
      {deck.hidden && <p className="ski-slides-note"><PersonStanding aria-hidden="true" />All mascots are hidden</p>}
      <ol ref={list} onKeyDown={onKeyDown} onFocus={() => (hasKeys.current = true)} onBlur={() => (hasKeys.current = false)}>
        {slides.map((slide, i) => {
          const shown = onStage(deck, outline, { slide: i, step: 0 });
          const scene = shown ? deck.scenes[shown.scene] : null;
          const steps = slide.steps.length;
          return (
            <li key={i} data-current={i === at || undefined}>
              <i aria-hidden="true">{i + 1}</i>
              {/* Beside the button, not in it: a slide can hold buttons of its own. */}
              <Thumb deck={deck} lookClass={lookClass} scene={shown?.scene ?? -1} drawn={scene ? JSON.stringify([deck.theme, deck.character, shown!.scene, scene.title, scene.standing, scene.beats.map((beat) => [beat.cues, beat.each, beat.says, beat.blocks])]) : ''} />
              <button type="button" tabIndex={i === at ? 0 : -1} aria-current={i === at ? 'true' : undefined} onClick={() => onGo(i)}>
                <b><span className="ski-hidden">{i + 1}. </span>{nameOf(slide.title, i)}</b>
                <small>{[plan.slides[i] !== null && `${slide.time ? '' : '≈ '}${clock(plan.slides[i]!)}`, steps > 1 && `${steps} steps`, !scene && 'empty, so it is skipped'].filter(Boolean).join(' · ')}</small>
                {shown && standing[shown.scene].length > 0 && <span className="ski-stands"><PersonStanding aria-hidden="true" /><span className="ski-hidden">Mascot: </span>{standing[shown.scene].join(' + ')}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="ski-slides-tools">
        <button type="button" className="ski-button" onClick={onAdd}><Plus />Slide</button>
        <IconButton name="Move slide up" onClick={() => onMove(-1)} disabled={at <= 0}><ArrowUp /></IconButton>
        <IconButton name="Move slide down" onClick={() => onMove(1)} disabled={at >= slides.length - 1}><ArrowDown /></IconButton>
        <IconButton name="Copy slide" onClick={onCopy} disabled={!slides.length}><CopyPlus /></IconButton>
        <IconButton name="Delete slide" title="Delete slide. Undo brings it back" onClick={onRemove} disabled={!slides.length}><Trash2 /></IconButton>
      </div>
    </nav>
  );
};
