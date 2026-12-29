import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { themed } from '../context';
import type { ParsedDeck } from '../format/types';
import { useDemoKeyboard } from '../compose/useDemoKeyboard';
import { deckSteps, isInteractive } from '../deck/steps';
import { stepKey, useDeckSync } from '../deck/useDeckSync';
import { Notes } from '../view/Notes';
import { Stage } from '../view/Stage';

const clock = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

const useTimer = () => {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [banked, setBanked] = useState(0);
  const [, tick] = useState(0);
  const used = useRef(false);
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, [startedAt]);
  const start = () => {
    used.current = true;
    setStartedAt((at) => at ?? Date.now());
  };
  const pause = () => {
    if (startedAt !== null) setBanked(banked + Date.now() - startedAt);
    setStartedAt(null);
  };
  return {
    text: clock(banked + (startedAt === null ? 0 : Date.now() - startedAt)),
    running: startedAt !== null,
    toggle: () => (startedAt === null ? start() : pause()),
    startOnce: () => {
      if (!used.current) start();
    },
    reset: () => {
      used.current = false;
      setStartedAt(null);
      setBanked(0);
    },
  };
};

export interface PresenterWindowProps {
  deck: ParsedDeck;
  /** The same id keeps this window and the audience's in step. */
  id: string;
  title: string;
}

/** The script, the timer and the next step. */
export const PresenterWindow: React.FC<PresenterWindowProps> = themed(({ deck, id, title }) => {
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const { index, move, connected } = useDeckSync(id, steps.length);
  const timer = useTimer();
  const demoHasKeys = useDemoKeyboard();
  const step = steps[index];
  const next = steps[index + 1];
  const scene = deck.scenes[step.scene];
  const script = scene.beats[step.beat].script;
  const scriptBox = useRef<HTMLDivElement>(null);

  // The timer starts with the first move, whichever window makes it. The first
  // change is only this window catching up with the recording.
  const seen = useRef(index);
  const caughtUp = useRef(false);
  const timerRef = useRef(timer);
  timerRef.current = timer;
  useEffect(() => {
    if (connected && !caughtUp.current) {
      caughtUp.current = true;
      seen.current = index;
      return;
    }
    if (index !== seen.current) timerRef.current.startOnce();
    seen.current = index;
  }, [index, connected]);
  useEffect(() => {
    scriptBox.current?.scrollTo({ top: 0 });
  }, [index]);

  const moveRef = useRef(move);
  moveRef.current = move;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const by = stepKey(e);
      const key = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey || e.altKey || (!by && key !== 't' && key !== 'r')) return;
      if (isInteractive(e.target) && (e.key === 'Enter' || e.key === ' ')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (by) moveRef.current(by);
      else if (key === 't') timerRef.current.toggle();
      else timerRef.current.reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="ski ski-presenter">
      <header className="ski-presenter-head">
        <div className="ski-presenter-title">
          <h1>{title}</h1>
          <p role="status">{connected ? 'In step with the recording window' : 'Waiting for the recording window'}</p>
          {demoHasKeys && <p className="ski-warning" role="status">The demo has the keyboard. Esc in that window gives it back; Page Up and Page Down still move.</p>}
        </div>
        <div className="ski-presenter-clock">
          <span role="timer">{timer.text}</span>
          <button type="button" onClick={timer.toggle} title="T">
            {timer.running ? <Pause /> : <Play />}{timer.running ? 'Pause' : 'Start'}
          </button>
          <button type="button" onClick={timer.reset} title="R"><RotateCcw />Reset</button>
        </div>
      </header>
      <div className="ski-presenter-body">
        <section className="ski-presenter-script">
          <h2>
            Scene {step.scene + 1} of {deck.scenes.length}{scene.title && `: ${scene.title}`} · step {step.beat + 1} of {scene.beats.length}
          </h2>
          <div ref={scriptBox} className="ski-presenter-words">
            {script ? <Notes notes={script} /> : <span className="ski-quiet">No script for this step.</span>}
          </div>
          <div className="ski-presenter-moves">
            <button type="button" onClick={() => move(-1)} disabled={index === 0}><ArrowLeft />Back</button>
            <button type="button" className="ski-presenter-next" onClick={() => move(1)} disabled={!next}>Next<ArrowRight /></button>
          </div>
        </section>
        <section className="ski-presenter-previews">
          <div>
            <h2>On screen</h2>
            <div className="ski-presenter-now"><Stage deck={deck} step={step} /></div>
          </div>
          <div>
            <h2>Next</h2>
            {next ? (
              <div><Stage deck={deck} step={next} /></div>
            ) : (
              <p>This is the last step.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
});
