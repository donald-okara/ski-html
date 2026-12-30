import React, { useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { OnStage, useSki, type DemoProps } from '../context';
import { DemoPicture } from './DemoPicture';
import { demoReducer, demoStart, fitsByHeight, liveFolder, readMessage, type DemoPlace } from './demoState';
import { framesOf } from './frames';
import { correctFingers, handsOn } from './hands';
import { PhoneFrame } from './PhoneFrame';
import { outerSize, phoneFor } from './phones';
import { share, Together, type Running } from './together';
import { TouchDot, type Dot } from './TouchDot';
import { nthOf, readUse } from './use';
import { tellDemoKeyboard } from './useDemoKeyboard';

// Shows a piece built in Compose: live, as a clip, or as a still. The files
// come from the Gradle plugin in compose-plugin/, or from exporter/ (see its README).

export interface ComposePiece {
  name: string;
  title: string;
  alt: string;
  width: number;
  height: number;
  /** A whole screen of an app. It gets a phone around it, unless the writer says no. */
  fullScreen?: boolean;
  /** The colour of the clock at the top of a full screen. */
  statusBar?: 'dark' | 'light';
  /** True when it was exported in the dark theme. */
  dark?: boolean;
  /** Where its live build is, inside the folder of the pieces. "_app" if it doesn't say. */
  live?: string;
  /** False, with a reason, when it can only be a clip or a still. Not `chosen` when nobody asked for it in the export. */
  interactive?: { available: boolean; chosen?: boolean; reason?: string };
  /** The same for the clip. Exports from before this say nothing, and have one. */
  video?: { available: boolean; chosen?: boolean; reason?: string };
  /** Where these two are, when they aren't in the folder of the pieces. */
  still?: string;
  clip?: string;
}

/** On stage nobody can wait. A reader on a slow connection asked to. */
const PATIENCE = { stage: 5_000, reader: 45_000 };

interface Build {
  megabytes: number;
}
const builds: Record<string, Promise<Build | null>> = {};
/** Details of the live build, or null when this site doesn't have it. */
const findBuild = (app: string) =>
  // A page opened from the disk may not load other pages, so it never has one.
  (builds[app] ??= window.location.protocol === 'file:' ? Promise.resolve(null) : fetch(`${app}/build.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Build>) : null))
    .catch(() => null));

const SMALL = '(max-width: 767px)';

export const ComposeDemo: React.FC<DemoProps & { piece: ComposePiece }> = ({ piece, stage = false, show, frame: around, shown = true }) => {
  const { noun, artifacts } = useSki();
  const folder = liveFolder(piece);
  const app = folder && `${artifacts}/${folder}`;
  const realStage = useContext(OnStage);
  const place: DemoPlace = !stage ? 'reader' : realStage ? 'stage' : 'preview';
  const [live, setLive] = useState<Build | null | undefined>(undefined);
  const [small] = useState(() => window.matchMedia(SMALL).matches);
  const noClip = piece.video?.available === false;
  const { start, offers } = demoStart({ place, show, small, liveBuilt: Boolean(live), noClip });
  // A clip that was never made is as good as a broken one: the still takes its place.
  const [state, send] = useReducer(demoReducer, { showing: 'still', waiting: false, broken: noClip ? ['clip'] : [] });
  const frame = useRef<HTMLIFrameElement>(null);
  const figure = useRef<HTMLElement>(null);
  const dot = useRef<Dot>(null);
  const mine = useRef<Running | null>(null);
  const together = useContext(Together);

  useEffect(() => {
    if (!app) setLive(null);
    else if (place !== 'preview' || together?.me === 'presenter') void findBuild(app).then(setLive);
  }, [place, app, together?.me]);

  // Starts when its step appears, and goes back to the picture when it leaves.
  useEffect(() => {
    if (place === 'stage') send({ type: 'ask', version: shown ? start : 'still' });
  }, [place, shown, start]);

  const wantsLive = state.waiting || state.showing === 'live';

  useEffect(() => {
    if (!state.waiting) return;
    if (live === null) return send({ type: 'failed', version: 'live' });
    const timer = setTimeout(() => send({ type: 'failed', version: 'live' }), place === 'stage' ? PATIENCE.stage : PATIENCE.reader);
    return () => clearTimeout(timer);
  }, [state.waiting, live, place]);

  useEffect(() => {
    if (!wantsLive) return;
    const onMessage = (e: MessageEvent) => {
      const inside = frame.current?.contentWindow;
      if (!inside || e.source !== inside || e.origin !== window.location.origin) return;
      const message = readMessage(e.data);
      if (message?.type === 'ready') {
        send({ type: 'ready' });
        // A page can take the keyboard while it loads. Only a reader who asked
        // for the piece gets it straight away; on stage it takes a click.
        if (place === 'reader') inside.focus();
        else giveBack();
      } else if (message?.type === 'failed') {
        console.warn(`Compose piece "${piece.name}" failed: ${message.reason}`);
        send({ type: 'failed', version: 'live' });
      } else if (message?.type === 'key') {
        if (message.key === 'Escape') giveBack();
        // The page listens for its keys on the window, whichever page it is.
        else window.dispatchEvent(new KeyboardEvent('keydown', { key: message.key, cancelable: true }));
      }
    };
    const giveBack = () => {
      frame.current?.blur();
      window.focus();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [wantsLive, place, piece.name]);

  // The presenter window can show a picture of this demo, and be used in its place.
  const other = together?.me === 'slides' && place === 'stage' ? together.other : null;
  const running = wantsLive && Boolean(live) && place === 'stage';
  useEffect(() => {
    const box = frame.current;
    const page = box?.contentWindow;
    if (!running || !page || !figure.current) return;
    const frames = framesOf(page);
    mine.current = { figure: figure.current, frames, ready: false };
    const forget = share(mine.current, nthOf);
    const loaded = () => {
      frames.again();
      correctFingers(page);
    };
    if (page.document.readyState === 'complete' && page.location.href !== 'about:blank') loaded();
    box.addEventListener('load', loaded);
    return () => {
      box.removeEventListener('load', loaded);
      forget();
      mine.current = null;
    };
  }, [running]);
  useEffect(() => {
    if (mine.current) mine.current.ready = state.showing === 'live';
  }, [running, state.showing]);
  useEffect(() => {
    const box = frame.current;
    const page = box?.contentWindow;
    if (!other || !page || state.showing !== 'live') return;
    const hands = handsOn(page);
    /** Someone pressed it in this window last. */
    let here = false;
    const onHere = (e: Event) => { here ||= e.isTrusted; };
    page.addEventListener('pointerdown', onHere, true);
    const onUse = (e: MessageEvent) => {
      if (e.source !== other || e.origin !== window.location.origin) return;
      const use = readUse(e.data);
      const at = figure.current;
      if (!use || !at || use.demo !== piece.name || use.nth !== nthOf(at)) return;
      if (use.what === 'leave') {
        hands.lift();
        dot.current?.up();
        // Not when someone is using it here. Asking for the window itself would bring it to the front.
        if (!here) box.blur();
        return;
      }
      // While the slides change, a press would land on something that moves.
      if ((use.what === 'down' || use.what === 'hover' || use.what === 'wheel') && at.closest('.ski-stage')?.querySelector(':scope > .ski-ghost')) return;
      if (!hands.use(use)) return;
      if (use.what === 'down') {
        here = false;
        dot.current?.down(use.x, use.y);
      }
      else if (use.what === 'move') dot.current?.move(use.x, use.y);
      else if (use.what === 'up' || use.what === 'cancel') dot.current?.up();
    };
    window.addEventListener('message', onUse);
    return () => {
      window.removeEventListener('message', onUse);
      page.removeEventListener('pointerdown', onHere, true);
      hands.lift();
      dot.current?.up();
    };
  }, [other, state.showing, piece.name]);

  // Lets the presenter window say who has the keyboard.
  useEffect(() => {
    const inside = frame.current?.contentWindow;
    if (state.showing !== 'live' || place !== 'stage' || !inside) return;
    const took = () => tellDemoKeyboard(true);
    const gave = () => tellDemoKeyboard(false);
    inside.addEventListener('focus', took);
    inside.addEventListener('blur', gave);
    return () => {
      inside.removeEventListener('focus', took);
      inside.removeEventListener('blur', gave);
      gave();
    };
  }, [state.showing, place]);

  // L swaps live and the clip on stage.
  const swap = useCallback(() => send({ type: 'ask', version: state.showing === 'live' || state.waiting ? 'clip' : 'live' }), [state]);
  useEffect(() => {
    if (place !== 'stage' || !shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'l' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) swap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [place, shown, swap]);

  const { still = `${artifacts}/${piece.name}/still.png`, clip = `${artifacts}/${piece.name}/clip.mp4` } = piece;
  const phone = phoneFor(piece, around);
  const outer = outerSize(piece, phone);
  const fits = fitsByHeight(outer, stage);
  const tall = outer.width < outer.height * 0.8;
  const screen = (
    <div className="ski-compose-screen" style={{ aspectRatio: `${piece.width} / ${piece.height}` }}>
      <img src={still} alt={piece.alt} width={piece.width} height={piece.height} />
      {state.showing === 'clip' && (
        <video
          src={clip} poster={still} aria-label={`${piece.title}, silent video`}
          autoPlay muted playsInline controls={place === 'reader'}
          onError={() => send({ type: 'failed', version: 'clip' })}
        />
      )}
      {wantsLive && live && (
        <iframe
          ref={frame} src={`${app}/index.html?demo=${piece.name}`} title={`${piece.title}, live`}
          style={{ opacity: state.showing === 'live' ? 1 : 0 }}
        />
      )}
      {other && state.showing === 'live' && <TouchDot ref={dot} />}
      {place === 'preview' && together?.me === 'presenter' && shown && <DemoPicture name={piece.name} title={piece.title} live={show === 'live' && Boolean(live)} />}
    </div>
  );
  return (
    <figure ref={figure} data-piece={piece.name} className={`ski-compose${fits ? ' ski-compose-fits' : ''}${tall ? ' ski-compose-tall' : ''}`} style={{ '--ski-shape': outer.width / outer.height } as React.CSSProperties}>
      <div className="ski-compose-size">{phone ? <PhoneFrame phone={phone} piece={piece}>{screen}</PhoneFrame> : screen}</div>
      {offers.length > 0 && (
        <figcaption>
          {offers.includes('live') && !wantsLive && !state.broken.includes('live') && (
            <button type="button" onClick={() => send({ type: 'ask', version: 'live' })}>Try it live ({live?.megabytes} MB)</button>
          )}
          {state.showing !== 'clip' && !wantsLive && !state.broken.includes('clip') && (
            <button type="button" onClick={() => send({ type: 'ask', version: 'clip' })}>Play the clip</button>
          )}
          {wantsLive && <button type="button" onClick={() => send({ type: 'ask', version: 'still' })}>Close</button>}
          <span role="status">
            {state.waiting ? 'Loading…' : state.showing === 'live' ? `Esc gives the keyboard back to the ${noun}.` : ''}
          </span>
        </figcaption>
      )}
    </figure>
  );
};
