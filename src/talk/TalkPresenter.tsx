import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, GalleryHorizontal, Keyboard, Layers, List, Minus, Moon, NotebookText, Pause, PenLine, Play, Plus, Presentation, RotateCcw, ScreenShareOff, Sun,
} from 'lucide-react';
import { Together } from '../compose/together';
import { useDemoKeyboard } from '../compose/useDemoKeyboard';
import { themed, useSki } from '../context';
import { deckSteps } from '../deck/steps';
import type { ParsedDeck, Scene } from '../format';
import { Notes } from '../view/Notes';
import { Stage } from '../view/Stage';
import { slideCards } from './cards';
import { Flashcards } from './Flashcards';
import { SHORTCUTS, type Action } from './keys';
import { pace, planSteps } from './plan';
import { useSwipe } from './swipe';
import type { TalkWindowProps } from './TalkSlides';
import { startOver, switchScheme, undo, zoomBy } from './talkState';
import { addMinute, clockText, elapsed, mood, toggle, totalTime } from './timer';
import { useOtherWindow } from './useOtherWindow';
import { schemeOf, useScheme } from './useScheme';
import { store, useTalk } from './useTalk';
import { useTalkKeys } from './useTalkKeys';
import { Whiteboard } from './Whiteboard';

/** What this window remembers for next time. */
interface Layout {
  /** The notes and the flashcards take turns, as they say the same thing. */
  notes: 'notes' | 'cards' | null;
  previews: boolean;
  notesSize: number;
}
const LAYOUT = 'ski-presenter';
const usual: Layout = { notes: 'notes', previews: true, notesSize: 1.5 };
const readLayout = (): Layout => {
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT) ?? '{}') as Partial<Layout>;
    return {
      notes: saved.notes === 'cards' || saved.notes === null ? saved.notes : 'notes',
      previews: saved.previews !== false,
      notesSize: Number.isFinite(saved.notesSize) ? resize(saved.notesSize!, 0) : usual.notesSize,
    };
  } catch {
    return usual;
  }
};
const resize = (size: number, by: number) => Math.max(1, Math.min(3.5, size + by * 0.25));

const nameOf = (scene: Scene, i: number) => scene.title || `Slide ${i + 1}`;

/** The speaker's window: notes, clock, previews, contents and every control. */
export const TalkPresenter: React.FC<TalkWindowProps> = themed(({ deck, id, title, otherUrl, alone = false }) => {
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const firsts = useMemo(() => deck.scenes.map((_, i) => steps.findIndex((step) => step.scene === i)), [deck, steps]);
  const { state, latest, change, go, by, other, swapDemo } = useTalk(id, steps.length, 'presenter');
  const { dark, toggle: toggleDark } = useScheme('presenter', state, change);
  const { dark: slidesDark } = schemeOf(useSki().theme, state.dark.slides);
  const { win, opened } = useOtherWindow(id, 'presenter');
  const demoHasKeys = useDemoKeyboard();
  /** How many demos here have the keyboard, and how many can only be a still picture. */
  const [holding, setHolding] = useState(0);
  const [stills, setStills] = useState(0);
  const slidesWindow = other.open ? win : null;
  const together = useMemo(() => ({
    me: 'presenter' as const, other: slidesWindow,
    onKeys: (held: boolean) => setHolding((n) => n + (held ? 1 : -1)),
    onStill: (still: boolean) => setStills((n) => Math.max(0, n + (still ? 1 : -1))),
  }), [slidesWindow]);
  const [layout, setLayout] = useState(readLayout);
  const [panel, setPanel] = useState<'contents' | 'shortcuts' | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [sure, setSure] = useState(false);
  const [fit, setFit] = useState(1);
  const [now, setNow] = useState(() => Date.now());

  const arrange = (what: Partial<Layout>) => {
    const next = { ...layout, ...what };
    setLayout(next);
    store(LAYOUT, JSON.stringify(next));
  };

  // ------------------------------------------------------- The other window
  const openSlides = () => {
    const slides = window.open(otherUrl, `ski-slides-${id}`, 'popup,width=1280,height=720');
    opened(slides);
    setBlocked(!slides);
  };
  const tried = useRef(false);
  useEffect(() => {
    if (alone || other.open === undefined || tried.current) return;
    tried.current = true;
    if (!other.open) openSlides();
  });

  // --------------------------------------------------------------- The clock
  const running = state.timer.startedAt !== null;
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [running, state.timer]);
  const planned = deck.time === undefined ? undefined : deck.time * 1000;
  const used = elapsed(state.timer, Math.max(now, state.timer.startedAt ?? 0));
  const total = totalTime(state.timer, planned);
  const plan = useMemo(() => (total === null ? null : planSteps(deck, total)), [deck, total]);
  const off = plan && used > 0 ? pace(plan, state.index, used) : null;
  const offText = off === null ? '' : Math.abs(off) < 1000 ? 'On time' : `${clockText(Math.abs(off))} ${off > 0 ? 'ahead' : 'behind'}`;

  // ---------------------------------------------------------------- Controls
  const showNotes = (what: 'notes' | 'cards') => {
    setPanel(null);
    arrange({ notes: layout.notes === what && !(panel && what === 'notes') ? null : what });
  };
  const run = (action: Action) => {
    const talk = latest.current;
    switch (action) {
      case 'next': return by(1);
      case 'previous': return by(-1);
      case 'first': return go(0);
      case 'last': return go(steps.length - 1);
      case 'blank': return change({ blank: !talk.blank });
      case 'board': return change({ blank: false, board: { open: !talk.board.open } });
      case 'undo': return talk.board.open ? change(undo(talk)) : undefined;
      case 'theme': return toggleDark?.();
      case 'timer': return change({ timer: toggle(talk.timer, Date.now()) });
      case 'longer': return change({ timer: addMinute(talk.timer, 1, planned, Date.now()) });
      case 'shorter': return change({ timer: addMinute(talk.timer, -1, planned, Date.now()) });
      case 'zoomIn': return change({ zoom: zoomBy(talk.zoom, 1) });
      case 'zoomOut': return change({ zoom: zoomBy(talk.zoom, -1) });
      case 'zoomReset': return change({ zoom: 1 });
      case 'contents':
      case 'shortcuts': return setPanel(panel === action ? null : action);
      case 'notes': return showNotes('notes');
      case 'flashcards': return showNotes('cards');
      case 'previews': return arrange({ previews: !layout.previews });
      case 'swapDemo': return swapDemo();
      case 'dismiss':
        // One thing at a time, so a slip never takes the notes with the whiteboard.
        if (talk.blank || talk.board.open) change({ blank: false, board: { open: false } });
        else if (panel) setPanel(null);
        else arrange({ notes: null, previews: false });
    }
  };
  useTalkKeys('presenter', run);
  const slide = useRef<HTMLDivElement>(null);
  useSwipe(slide, (direction) => {
    if (latest.current.board.open) return;
    if (direction === 'left') by(1);
    else if (direction === 'right') by(-1);
    else if (direction === 'up') run('previews');
  });

  // Asks once more, then forgets the question.
  useEffect(() => {
    if (!sure) return;
    const calm = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(calm);
  }, [sure]);
  const startAgain = () => {
    if (!sure) return setSure(true);
    setSure(false);
    change(startOver(state));
  };

  // --------------------------------------------------------------- The page
  const step = steps[state.index];
  const scene = deck.scenes[step.scene];
  const { cards, starts } = useMemo(() => slideCards(scene), [scene]);
  const script = scene.beats[step.beat].script;
  const words = useRef<HTMLDivElement>(null);
  useEffect(() => {
    words.current?.scrollTo({ top: 0 });
  }, [state.index]);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (panel === 'contents') list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }, [panel, step.scene]);

  const side = panel ?? (layout.notes === 'notes' ? 'notes' : null);
  const preview = (i: number, label: string, none: string) => {
    const there = deck.scenes[i];
    return (
      <div className="ski-talk-preview">
        {there ? (
          <button type="button" onClick={() => go(firsts[i])} aria-label={`${label}: ${nameOf(there, i)}`}>
            <div inert><Stage deck={deck} step={{ scene: i, beat: there.beats.length - 1 }} /></div>
            <span>{label}: {nameOf(there, i)}</span>
          </button>
        ) : <p>{none}</p>}
      </div>
    );
  };
  const tool = (action: Action, key: string, icon: React.ReactNode, text: string, on?: boolean, title = text) => (
    <button type="button" onClick={() => run(action)} aria-pressed={on} title={`${title} (${key})`}>{icon}<span>{text}</span><kbd>{key}</kbd></button>
  );

  return (
    <div className={`ski ski-talk ${layout.previews ? 'ski-talk-with-previews' : ''}`}>
      <header className="ski-talk-head">
        <div className="ski-talk-title">
          <h1>{title}</h1>
          <p>Your window. Don’t show this one.</p>
        </div>
        {toggleDark && (
          <button type="button" className="ski-talk-other" onClick={() => change(switchScheme(state, 'slides'))} title={`Make the audience’s window ${slidesDark ? 'light' : 'dark'}. This one stays as it is`}>
            <Presentation /><span>Slides: {slidesDark ? 'dark' : 'light'}</span>
          </button>
        )}
        <div className="ski-talk-clock" data-mood={mood(used, total)}>
          <button type="button" className="ski-talk-time" onClick={() => run('timer')} aria-label={running ? 'Pause the timer' : 'Start the timer'}>
            <span role="timer">{clockText(total === null ? used : total - used)}</span>
          </button>
          <p>
            <span>{total === null ? 'gone' : `left of ${clockText(total)}`}</span>
            <b data-behind={off !== null && off <= -1000}>{offText}</b>
          </p>
          <button type="button" onClick={() => run('timer')} title="Start or pause (S)">{running ? <Pause /> : <Play />}{running ? 'Pause' : used ? 'Resume' : 'Start'}</button>
          <button type="button" onClick={() => run('shorter')} aria-label="One minute less" title="One minute less ([)"><Minus />1</button>
          <button type="button" onClick={() => run('longer')} aria-label="One minute more" title="One minute more (])"><Plus />1</button>
        </div>
      </header>

      {other.open === false && !alone && (
        <div className="ski-talk-open" role="status">
          <p>{blocked ? 'The browser blocked the window for the audience.' : 'The window for the audience isn’t open.'}</p>
          <button type="button" onClick={openSlides}><Presentation />Open the slides</button>
        </div>
      )}
      {other.open && (holding > 0 || demoHasKeys || !other.full || state.blank) && (
        <p className="ski-talk-note" role="status">
          {holding > 0 ? 'The demo has the keyboard. Esc gives it back. Page Up and Page Down still move.'
            : demoHasKeys ? 'The demo has the keyboard. Esc in that window gives it back. Page Up and Page Down still move.'
            : state.blank ? 'The audience sees a blank screen. Press B to show the slide.'
              : 'The slides aren’t full screen. Drag that window to the projector, click it, and press F.'}
        </p>
      )}

      {stills > 0 && !alone && !state.board.open && (
        <p className="ski-talk-note" role="status">The live demo is a still picture here. {other.open ? 'Use it in the slides window, or close that window and open it from this one.' : 'It runs in the slides window.'}</p>
      )}

      <div className={`ski-talk-main ${side ? 'ski-talk-with-side' : ''}`}>
        <div className="ski-talk-stage" ref={slide}>
          {state.board.open ? <Whiteboard state={state} change={change} windowDark={dark} /> : (
            <div className="ski-talk-slide">
              <Together value={together}><Stage deck={deck} step={step} textZoom={state.zoom} onFit={setFit} peek /></Together>
              {layout.notes === 'cards' && <Flashcards key={step.scene} cards={cards} start={starts[step.beat]} />}
            </div>
          )}
        </div>
        {side && (
          <aside className="ski-talk-side" aria-label={side === 'notes' ? 'Notes' : side === 'contents' ? 'Contents' : 'Shortcuts'}>
            {side === 'notes' && (
              <>
                <header>
                  <h2>Notes</h2>
                  <button type="button" onClick={() => arrange({ notesSize: resize(layout.notesSize, -1) })} aria-label="Smaller notes">A−</button>
                  <button type="button" onClick={() => arrange({ notesSize: resize(layout.notesSize, 1) })} aria-label="Bigger notes">A+</button>
                </header>
                <div ref={words} className="ski-talk-words" style={{ fontSize: `${layout.notesSize}rem` }}>
                  {script ? <Notes notes={script} /> : <span className="ski-quiet">No notes for this step.</span>}
                </div>
              </>
            )}
            {side === 'contents' && (
              <>
                <header><h2>Contents</h2></header>
                <ol ref={list} className="ski-talk-contents">
                  {deck.scenes.map((s, i) => (
                    <li key={s.slug}>
                      <button type="button" onClick={() => go(firsts[i])} aria-current={i === step.scene ? 'step' : undefined}>
                        <i>{i + 1}</i><span>{nameOf(s, i)}</span>{plan && <small>{clockText(plan[firsts[i]])}</small>}
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {side === 'shortcuts' && (
              <>
                <header><h2>Shortcuts</h2></header>
                <div className="ski-talk-guide">
                  {(['presenter', undefined, 'slides'] as const).map((where) => (
                    <section key={where ?? 'both'}>
                      <h3>{where === undefined ? 'In both windows' : where === 'presenter' ? 'In this window' : 'In the slides window'}</h3>
                      <dl>
                        {SHORTCUTS.filter((s) => s.window === where && (toggleDark || !s.actions.includes('theme'))).map((s) => (
                          <div key={s.does}>
                            <dt>{s.keys.map((key) => <kbd key={key}>{key}</kbd>)}</dt>
                            <dd>{s.does}{s.swipe && <small> Swipe {s.swipe}</small>}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      <div className="ski-talk-foot">
        {layout.previews && preview(step.scene - 1, 'Before', 'Start of deck')}
        <div className="ski-talk-moves">
          <p>
            <b>Slide {step.scene + 1} of {deck.scenes.length}</b>
            {scene.beats.length > 1 && ` · step ${step.beat + 1} of ${scene.beats.length}`}
          </p>
          <div>
            <button type="button" onClick={() => by(-1)} disabled={state.index === 0}><ArrowLeft />Back</button>
            <button type="button" className="ski-talk-next" onClick={() => by(1)} disabled={state.index === steps.length - 1}>Next<ArrowRight /></button>
          </div>
        </div>
        {layout.previews && preview(step.scene + 1, 'After', 'End of deck')}
      </div>

      <div className="ski-talk-tools" role="toolbar" aria-label="Controls">
        {tool('contents', 'T', <List />, 'Contents', panel === 'contents')}
        {tool('notes', 'N', <NotebookText />, 'Notes', side === 'notes')}
        {tool('flashcards', 'F', <Layers />, 'Flashcards', layout.notes === 'cards')}
        {tool('previews', 'H', <GalleryHorizontal />, 'Previews', layout.previews)}
        {tool('board', 'W', <PenLine />, 'Whiteboard', state.board.open)}
        {tool('blank', 'B', <ScreenShareOff />, 'Blank screen', state.blank)}
        <div role="group" aria-label="Text size on the slides">
          <button type="button" onClick={() => run('zoomOut')} disabled={state.zoom <= 0.8} aria-label="Smaller text on the slides">A−</button>
          <button type="button" onClick={() => run('zoomReset')} title="Back to normal (Ctrl or Cmd with 0)">
            {Math.round(state.zoom * 100)}%{state.zoom > 1 && fit < state.zoom && <small> full at {Math.round(fit * 100)}%</small>}
          </button>
          <button type="button" onClick={() => run('zoomIn')} disabled={state.zoom >= 1.6} aria-label="Bigger text on the slides">A+</button>
        </div>
        {toggleDark && tool('theme', 'D', dark ? <Sun /> : <Moon />, dark ? 'Light' : 'Dark', undefined, dark ? 'Light look' : 'Dark look')}
        {tool('shortcuts', 'C', <Keyboard />, 'Shortcuts', panel === 'shortcuts')}
        <button type="button" onClick={startAgain}><RotateCcw /><span>{sure ? 'Press again' : 'Start again'}</span></button>
        {deck.problems.length > 0 && (
          <details>
            <summary>{deck.problems.length === 1 ? '1 thing to fix' : `${deck.problems.length} things to fix`}</summary>
            <ul>{deck.problems.map((problem, i) => <li key={i}>Line {problem.line}: {problem.message}</li>)}</ul>
          </details>
        )}
      </div>
    </div>
  );
});
