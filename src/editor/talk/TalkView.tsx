import React, { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronLeft, ChevronRight, CircleAlert, Clock, Ellipsis, FileText, FolderDown, GalleryVerticalEnd, Minus, Moon, NotebookText, Palette, Plus, Presentation, SquarePen, Sun } from 'lucide-react';
import { picturesIn } from '../../../cli/page.mjs';
import { useSki } from '../../context';
import { changeTheme, parseDeck, type Cues, type CueValues } from '../../format';
import { charactersIn, wordsFor, type Theme } from '../../theme';
import { begin } from '../../talk/talkState';
import { schemeOf } from '../../talk/useScheme';
import { placedOn } from '../../view/CharacterSpot';
import { ADDS } from '../choices';
import { Choice, Field, Growing, IconButton, Menu, Pick, useTyped } from '../controls';
import { actionFor } from '../keys';
import { makeEdits, type Range } from '../text/edits';
import { splitLines } from '../text/lines';
import { outline, type Item, type ItemKind } from '../text/outline';
import type { ViewProps } from '../views';
import { Card, ChartCard, CodeCard, DemoCard, KeptCard, KINDS, PictureCard, QrCard, TextCard } from './cards';
import { asBefore, CueChoice, nameFor } from './CueChoice';
import { FileView } from './FileView';
import { OfflineCopy } from './OfflineCopy';
import { altFrom, readPicture, writePicture } from './picture';
import { clamp, firstChange, onStage, placeOf, type Place } from './place';
import { makePresent, type Windows } from './present';
import { PresentHere } from './PresentHere';
import { SlideList, SlideStage } from './SlideList';
import { StandingBox, TalkStanding } from './StandingBox';
import { planTimes } from './time';
import { SlideTransition, TalkTransition } from './TransitionBox';
import { TimePanel } from './TimePanel';

/** What stands beside or under the slide when there is no room for all of it. */
type Panel = 'slides' | 'content' | 'notes' | 'time' | 'look';
const PANELS: { id: Panel; name: string; icon: React.ReactNode }[] = [
  { id: 'slides', name: 'Slides', icon: <GalleryVerticalEnd /> },
  { id: 'content', name: 'Content', icon: <SquarePen /> },
  { id: 'notes', name: 'Notes', icon: <NotebookText /> },
  { id: 'time', name: 'Time', icon: <Clock /> },
  { id: 'look', name: 'Look', icon: <Palette /> },
];

/** Everything for a talk: the slides, what is on each, what shows on each press, notes and time. */
export const TalkView: React.FC<ViewProps> = ({ text, change, tick, jump, flush, adds, look: { theme, words, written, choice, cast }, data, api, demos, room, corner, onHelp }) => {
  const ski = useSki();
  const { theme: usual, themes } = ski;
  const all = useMemo(() => wordsFor(ski), [ski]);
  const people = useMemo(() => charactersIn(ski), [ski]);
  const cues = useMemo(() => words, [choice, cast.id]);
  const edit = useMemo(() => makeEdits(cues), [cues]);
  const names = useMemo(() => Object.keys(demos), [demos]);
  const deck = useMemo(() => parseDeck(text, { ...all, demos: names }), [text, all, names]);
  const doc = useMemo(() => splitLines(text), [text]);
  const out = useMemo(() => outline(doc, cues), [doc, cues]);
  /** Who shows on each slide of the deck, by name. */
  const standing = useMemo(() => {
    const byId = Object.fromEntries(people.flatMap(({ id, character }) => (character ? [[id, character]] : [])));
    return deck.scenes.map((scene) => (deck.hidden ? [] : placedOn(theme, byId, scene).map(({ character }) => character.name ?? 'Mascot')));
  }, [deck, people, choice, cast.id]);
  /** What the theme adds itself. The words of a character are in the box about them. */
  const themeCues = useMemo(() => Object.fromEntries(Object.entries(theme.cues ?? {}).filter(([word]) => !Object.hasOwn(theme.character?.cues ?? {}, word))), [theme]);
  const plan = useMemo(() => planTimes(deck, out), [deck, out]);

  const [place, setPlace] = useState<Place>({ slide: 0, step: 0 });
  const [mode, setMode] = useState<'slide' | 'file'>('slide');
  const [line, setLine] = useState(0);
  /** How the slides look here, and how they start when presented. The rest of the editor keeps its look. */
  const [dark, setDark] = useState(begin.dark.slides);
  const scheme = schemeOf(theme, dark);
  const lookClass = theme.dark && scheme.dark ? 'ski-dark' : theme.light && !scheme.dark ? 'ski-light' : undefined;
  const [copying, setCopying] = useState(false);
  const [fit, setFit] = useState(1);
  const [lineFit, setLineFit] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  /**
   * The text box someone is in. Its lines stay together while they type, even
   * once they hold what will be a list, a picture or code.
   */
  const [pin, setPin] = useState<{ at: number; range: Range } | null>(null);
  /** What should get the keyboard once it is drawn. */
  const [wanted, want] = useState<string | null>(null);
  /** With all the room there is, every panel shows and this only waits for less. */
  const [panel, setPanel] = useState<Panel>('content');
  const setWanted = (what: string | null) => {
    if (what) setPanel('content');
    want(what);
  };
  const wide = room.layout === 'wide';

  const here = clamp(out, place);
  const slide = out.slides[here.slide];
  const step = slide?.steps[here.step];
  const shown = onStage(deck, out, here);
  const go = (to: number, on = 0) => {
    setPin(null);
    setPlace({ slide: to, step: on });
  };
  /** Shows a place in the file, whichever way the file is being looked at. */
  const turn = (to: number) => {
    const next = clamp(out, { slide: to, step: 0 });
    go(next.slide);
    setLine(out.slides[next.slide]?.start ?? 0);
  };

  // Undo goes to what it changed.
  const before = useRef(text);
  useLayoutEffect(() => {
    if (jump && before.current !== text) setPlace(placeOf(out, firstChange(before.current, text)));
  }, [jump]);
  useEffect(() => void (before.current = text));
  useEffect(() => setPin(null), [tick]);
  useEffect(() => setMessage(null), [here.slide, text]);

  useLayoutEffect(() => {
    if (!wanted) return;
    const el = document.querySelector<HTMLElement>(`[data-focus="${wanted}"]`);
    const box = el?.matches('input, textarea') ? el : el?.querySelector<HTMLElement>('input, textarea, select') ?? el?.querySelector<HTMLElement>('button:not(:disabled)');
    if (!box) return;
    box.focus();
    if (box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement) box.select();
    want(null);
  });

  // ------------------------------------------------------------- Slides
  const addSlide = () => {
    change(edit.addSlide(text, slide ? here.slide : -1, 'New slide'));
    go(slide ? here.slide + 1 : 0);
    setMode('slide');
    setWanted('title');
  };
  const removeSlide = () => {
    if (!slide) return;
    change(edit.removeSlide(text, here.slide));
    go(Math.max(0, Math.min(here.slide, out.slides.length - 2)));
    setMessage('Slide deleted. Undo brings it back.');
  };
  const moveSlide = (by: 1 | -1) => {
    change(edit.moveSlide(text, here.slide, here.slide + by));
    go(here.slide + by);
  };
  const copySlide = () => {
    change(edit.copySlide(text, here.slide));
    go(here.slide + 1);
  };
  const addStep = () => {
    change(edit.addStep(text, here.slide, here.step));
    go(here.slide, here.step + 1);
    setWanted('item-0');
  };

  // ------------------------------------------------------ What is on the step
  const entries = useMemo(() => {
    if (!step) return [];
    const items: { item: Item | null; index: number; kind: ItemKind; range: Range }[] = step.items.map((item, index) => ({ item, index, kind: item.kind, range: { start: item.start, count: item.end - item.start } }));
    if (pin) {
      const end = pin.range.start + pin.range.count;
      const part = (from: number, to: number) => {
        while (from < to && !doc.lines[from].text.trim()) from++;
        while (to > from && !doc.lines[to - 1].text.trim()) to--;
        return to > from ? [{ item: null, index: -1, kind: 'text' as const, range: { start: from, count: to - from } }] : [];
      };
      // Text on either side runs together with it in the file, and stays apart here until they leave.
      const rest = items.flatMap((one) => {
        const last = one.range.start + one.range.count;
        if (last <= pin.range.start || one.range.start >= end) return [one];
        return one.kind === 'text' ? [...part(one.range.start, pin.range.start), ...part(end, last)] : [];
      });
      rest.splice(pin.at, 0, { item: null, index: -1, kind: 'text', range: pin.range });
      return rest;
    }
    if (!items.length) return [{ item: null, index: -1, kind: 'text' as const, range: edit.placeFor(text, here.slide, here.step, -1) }];
    return items;
  }, [step, pin, edit, text, doc, here.slide, here.step]);

  const addItem = (lines: string[]) => {
    const next = edit.insertItem(text, here.slide, here.step, Infinity, lines);
    change(next);
    const step_ = outline(splitLines(next), cues).slides[here.slide].steps[here.step];
    const places = step_.items.filter((item) => step_.say === null || item.start < step_.say);
    setPin(null);
    setWanted(`item-${places.length - 1}`);
  };
  const addText = () => {
    // A new box, with nothing in the file until there are words.
    if (!step?.items.length) return setWanted('item-0');
    const range = edit.placeFor(text, here.slide, here.step, Infinity);
    const at = step.items.filter((item) => item.end <= range.start).length;
    setPin({ at, range });
    setWanted(`item-${at}`);
  };
  useImperativeHandle(adds, () => (example, where) => {
    const lines = example.split('\n');
    if (where === 'things' && slide) {
      addItem(lines);
      want(null);
      return `Added to slide ${here.slide + 1}${slide.steps.length > 1 ? `, step ${here.step + 1}` : ''}.`;
    }
    change(edit.addSlides(text, slide ? here.slide : -1, where === 'slide' ? lines : [':: scene', ...lines]));
    const to = slide ? here.slide + 1 : 0;
    go(to);
    return `Added as slide ${to + 1}.`;
  });
  const removeItem = (index: number) => {
    change(edit.removeItem(text, here.slide, here.step, index));
    setMessage(`${KINDS[step.items[index].kind].name} deleted. Undo brings it back.`);
  };
  const moveItem = (index: number, by: 1 | -1) => {
    change(edit.moveItem(text, here.slide, here.step, index, by));
    const leaves = !step.items[index + by];
    if (leaves) go(here.slide, here.step + by);
    setMessage(leaves ? `Moved to step ${here.step + by + 1}.` : null);
  };

  // ------------------------------------------------------------ Pictures
  const file = useRef<HTMLInputElement>(null);
  const replacing = useRef<number | null>(null);
  const latest = useRef({ text, here });
  latest.current = { text, here };
  const addPictures = async (files: File[]) => {
    (document.activeElement as HTMLElement | null)?.blur();
    const replace = replacing.current;
    replacing.current = null;
    const pictures = files.filter((one) => one.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(one.name));
    if (!pictures.length) return setMessage('That isn’t a picture. Use PNG, JPG, GIF, WebP, AVIF or SVG.');
    if (!slide) return setMessage('Add a slide first, then the picture.');
    for (const picture of pictures) {
      try {
        const address = await api.addPicture(picture);
        const now = latest.current;
        const item = replace === null ? undefined : outline(splitLines(now.text), cues).slides[now.here.slide]?.steps[now.here.step]?.items[replace];
        const next = item?.kind === 'picture'
          ? edit.setItem(now.text, now.here.slide, now.here.step, replace!, [writePicture({ ...readPicture(splitLines(now.text).lines[item.start].text), address })])
          : edit.insertItem(now.text, now.here.slide, now.here.step, Infinity, [writePicture({ alt: altFrom(picture.name), address, title: '' })]);
        latest.current = { ...now, text: next };
        change(next);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    }
  };
  const hasFiles = (e: { dataTransfer: DataTransfer | null }) => Boolean(e.dataTransfer?.types.includes('Files'));

  // ------------------------------------------------------------- Present
  const present = useMemo(() => makePresent(api), [api]);
  const [starting, setStarting] = useState(false);
  const [asking, setAsking] = useState(false);
  const start = async (windows?: Windows) => {
    if (!deck.scenes.length || starting) return;
    // A phone or a tablet shows one window at a time, so which one is up to them.
    if (!windows && window.matchMedia('(pointer: coarse)').matches) return setAsking(true);
    setAsking(false);
    setStarting(true);
    const problem = await present(deck, shown, scheme.dark, flush, windows);
    setStarting(false);
    setMessage(problem);
  };
  const withoutNotes = () => {
    let next = text;
    out.slides.forEach((one, i) => one.steps.forEach((_, n) => (next = edit.setNotes(next, i, n, ''))));
    return next;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const action = actionFor(e, { typing: false, inList: false });
      if (action === 'present') void start();
      else if (action === 'nextSlide') turn(here.slide + 1);
      else if (action === 'previousSlide') turn(here.slide - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ----------------------------------------------------------- The slide
  const stage = useRef<HTMLDivElement>(null);
  /** A click on the slide goes to the box that changes what was clicked. */
  const pick = (e: React.MouseEvent) => {
    const hit = (el: Element) => {
      const r = el.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };
    const all = (what: string) => [...stage.current!.querySelectorAll(what)];
    if (all('.ski-scene-title').some(hit)) return setWanted('title');
    const beats = all('.ski-beat');
    const at = beats.findIndex((beat) => beat.classList.contains('ski-beat-in') && hit(beat));
    if (at < 0 || !shown || !slide) return;
    const beat = deck.scenes[shown.scene].beats[at];
    const on = slide.steps.findIndex((one) => one.line === beat.line);
    const block = [...beats[at].children].findIndex(hit);
    // Text, pictures and code that follow each other are drawn as one block.
    let n = -1;
    let words = false;
    const inside = slide.steps[on].items.map((item, index) => {
      const plainWords = ['text', 'picture', 'code'].includes(item.kind);
      if (item.kind !== 'kept' && !(plainWords && words)) n++;
      if (item.kind !== 'kept') words = plainWords;
      return { index, kind: item.kind, block: n };
    }).filter((one) => one.block === Math.max(0, block));
    const nth = (what: string, kind: ItemKind) => {
      const found = [...(beats[at].children[Math.max(0, block)]?.querySelectorAll(what) ?? [])].findIndex(hit);
      return found < 0 ? undefined : inside.filter((one) => one.kind === kind)[found];
    };
    const target = nth('pre', 'code') ?? nth('img', 'picture') ?? inside.find((one) => one.kind === 'text') ?? inside[0];
    go(here.slide, on);
    if (target) setWanted(`item-${target.index}`);
  };

  const problems = slide ? deck.problems.filter((problem) => problem.line > slide.start && problem.line <= slide.end) : [];
  const notes = useTyped(step?.notes ?? '', (words) => change(edit.setNotes(text, here.slide, here.step, words), `notes-${here.slide}-${here.step}`), tick);
  const showInFile = (at: number) => {
    setLine(at);
    setMode('file');
  };

  const showSlide = () => setMode('slide');
  const toFix = deck.problems.length;
  const lightOrDark = (
    <button type="button" className="ski-button" title={`See the slides ${scheme.dark ? 'light' : 'dark'}. Present starts them the same way`} onClick={() => setDark(!dark)}>
      {scheme.dark ? <Moon /> : <Sun />}Slides: {scheme.dark ? 'dark' : 'light'}
    </button>
  );
  const pickMode = <Pick label="Work on" value={mode} options={[{ value: 'slide', label: 'Slide' }, { value: 'file', label: 'File' }]} onChoose={(to) => (to === 'file' ? showInFile(step?.head ?? slide?.start ?? 0) : showSlide())} />;
  const presentButton = <button type="button" className="ski-button ski-main" aria-label="Present" onClick={() => void start()} disabled={!deck.scenes.length}><Presentation /><span>Present</span></button>;
  const open: Panel = !slide && panel === 'content' ? 'slides' : panel;
  const stepWords = slide && step && (
    <ThemeWords
      cues={themeCues} values={shown ? deck.scenes[shown.scene].beats[shown.beat].cues : null} written={step.cues}
      onChoose={(word, value) => change(edit.setCue(text, here.slide, here.step, word, value))}
    />
  );

  // The top of an upright tablet has no place for every button.
  const roomy = !room.small && room.width >= 900;

  return (
    <div
      className="ski-talk-edit" data-panel={wide ? undefined : mode === 'file' ? 'file' : open}
      onDragOver={(e) => { if (hasFiles(e)) { e.preventDefault(); setDropping(true); } }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
      onDrop={(e) => { if (!hasFiles(e)) return; e.preventDefault(); setDropping(false); void addPictures([...e.dataTransfer.files]); }}
      onPaste={(e) => { const files = [...e.clipboardData.files]; if (files.length) { e.preventDefault(); void addPictures(files); } }}
    >
      <SlideList
        deck={deck} standing={standing} lookClass={lookClass} outline={out} plan={plan} at={slide ? here.slide : -1} onGo={turn} onAdd={addSlide} onCopy={copySlide} onRemove={removeSlide} onMove={moveSlide}
        onWrite={() => { setMode('slide'); setWanted('title'); }}
      />
      <main className="ski-work">
        {wide && (
          <div className="ski-bar">
            {pickMode}
            <span className="ski-space" />
            {scheme.can && lightOrDark}
            <button type="button" className="ski-button" onClick={() => setCopying(true)} disabled={!deck.scenes.length}><FolderDown />Offline copy</button>
            {presentButton}
          </div>
        )}
        {!wide && corner && createPortal(
          <>
            {!room.small && pickMode}
            {roomy && scheme.can && lightOrDark}
            {presentButton}
            <Menu
              name="More" hideName icon={<Ellipsis />}
              items={[
                ...(room.small ? [mode === 'file' ? { name: 'Slide', icon: <SquarePen />, run: showSlide } : { name: 'File', icon: <FileText />, run: () => showInFile(step?.head ?? slide?.start ?? 0) }] : []),
                ...(!roomy && scheme.can ? [{ name: `Slides: ${scheme.dark ? 'dark' : 'light'}`, icon: scheme.dark ? <Moon /> : <Sun />, run: () => setDark(!dark) }] : []),
                ...(deck.scenes.length ? [{ name: 'Offline copy', icon: <FolderDown />, run: () => setCopying(true) }] : []),
                ...(toFix ? [{ name: `${toFix === 1 ? 'One thing' : `${toFix} things`} to fix`, icon: <CircleAlert />, run: () => showInFile(deck.problems[0].line - 1) }] : []),
                ...(room.small ? [{ name: 'Help', icon: <BookOpen />, run: onHelp }] : []),
              ]}
            />
          </>,
          corner
        )}
        {message && <p className="ski-message" role="status">{message}</p>}
        <div className={`ski-work-${mode}`}>
          {mode === 'file' && (
            <FileView text={text} change={change} deck={deck} jump={jump} line={line} onLine={(at) => { setLine(at); setPlace(placeOf(out, at)); }} />
          )}
          <div className="ski-work-stage" ref={stage} onClick={mode === 'slide' ? pick : undefined}>
            {shown ? <div inert className={lookClass}><SlideStage deck={deck} step={shown} showProblems onFit={setFit} onLineFit={setLineFit} /></div>
              : <p>{out.slides.length ? 'This slide is empty, so a talk skips it. Give it a title or something to show.' : 'No slides yet. Press + Slide to start.'}</p>}
            {fit < 0.75 && shown && <p className="ski-full" role="status">This slide is full, so its text shrank to {Math.round(fit * 100)}%.<span> Two slides may read better.</span></p>}
          </div>
          {mode === 'slide' && slide && step && (
            <>
              <div className="ski-bar ski-step-bar">
                {!wide && (
                  <div className="ski-around">
                    <IconButton name="Slide before" onClick={() => turn(here.slide - 1)} disabled={here.slide === 0}><ChevronLeft /></IconButton>
                    <span><span className="ski-hidden">Slide </span>{here.slide + 1}/{out.slides.length}</span>
                    <IconButton name="Next slide" onClick={() => turn(here.slide + 1)} disabled={here.slide === out.slides.length - 1}><ChevronRight /></IconButton>
                  </div>
                )}
                <div className="ski-steps" role="group" aria-label="Steps. Each press shows the next one">
                  <span aria-hidden="true">Steps</span>
                  {slide.steps.map((_, i) => <button key={i} type="button" aria-pressed={i === here.step} aria-label={`Step ${i + 1}`} onClick={() => go(here.slide, i)}>{i + 1}</button>)}
                  <button type="button" onClick={addStep} aria-label="Add a step" title="Add a step. It shows on the next press"><Plus /></button>
                  {slide.steps.length > 1 && (
                    <button type="button" aria-label="Delete this step" title="Delete this step. Undo brings it back" onClick={() => { change(edit.removeStep(text, here.slide, here.step)); go(here.slide, Math.max(0, here.step - 1)); }}><Minus /></button>
                  )}
                </div>
                <span className="ski-space" />
                {wide && stepWords}
                <Menu name="Add" icon={<Plus />} items={ADDS.filter(({ kind }) => kind !== 'demo' || names.length).map(({ name, kind, lines }) => ({
                  name, icon: KINDS[kind].icon,
                  run: lines ? () => addItem(lines) : kind === 'picture' ? () => file.current?.click() : kind === 'demo' ? () => addItem([`:: demo ${names[0]}`]) : addText,
                }))} />
              </div>
              <div className="ski-writing">
                <div className="ski-things">
                  <div data-focus="title"><Field key={here.slide} label="Title" value={slide.title} tick={tick} write={(words) => change(edit.setTitle(text, here.slide, words), `title-${here.slide}`)} /></div>
                  {entries.map(({ item, index, kind, range }, at) => {
                    const lines = doc.lines.slice(range.start, range.start + range.count).map((one) => one.text);
                    const key = `${here.slide}-${here.step}-${at}`;
                    const write = (next: string[], what?: string) => change(edit.setItem(text, here.slide, here.step, index, next), what && `${key}-${what}`);
                    const close = () => change(edit.closeCode(text, here.slide, here.step, index));
                    const steps = slide.steps.length;
                    return (
                      <Card
                        key={`${key}-${kind}`} kind={kind} id={`item-${at}`}
                        onUp={item && (at > 0 || here.step > 0) ? () => moveItem(index, -1) : null}
                        onDown={item && (at < entries.length - 1 || here.step < steps - 1) ? () => moveItem(index, 1) : null}
                        onRemove={item ? () => removeItem(index) : null}
                      >
                        {kind === 'text' ? (
                          <TextCard
                            value={edit.readText(text, range)} tick={tick}
                            onFocus={() => setPin({ at, range })} onBlur={() => setPin(null)}
                            write={(words) => {
                              const next = edit.writeText(text, range, words);
                              setPin({ at, range: next.range });
                              change(next.text, `${key}-text`);
                            }}
                          />
                        )
                          : kind === 'picture' ? <PictureCard lines={lines} write={write} tick={tick} onReplace={() => { replacing.current = index; file.current?.click(); }} />
                            : kind === 'chart' ? <ChartCard lines={lines} write={write} tick={tick} closed={item!.closed} onClose={close} />
                              : kind === 'code' ? <CodeCard lines={lines} write={write} tick={tick} closed={item!.closed} onClose={close} />
                                : kind === 'demo' ? <DemoCard lines={lines} write={write} tick={tick} demos={demos} pieces={data.pieces} />
                                  : kind === 'qr' ? <QrCard lines={lines} write={write} tick={tick} />
                                    : <KeptCard lines={lines} onShow={() => showInFile(range.start)} />}
                      </Card>
                    );
                  })}
                  {(people.length > 0 || theme.character) && (
                    <StandingBox
                      text={text} change={change} edit={edit} words={all} people={people} slide={slide} at={here} tick={tick} lineFit={lineFit}
                      beat={shown ? deck.scenes[shown.scene].beats[shown.beat] : undefined} seen={!shown || standing[shown.scene].length > 0}
                    />
                  )}
                  <SlideTransition text={text} slide={slide} first={here.slide === 0} onChoose={(name) => change(edit.setSlideCue(text, here.slide, 'transition', name || null))} />
                  {problems.length > 0 && (
                    <ul className="ski-problems" aria-label="To fix on this slide">
                      {problems.map((problem, i) => <li key={i}><button type="button" onClick={() => showInFile(problem.line - 1)}>Line {problem.line}</button> {problem.message}</li>)}
                    </ul>
                  )}
                </div>
                <div className="ski-field ski-notes">
                  <label htmlFor="ski-notes">Notes <small>only you see them{slide.steps.length > 1 && `, step ${here.step + 1}`}</small></label>
                  <Growing key={`${here.slide}-${here.step}`} id="ski-notes" placeholder="What you want to say" {...notes} />
                </div>
              </div>
            </>
          )}
        </div>
      </main>
      <aside className="ski-side" aria-label="The whole talk">
        {!wide && stepWords && Object.keys(themeCues).length > 0 && (
          <section className="ski-step-words">
            <h2>{slide.steps.length > 1 ? `Step ${here.step + 1}` : 'This slide'}</h2>
            {stepWords}
          </section>
        )}
        <TimePanel
          plan={plan} total={deck.time} own={slide?.time?.seconds} at={slide ? here.slide : -1} tick={tick} onGo={turn}
          setTotal={(seconds, key) => change(edit.setTalkTime(text, seconds), key)}
          setOwn={(seconds, key) => slide && change(edit.setSlideTime(text, here.slide, seconds), key && `${key}-${here.slide}`)}
        />
        <TalkWords theme={theme} written={out.settings} onChoose={(word, value) => change(edit.setTalkCue(text, word, value))}>
          {themes.length > 1 && (
            <Choice
              label="Theme" value={written === undefined ? '' : choice?.id ?? '?'}
              options={[{ value: '', label: `Usual: ${usual.name}` }, ...(written !== undefined && !choice ? [{ value: '?', label: `${written} (not known)` }] : []), ...themes.map(({ id, name }) => ({ value: id, label: name }))]}
              onChoose={(id) => { if (id !== '?') change(changeTheme(text, id || null, all)); }}
            />
          )}
          <TalkTransition text={text} change={change} />
        </TalkWords>
        {(people.length > 0 || theme.character) && <TalkStanding text={text} change={change} words={all} people={people} cast={cast} />}
        {deck.problems.length > problems.length && (
          <section className="ski-to-fix">
            <h2>To fix</h2>
            <ul className="ski-problems">
              {deck.problems.filter((problem) => !problems.includes(problem)).slice(0, 8).map((problem, i) => (
                <li key={i}><button type="button" onClick={() => { const to = placeOf(out, problem.line - 1); go(to.slide, to.step); if (!out.slides.length || problem.line <= out.body) showInFile(problem.line - 1); }}>Line {problem.line}</button> {problem.message}</li>
              ))}
            </ul>
          </section>
        )}
      </aside>
      {!wide && (
        <div className="ski-tabs" role="group" aria-label="Show">
          {PANELS.map(({ id, name, icon }) => (
            <button key={id} type="button" aria-pressed={mode === 'slide' && open === id} onClick={() => { showSlide(); setPanel(id); }}>{icon}<span>{name}</span></button>
          ))}
        </div>
      )}
      <input ref={file} type="file" hidden multiple accept="image/png,image/jpeg,image/gif,image/webp,image/avif,image/svg+xml" onChange={(e) => { const files = [...e.target.files!]; e.target.value = ''; if (files.length) void addPictures(files); }} />
      {dropping && <div className="ski-drop"><p>Drop to add it to {slide ? `slide ${here.slide + 1}` : 'the talk'}{slide && slide.steps.length > 1 && `, step ${here.step + 1}`}</p></div>}
      {asking && <PresentHere onClose={() => setAsking(false)} onChoose={(windows) => void start(windows)} />}
      {copying && (
        <OfflineCopy
          slides={deck.scenes.length} hasDemos={deck.scenes.some((scene) => scene.beats.some((beat) => beat.blocks.some((block) => block.kind === 'demo')))}
          online={picturesIn(text).filter((address) => /^https?:/i.test(address))} folder={data.folder} onClose={() => setCopying(false)}
          make={async (withNotes) => {
            if (!(await flush())) throw new Error('The talk has to be saved first. See the message at the top.');
            return api.offlineCopy(withNotes ? text : withoutNotes());
          }}
        />
      )}
    </div>
  );
};

type Written = { word: string; written: string }[];
/** The words a theme adds, for this step. Ski doesn't know what they mean. */
const ThemeWords: React.FC<{ cues: Cues; values: CueValues | null; written: Written; onChoose: (word: string, value: string | null) => void }> = ({ cues, values, written, onChoose }) => (
  <>
    {Object.entries(cues).map(([word, cue]) => {
      const own = written.filter((one) => one.word === word).at(-1)?.written;
      return (
        <CueChoice key={word} cues={cues} word={word} label={`${cue.label ?? word}${cue.lasts === 'deck' ? ' from here' : ''}`} written={own} usual={asBefore(cues, word, own, values?.[word])} onChoose={(value) => onChoose(word, value)} />
      );
    })}
  </>
);
/** The ones that last, set once for the whole talk. */
const TalkWords: React.FC<{ theme: Theme; written: Written; onChoose: (word: string, value: string | null) => void; children: React.ReactNode }> = ({ theme, written, onChoose, children }) => {
  const lasting = Object.entries(theme.cues ?? {}).filter(([, cue]) => cue.lasts === 'deck');
  if (!lasting.length && !React.Children.toArray(children).length) return null;
  return (
    <section className="ski-talk-words-panel">
      <h2>Look <small>every slide</small></h2>
      {children}
      {lasting.map(([word, cue]) => (
        <CueChoice key={word} cues={theme.cues!} word={word} label={cue.label ?? word} written={written.filter((one) => one.word === word).at(-1)?.written} usual={`Usual: ${nameFor(theme.cues!, word, cue.start)}`} onChoose={(value) => onChoose(word, value)} />
      ))}
    </section>
  );
};
