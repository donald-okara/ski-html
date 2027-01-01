// The parts of the site that are Ski itself: its slides, its phones and its hare, running in the page.
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ComposeDemo, type ComposePiece } from '../../../src/compose/ComposeDemo';
import { PhoneFrame } from '../../../src/compose/PhoneFrame';
import { outerSize, phoneFor } from '../../../src/compose/phones';
import { SkiProvider } from '../../../src/context';
import { deckSteps, type Step } from '../../../src/deck/steps';
import { parseDeck } from '../../../src/format/parseDeck';
import { setEngine } from '../../../src/format/code/colours';
import { createEngine } from '../../../src/format/code/engine';
import javascript from '../../../src/format/code/grammars/javascript';
import kotlin from '../../../src/format/code/grammars/kotlin';
import { Article } from '../../../src/view/Article';
import { PlayerFrame } from '../../../src/view/PlayerFrame';
import { Stage } from '../../../src/view/Stage';
import { usePrefersReducedMotion } from '../../../src/view/usePrefersReducedMotion';
import { alpenglow, POSES, POSE_USES, Sunguch, SunguchArt, type Pose } from '../../../themes/alpenglow';
import { skiShape, type Point } from '../../../themes/alpenglow/sunguch/ski';
import gardenScreen from '../../demos/garden-screen/artifact.json';
import orderScreen from '../../demos/order-screen/artifact.json';
import plantCard from '../../demos/plant-card/artifact.json';
import { Remote } from '../remote/phone';
import { EXAMPLES, FRIEND, PLANT, TITLE, WINDOWS, WORDS } from './talks';

const engine = createEngine();
for (const one of [javascript, kotlin]) engine.add(one as never);
setEngine(engine);

const DEMOS = 'assets/demos';
const PIECES = Object.fromEntries(([gardenScreen, orderScreen, plantCard] as unknown as ComposePiece[]).map((piece) => [piece.name, piece]));
const demos = Object.fromEntries(Object.values(PIECES).map((piece) => [piece.name, (props: React.ComponentProps<typeof ComposeDemo>) => <ComposeDemo {...props} piece={piece} />]));
const read = (text: string) => parseDeck(text, { cues: alpenglow.cues });
const Ski: React.FC<{ children: React.ReactNode }> = ({ children }) => <SkiProvider theme={alpenglow} demos={demos as never} artifacts={DEMOS}>{children}</SkiProvider>;

/** True once it has been on the screen. Nothing plays for a reader who hasn't got there. */
const useSeen = (ref: React.RefObject<Element | null>) => {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(([one]) => { if (one.isIntersecting) { setSeen(true); watch.disconnect(); } }, { threshold: 0.45 });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return seen;
};

// -------------------------------------------------------------- Text and slide

const TALK_LINE = /^(\s*::\s*\S+)(.*)$/;
const Coloured: React.FC<{ text: string }> = ({ text }) => <>{text.split('\n').map((one, i) => {
  const found = one.match(TALK_LINE);
  return <React.Fragment key={i}>{i > 0 && '\n'}{found ? <><span className="ski-code-word">{found[1]}</span>{found[2]}</> : one.startsWith('```') ? <span className="ski-code-word">{one}</span> : one}</React.Fragment>;
})}</>;

const StepButtons: React.FC<{ count: number; now: number; onPick: (to: number) => void }> = ({ count, now, onPick }) => (
  <div className="step-buttons" role="group" aria-label="Steps"><span aria-hidden="true">Steps</span>
    {Array.from({ length: count }, (_, i) => <button key={i} type="button" aria-pressed={i === now} aria-label={`Step ${i + 1}`} onClick={() => onPick(i)}>{i + 1}</button>)}
  </div>
);

/** The first thing to try: two boxes and no rules. The words write themselves once, so it is plain which side makes
    the other, and they stop as soon as somebody wants to write. */
const First: React.FC = () => {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const still = usePrefersReducedMotion();
  const [title, setTitle] = useState(TITLE);
  const [words, setWords] = useState(still ? WORDS : '');
  const [touched, setTouched] = useState(false);
  useEffect(() => { if (still && !touched) setWords(WORDS); }, [still]);
  const writing = seen && !still && !touched && words.length < WORDS.length;
  useEffect(() => {
    if (!writing) return;
    const key = setTimeout(() => setWords(WORDS.slice(0, words.length + 1)), words ? 55 : 900);
    return () => clearTimeout(key);
  }, [writing, words]);
  const take = () => { if (!touched) { setTouched(true); if (words !== WORDS && WORDS.startsWith(words)) setWords(WORDS); } };
  const deck = useMemo(() => read(`:: scene ${title}\n:: mascot on\n:: pose hello\n${words}`), [title, words]);
  const changed = title !== TITLE || (touched && words !== WORDS);
  return (
    <div ref={box} className="first">
      <div className="write">
        <p className="side-name">Type here</p>
        <label htmlFor="first-title">Title</label>
        <input id="first-title" autoComplete="off" maxLength={80} value={title} onFocus={take} onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="first-words">Words</label>
        <div className={writing ? 'by-itself' : ''}><textarea id="first-words" rows={3} maxLength={240} value={words} onFocus={take} onChange={(e) => setWords(e.target.value)} />{writing && <span aria-hidden="true">{words}<i /></span>}</div>
        {changed && <button type="button" className="plain" onClick={() => { setTitle(TITLE); setWords(WORDS); }}>Start over</button>}
      </div>
      <i className="makes" aria-hidden="true" />
      <div><p className="side-name">Your slide</p><div className="slide-box" role="group" aria-label="The slide your words make"><Stage deck={deck} step={deckSteps(deck)[0]} /></div></div>
    </div>
  );
};

const Try: React.FC = () => {
  const [which, setWhich] = useState(0);
  const [text, setText] = useState(EXAMPLES[0].text);
  const [at, setAt] = useState(0);
  const deck = useMemo(() => read(text), [text]);
  const steps = deckSteps(deck);
  const now = Math.min(at, steps.length - 1);
  const pick = (to: number) => { setWhich(to); setText(EXAMPLES[to].text); setAt(0); };
  /** The slide shows the step somebody is writing in. */
  const follow = (box: HTMLTextAreaElement, next = read(box.value)) => {
    const row = box.value.slice(0, box.selectionStart).split('\n').length;
    const here = deckSteps(next).findLastIndex(({ scene, beat }) => next.scenes[scene].beats[beat].line <= row);
    setAt(Math.max(0, here));
  };
  return (
    <div className="try-live">
      <div className="tabs" role="group" aria-label="What to put on the slide">{EXAMPLES.map(({ name }, i) => <button key={name} type="button" aria-pressed={i === which} onClick={() => pick(i)}>{name}</button>)}</div>
      <div className="try-words"><label className="side-name" htmlFor="try-text">Type here</label><div className="paper ski-dark" data-ski-theme="ski">
        <div className="paper-in">
          <pre aria-hidden="true"><Coloured text={text} />{'\n'}</pre>
          <textarea id="try-text" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={text}
            onChange={(e) => { setText(e.target.value); follow(e.target); }} onKeyUp={(e) => { if (/Arrow|Home|End/.test(e.key)) follow(e.currentTarget); }} onClick={(e) => follow(e.currentTarget)} />
        </div>
        <p role="status">{deck.problems[0] ? `Line ${deck.problems[0].line}: ${deck.problems[0].message}` : ''}</p>
      </div></div>
      <div className="try-slide"><p className="side-name">Your slide</p><div className="slide-box"><Stage deck={deck} step={steps[now]} /></div>
        <div className="under">{steps.length > 1 ? <StepButtons count={steps.length} now={now} onPick={setAt} /> : <span />}{text !== EXAMPLES[which].text && <button type="button" className="plain" onClick={() => pick(which)}>Start over</button>}</div></div>
    </div>
  );
};

/** An example of the docs as something to change: the text, and the slide it makes. */
const Pair: React.FC<{ start: string; label?: string }> = ({ start, label }) => {
  const id = useId();
  const [text, setText] = useState(start);
  const [at, setAt] = useState(0);
  // Without this line Sunguch stands on every slide. A new talk starts with it, and so does every example.
  const deck = useMemo(() => read(`:: mascot off\n${text}`), [text]);
  const steps = deckSteps(deck);
  const now = Math.min(at, steps.length - 1);
  const follow = (box: HTMLTextAreaElement) => {
    const row = box.value.slice(0, box.selectionStart).split('\n').length + 1;
    const next = read(`:: mascot off\n${box.value}`);
    setAt(Math.max(0, deckSteps(next).findLastIndex(({ scene, beat }) => next.scenes[scene].beats[beat].line <= row)));
  };
  const wrong = deck.problems[0];
  return (
    <div className="pair-in">
      <div><label className="side-name" htmlFor={id}>{label ?? 'Type here'}</label>
        <div className="paper"><div className="paper-in"><pre aria-hidden="true"><Coloured text={text} />{'\n'}</pre>
          <textarea id={id} spellCheck={false} autoCapitalize="off" autoCorrect="off" value={text} onChange={(e) => { setText(e.target.value); follow(e.target); }} onKeyUp={(e) => { if (/Arrow|Home|End/.test(e.key)) follow(e.currentTarget); }} onClick={(e) => follow(e.currentTarget)} /></div>
          {wrong && <p role="status">{`Line ${Math.max(1, wrong.line - 1)}: ${wrong.message}`}</p>}</div>
        <div className="under"><button type="button" className="copy" data-copy={text}>Copy</button>{text !== start && <button type="button" className="plain" onClick={() => { setText(start); setAt(0); }}>Start over</button>}</div></div>
      <div><p className="side-name">Your slide</p><div className="slide-box" role="group" aria-label="The slide that text makes"><Stage deck={deck} step={steps[now]} /></div>
        {steps.length > 1 && <div className="under"><StepButtons count={steps.length} now={now} onPick={setAt} /></div>}</div>
    </div>
  );
};

const KINDS = ['none', 'fade', 'slide', 'morph'] as const;
/** Two slides with the same phone, and the four ways to go from one to the other. */
const Moves: React.FC = () => {
  const [kind, setKind] = useState<(typeof KINDS)[number]>('morph');
  const [at, setAt] = useState(0);
  const still = usePrefersReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const deck = useMemo(() => read(`:: mascot off\n:: transition ${kind}\n\n:: scene\n:: demo garden-screen\n\n:: scene A garden in your pocket\n:: demo garden-screen\n- Every plant in one list\n- It tells you who is thirsty`), [kind]);
  return (
    <div ref={box} className="moves">
      <div className="choices" role="group" aria-label="How the slide changes">{KINDS.map((one) => <button key={one} type="button" aria-pressed={one === kind} onClick={() => { setKind(one); setAt(1 - at); }}>{one[0].toUpperCase() + one.slice(1)}</button>)}</div>
      <div className="slide-box" role="group" aria-label={`Slide ${at + 1} of two: ${at ? 'the phone beside some words' : 'the phone alone'}`}><Stage deck={deck} step={{ scene: at, beat: 0 }} audience={seen && !still} /></div>
      <p className="quiet">{still ? 'Your computer asks for less motion, so every kind changes at once here, as it does in a talk.' : 'Each press goes to the other slide, and back.'}</p>
    </div>
  );
};

/** How far two colours are apart, as the readability rules count it. */
const apart = (a: string, b: string) => {
  const bright = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((one) => (one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, i) => sum + one * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [bright(a), bright(b)].sort((one, other) => other - one);
  return (x + 0.05) / (y + 0.05);
};
const FIVE: Record<string, string> = { '--ski-board': 'The slide', '--ski-ink': 'Titles', '--ski-text': 'Words', '--alp-tip': 'The glow, first colour', '--alp-tail': 'The glow, second colour' };
const Five: React.FC<{ start: string }> = ({ start }) => {
  const first = useMemo(() => [...start.matchAll(/^(--[\w-]+): (#[0-9a-f]{6});$/gm)].map(([, name, colour]) => [name, colour] as const), [start]);
  const [colours, setColours] = useState(() => Object.fromEntries(first));
  const lines = first.map(([name]) => `${name}: ${colours[name]};`).join('\n');
  const deck = useMemo(() => read(`${PLANT.replace(':: mascot on\n:: pose surprised\n', ':: mascot off\n')}`), []);
  const weak = ['--ski-ink', '--ski-text'].filter((name) => colours[name] && colours['--ski-board'] && apart(colours[name], colours['--ski-board']) < 4.5);
  return (
    <div className="five">
      <style>{`#five-slides [data-ski-theme="ski"]{${lines.replaceAll('\n', '')}}`}</style>
      <div>
        <div className="five-pick">{first.map(([name]) => <label key={name}><input type="color" value={colours[name]} onChange={(e) => setColours({ ...colours, [name]: e.target.value })} /><span>{FIVE[name] ?? name}</span></label>)}</div>
        <p role="status" className={weak.length ? 'weak' : 'quiet'}>{weak.length ? `${weak.map((name) => FIVE[name]).join(' and ')}: hard to read on this slide. Pick a colour that is further from it.` : 'The words are easy to read.'}</p>
        <figure className="code"><div className="ski-code"><pre tabIndex={0} aria-label="The lines for theme.css"><code>{lines}</code></pre><button type="button" className="copy" data-copy={lines}>Copy</button></div></figure>
      </div>
      <div id="five-slides" className="in-light">{[1, 2].map((scene) => <div key={scene} className="slide-box"><Stage deck={deck} step={{ scene, beat: 0 }} /></div>)}</div>
    </div>
  );
};

/** What a website can do with a talk: the reader's board, and everything on one page. */
const Reader: React.FC = () => {
  const deck = useMemo(() => read(PLANT), []);
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const [at, setAt] = useState(0);
  return (
    <div className="reader">
      <div><p className="side-name"><code>Player</code></p><div className="reader-board"><PlayerFrame deck={deck} steps={steps} index={at} onGo={(to) => setAt(Math.max(0, Math.min(steps.length - 1, to)))} /></div></div>
      <div><p className="side-name"><code>Article</code></p><div className="reader-page" tabIndex={0} role="group" aria-label="The same text as one page"><Article deck={deck} /></div></div>
    </div>
  );
};

// ------------------------------------------------------------ The two windows

const Windows: React.FC<{ canBlank?: boolean }> = ({ canBlank }) => {
  const [blank, setBlank] = useState(false);
  const deck = useMemo(() => read(WINDOWS), []);
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const [at, setAt] = useState(0);
  const [since, setSince] = useState(0);
  const [left, setLeft] = useState(600);
  useEffect(() => {
    if (!since) return;
    const tick = setInterval(() => setLeft(Math.max(0, 600 - Math.floor((Date.now() - since) / 1000))), 500);
    return () => clearInterval(tick);
  }, [since]);
  const go = (to: number) => { setAt(Math.max(0, Math.min(steps.length - 1, to))); if (!since) setSince(Date.now()); };
  const step: Step = steps[at];
  const scene = deck.scenes[step.scene];
  const onKey = (e: React.KeyboardEvent) => {
    const by = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
    if (by) { e.preventDefault(); go(at + by); }
    if (canBlank && e.key.toLowerCase() === 'b' && !e.metaKey && !e.ctrlKey && !e.altKey) setBlank(!blank);
  };
  return (
    <div className="windows-live" role="group" aria-label="The two windows of a talk" onKeyDown={onKey}>
      <div className="yours ski-dark" data-ski-theme="ski">
        <div className="bar"><b>You</b><span className="clock">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></div>
        <div className="slide-box"><Stage deck={deck} step={step} peek /></div>
        <div className="notes"><b>Your notes</b><p aria-live="polite">{scene.beats[step.beat].script}</p></div>
        <div className="go"><span>Slide {step.scene + 1} of {deck.scenes.length}</span>
          <button type="button" className="button second" aria-disabled={at === 0} onClick={() => go(at - 1)}>Back</button>
          <button type="button" className="button" onClick={() => go(at === steps.length - 1 ? 0 : at + 1)}>{at === steps.length - 1 ? 'Start again' : 'Next'}</button>
          {canBlank && <button type="button" className="button second wide" aria-pressed={blank} onClick={() => setBlank(!blank)}>{blank ? 'Show the slide again' : 'Blank their screen'}</button>}</div>
      </div>
      <div className="theirs"><div className="bar"><b>The audience</b></div><div className={`slide-box${blank ? ' blank' : ''}`}><Stage deck={deck} step={step} /></div></div>
    </div>
  );
};

// ---------------------------------------------------- Small things on the home page

const Fan: React.FC = () => {
  const deck = useMemo(() => read(PLANT), []);
  return <div className="fan" role="img" aria-label="Three slides of one talk: a title with a mountain, a list, and a bar chart">{deck.scenes.map((scene, i) => <div key={i} className="slide-box" aria-hidden="true"><Stage deck={deck} step={{ scene: i, beat: scene.beats.length - 1 }} /></div>)}</div>;
};

/** One slide in light and in dark, with the line between them to move. */
const Looks: React.FC = () => {
  const deck = useMemo(() => read(PLANT), []);
  const [at, setAt] = useState(50);
  const step = { scene: 1, beat: 0 };
  return (
    <div className="both-live" style={{ '--at': `${at}%` } as React.CSSProperties}>
      <div className="slide-box">
        <div className="half in-light" data-ski-theme="ski"><Stage deck={deck} step={step} /></div>
        <div className="half dark ski-dark" data-ski-theme="ski" aria-hidden="true"><Stage deck={deck} step={step} /></div>
        <i className="between" aria-hidden="true" />
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="How much of the slide is light" aria-valuetext={`${at} percent light`} />
      </div>
      <p className="quiet">Drag the line across the slide.</p>
    </div>
  );
};

const Friend: React.FC = () => {
  const [at, setAt] = useState(0);
  const deck = useMemo(() => read(FRIEND[at].text), [at]);
  return (
    <div><div className="slide-box" role="group" aria-label="A slide with Sunguch"><Stage deck={deck} step={{ scene: 0, beat: 0 }} /></div>
      <div className="choices" role="group" aria-label="What Sunguch does">{FRIEND.map(({ name }, i) => <button key={name} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}</div></div>
  );
};

const Offline: React.FC = () => {
  const [on, setOn] = useState(true);
  const deck = useMemo(() => read(`:: scene Thank you\n:: mascot on\n:: pose ${on ? 'rest' : 'celebrate'}${on ? '' : '\n:: line Gone? I didn’t notice.'}\nGo easy on the water.`), [on]);
  return (
    <div><div className="slide-box" role="group" aria-label="The last slide of the talk"><Stage deck={deck} step={{ scene: 0, beat: 0 }} /></div>
      <button type="button" role="switch" aria-checked={on} className="switch" onClick={() => setOn(!on)}><i aria-hidden="true" /><span>Internet</span> <b aria-hidden="true">{on ? 'on' : 'off'}</b></button></div>
  );
};

// --------------------------------------------------------------------- Slides

const Slide: React.FC<{ text: string; label?: string }> = ({ text, label = 'A slide made by Ski' }) => {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const still = usePrefersReducedMotion();
  const [round, setRound] = useState(0);
  const deck = useMemo(() => read(text), [text]);
  const steps = deckSteps(deck);
  const moves = /^:: demo \S+(?!.*still)/m.test(text) && Object.values(PIECES).some((piece) => text.includes(piece.name) && piece.video?.available !== false);
  return (
    <div ref={box} role="group" aria-label={label}>
      <div className="slide-box"><Stage key={`${round}${seen}`} deck={deck} step={steps[steps.length - 1]} audience={(seen && !still) || round > 0} /></div>
      {moves && <div className="under"><span /><button type="button" className="plain" onClick={() => setRound(round + 1)}>{still && !round ? 'Play the video' : 'Play it again'}</button></div>}
    </div>
  );
};

const PHONE_NAMES: Record<string, string> = { 'pixel-8': 'Pixel 8', 'galaxy-s26': 'Galaxy S26', 'iphone-17': 'iPhone 17', 'pixel-fold': 'Pixel Fold', 'no-frame': 'No phone' };
const Phones: React.FC<{ phones: string[] }> = ({ phones }) => {
  const all = phones.includes('no-frame') ? phones : [...phones, 'no-frame'];
  const [phone, setPhone] = useState(all[0]);
  const [how, setHow] = useState('');
  const text = `:: scene A garden in your pocket\nThe whole app fits in one hand.\n:: demo garden-screen${how}${phone === 'pixel-8' ? '' : ` ${phone}`}`;
  return (
    <div className="phones-live">
      <div className="phones-pick">
        <fieldset><legend>Show</legend>
          <label><input type="radio" name="how" checked={!how} onChange={() => setHow('')} /><span>The video</span></label>
          <label><input type="radio" name="how" checked={how === ' still'} onChange={() => setHow(' still')} /><span>The still</span></label>
          <label className="off"><input type="radio" name="how" disabled aria-describedby="why-not" /><span>Interactive</span></label>
        </fieldset>
        <p id="why-not" className="quiet">The garden is an Android-only app, so it can’t be interactive. For a KMP app with a web target, write <code>live</code> after the name.</p>
        <fieldset><legend>Phone around it</legend>{all.map((id) => <label key={id}><input type="radio" name="phone" checked={phone === id} onChange={() => setPhone(id)} /><span>{PHONE_NAMES[id] ?? id}</span></label>)}</fieldset>
        <figure className="code"><div className="ski-code"><pre tabIndex={0} aria-label="The lines in talk.md"><code><Coloured text={text} /></code></pre></div></figure>
      </div>
      <Slide text={`:: mascot off\n${text}`} label="The slide those lines make" />
    </div>
  );
};

/** One piece, in a phone or alone, as a video with no slide around it. */
const Framed: React.FC<{ piece: ComposePiece; phone?: string; children: React.ReactNode }> = ({ piece, phone: wanted, children }) => {
  const phone = phoneFor(piece, wanted);
  const outer = outerSize(piece, phone);
  return <div className={`ski framed${phone ? ' in-phone' : ''}`} style={{ '--wide': outer.width, aspectRatio: `${outer.width} / ${outer.height}` } as React.CSSProperties}>{phone ? <PhoneFrame phone={phone} piece={piece}>{children}</PhoneFrame> : children}</div>;
};

const Player: React.FC<{ name: string; seconds: number; touches: number[]; home: HTMLElement }> = ({ name, seconds, touches, home }) => {
  const piece = PIECES[name];
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);
  const still = usePrefersReducedMotion();
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const has = piece.video?.available !== false;

  useEffect(() => { if (seen && !still) void video.current?.play().catch(() => undefined); }, [seen, still]);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => { setTime(video.current?.currentTime ?? 0); frame = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  /** The touch that happens now, so its line lights up: from a moment before, until the next thing has moved. */
  const now = touches.findLastIndex((at) => time >= at - 0.12 && time < at + 0.9);
  useLayoutEffect(() => {
    home.closest('.timed')?.querySelectorAll('[data-line]').forEach((row) => row.classList.toggle('ski-code-here', (row as HTMLElement).dataset.line === `touch-${now}`));
  }, [now]);
  const seek = (to: number) => { if (video.current) { video.current.pause(); video.current.currentTime = to; } setTime(to); };
  const play = () => { const it = video.current; if (!it) return; if (!it.paused) it.pause(); else { if (it.ended || it.currentTime >= it.duration - 0.05) it.currentTime = 0; void it.play(); } };
  return (
    <div ref={box} className="player">
      <Framed piece={piece}>{has
        ? <video ref={video} src={`${DEMOS}/${name}/clip.mp4`} poster={`${DEMOS}/${name}/still.png`} muted playsInline preload="auto" aria-label={`${piece.title}, silent video. ${piece.alt}`} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
        : <img src={`${DEMOS}/${name}/still.png`} alt={piece.alt} />}</Framed>
      {has && <div className="time">
        <button type="button" className="button second" onClick={play}>{playing ? 'Pause' : 'Play'}</button>
        <div className="time-line">
          <input type="range" min={0} max={seconds} step={0.05} value={Math.min(time, seconds)} onChange={(e) => seek(Number(e.target.value))} aria-label="Time in the video" aria-valuetext={`${time.toFixed(1)} seconds`} />
          <div className="ticks">{touches.map((at, i) => <button key={at} type="button" style={{ left: `${(at / seconds) * 100}%` }} className={i === now ? 'on' : ''} onClick={() => seek(at)} aria-label={`Go to the touch at ${at} seconds`}>{at}</button>)}</div>
        </div>
        <output>{time.toFixed(1)} s</output>
      </div>}
    </div>
  );
};

const Piece: React.FC<{ name: string; phone?: string; says?: string }> = ({ name, phone, says }) => {
  const piece = PIECES[name];
  const box = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const seen = useSeen(box);
  const still = usePrefersReducedMotion();
  const has = piece.video?.available !== false;
  useEffect(() => { if (seen && !still) void video.current?.play().catch(() => undefined); }, [seen, still]);
  return <figure ref={box} className="piece"><Framed piece={piece} phone={phone}>{has ? <video ref={video} src={`${DEMOS}/${name}/clip.mp4`} poster={`${DEMOS}/${name}/still.png`} muted playsInline aria-label={`${piece.title}, silent video. ${piece.alt}`} /> : <img src={`${DEMOS}/${name}/still.png`} alt={piece.alt} />}</Framed>
    <figcaption>{says}{has && <> <button type="button" className="plain" onClick={() => { const it = video.current!; it.currentTime = 0; void it.play(); }}>Play it{still ? '' : ' again'}</button></>}</figcaption></figure>;
};

// -------------------------------------------------------------------- Sunguch

const Poses: React.FC = () => {
  const [pose, setPose] = useState<Pose>('think');
  const [line, setLine] = useState('What would you try first?');
  const text = `:: scene Pick a pose\n:: mascot on\n:: pose ${pose}${line.trim() ? `\n:: line ${line.trim()}` : ''}\n- ${POSE_USES[pose].split('. ')[0]}`;
  const deck = useMemo(() => read(text), [text]);
  return (
    <div className="poses-live">
      <div className="pose-pick" role="group" aria-label="Poses">{POSES.map((one) => <button key={one} type="button" aria-pressed={one === pose} onClick={() => setPose(one)}><SunguchArt pose={one} /><span>{one}</span></button>)}</div>
      <div className="pose-text"><label htmlFor="says">Sunguch says</label><input id="says" maxLength={70} value={line} onChange={(e) => setLine(e.target.value)} />
        <figure className="code"><div className="ski-code"><pre tabIndex={0} aria-label="The lines in talk.md"><code><Coloured text={text} /></code></pre></div></figure></div>
      <div className="slide-box"><Stage deck={deck} step={{ scene: 0, beat: 0 }} /></div>
    </div>
  );
};

// ---------------------------------------- The tracks beside the page, as on a slide

const [WIDE, MIDDLE, HALF] = [132, 62, 12.6];
const middle = (y: number) => MIDDLE + 15 * Math.sin((y / 430) * Math.PI * 2);
const track = (side: 1 | -1, to: number) => { let d = `M${(middle(0) + HALF * side).toFixed(1)} 0`; for (let y = 10; y <= to; y += 10) d += `L${(middle(y) + HALF * side).toFixed(1)} ${y}`; return d; };

const Rail: React.FC = () => {
  const still = usePrefersReducedMotion();
  const [size, setSize] = useState({ high: 0, gates: [] as { y: number; id: string; name: string; pose: Pose }[] });
  const [at, setAt] = useState(0);
  const [out, setOut] = useState(false);
  const done = useRef<HTMLDivElement>(null);
  const hare = useRef<HTMLDivElement>(null);
  const skis = useRef<SVGGElement>(null);
  const place = useRef(0);

  useLayoutEffect(() => {
    const main = document.getElementById('main')!;
    const measure = () => {
      const top = main.getBoundingClientRect().top;
      const gates = [...main.querySelectorAll<HTMLElement>('[data-gate]')].map((one) => ({ y: Math.round(one.getBoundingClientRect().top - top + (one.id === 'top' ? 90 : 120)), id: one.id, name: one.dataset.gate!, pose: one.dataset.pose as Pose }));
      setSize({ high: main.offsetHeight, gates });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(main);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!size.high) return;
    const main = document.getElementById('main')!;
    const mountain = document.querySelector<HTMLElement>('.hero');
    let frame = 0;
    const draw = (y: number) => {
      place.current = y;
      done.current!.style.height = `${y}px`;
      hare.current!.style.transform = `translate(${middle(y)}px, ${y}px) rotate(${(Math.cos((y / 430) * Math.PI * 2) * -9).toFixed(1)}deg)`;
      [-1, 1].forEach((side, i) => {
        const on = (to: number): Point => [middle(to) + HALF * side, to];
        skis.current!.children[i].setAttribute('d', skiShape([on(y - 46), on(y - 24), on(y - 2), on(y + 20)], 7));
      });
    };
    const aim = () => {
      const room = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const share = Math.min(1, Math.max(0, scrollY / room));
      document.documentElement.style.setProperty('--run', String(share));
      const y = scrollY - main.offsetTop + innerHeight * (0.34 + 0.4 * share);
      const passed = Math.max(0, size.gates.findLastIndex((gate) => gate.y <= y + 30));
      setAt(passed);
      // The hare on the first screen and the one on the tracks are the same hare.
      const away = !mountain || scrollY > mountain.offsetHeight * 0.45;
      setOut(away);
      mountain?.classList.toggle('left', away);
      return still ? size.gates[passed]?.y ?? 0 : Math.min(size.high - 90, Math.max(60, y));
    };
    const step = () => {
      const to = aim();
      const gap = to - place.current;
      draw(still || Math.abs(gap) < 0.6 || Math.abs(gap) > innerHeight * 1.5 ? to : place.current + gap * 0.16);
      frame = Math.abs(to - place.current) > 0.5 ? requestAnimationFrame(step) : 0;
    };
    const wake = () => { frame ||= requestAnimationFrame(step); };
    wake();
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', wake); removeEventListener('resize', wake); };
  }, [size, still]);

  const paths = useMemo(() => [track(-1, size.high), track(1, size.high)], [size.high]);
  const rails = (colour: string) => <svg width={WIDE} height={size.high} fill="none" stroke={colour} strokeWidth="3.6" strokeLinecap="round">{paths.map((d) => <path key={d.slice(0, 12)} d={d} />)}</svg>;
  return (
    <>
      {rails('var(--alp-groove)')}
      <div ref={done} className="rail-done">{rails('var(--alp-run)')}</div>
      <svg width={WIDE} height={size.high} className="rail-skis"><defs><linearGradient id="rail-ski" x1="0" x2="0" y1="0" y2="1"><stop style={{ stopColor: 'var(--alp-tip)' }} /><stop offset="1" style={{ stopColor: 'var(--alp-tail)' }} /></linearGradient></defs><g ref={skis} fill="url(#rail-ski)" stroke="url(#rail-ski)" strokeWidth="4.4" strokeLinejoin="round"><path /><path /></g></svg>
      {size.gates.map(({ y, id, name }, i) => <a key={id} href={`#${id}`} tabIndex={-1} className={`gate${i <= at ? ' past' : ''}`} style={{ top: y, left: middle(y) + (i % 2 ? -1 : 1) * 32 }}><span>{name}</span></a>)}
      <div ref={hare} className={`rail-hare${out ? ' out' : ''}`}><div><Sunguch pose={size.gates[at]?.pose ?? 'rest'} small /></div><b>{at + 1}<i>/{size.gates.length}</i></b></div>
    </>
  );
};

const show = (home: HTMLElement, what: React.ReactNode) => { home.replaceChildren(); createRoot(home).render(<Ski>{what}</Ski>); };
for (const home of document.querySelectorAll<HTMLElement>('[data-ski]')) {
  const { ski, text = '', piece = '', seconds, touches = '', phone, phones = '', says } = home.dataset;
  if (ski === 'try') show(home, <Try />);
  else if (ski === 'first') show(home, <First />);
  else if (ski === 'fan') show(home, <Fan />);
  else if (ski === 'looks') show(home, <Looks />);
  else if (ski === 'friend') show(home, <Friend />);
  else if (ski === 'offline') show(home, <Offline />);
  else if (ski === 'windows') show(home, <Windows canBlank={home.dataset.blank !== undefined} />);
  else if (ski === 'pair') show(home, <Pair start={text} label={home.dataset.label} />);
  else if (ski === 'moves') show(home, <Moves />);
  else if (ski === 'five') show(home, <Five start={text} />);
  else if (ski === 'reader') show(home, <Reader />);
  else if (ski === 'remote') show(home, <Remote read={read} />);
  else if (ski === 'poses') show(home, <Poses />);
  else if (ski === 'slide') show(home, <Slide text={text} />);
  else if (ski === 'phones') show(home, <Phones phones={phones.split(' ')} />);
  else if (ski === 'player') show(home, <Player name={piece} seconds={Number(seconds)} touches={touches.split(' ').map(Number)} home={home} />);
  else if (ski === 'piece') show(home, <Piece name={piece} phone={phone} says={says} />);
}
const rail = document.querySelector<HTMLElement>('[data-rail]');
if (rail) show(rail, <Rail />);
