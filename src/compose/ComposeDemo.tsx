import React, { useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { OnStage, useSki, type DemoProps } from '../context';
import { demoReducer, demoStart, readMessage, type DemoPlace } from './demoState';
import { tellDemoKeyboard } from './useDemoKeyboard';

// Shows a piece built in Compose: live, as a clip, or as a still. The files
// come from exporter/ (see its README).

export interface ComposePiece {
  name: string;
  title: string;
  alt: string;
  width: number;
  height: number;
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

export const ComposeDemo: React.FC<DemoProps & { piece: ComposePiece }> = ({ piece, stage, show, shown = true }) => {
  const { noun, artifacts } = useSki();
  const app = `${artifacts}/_app`;
  const realStage = useContext(OnStage);
  const place: DemoPlace = !stage ? 'reader' : realStage ? 'stage' : 'preview';
  const [live, setLive] = useState<Build | null | undefined>(undefined);
  const [small] = useState(() => window.matchMedia(SMALL).matches);
  const { start, offers } = demoStart({ place, show, small, liveBuilt: Boolean(live) });
  const [state, send] = useReducer(demoReducer, { showing: 'still', waiting: false, broken: [] });
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (place !== 'preview') void findBuild(app).then(setLive);
  }, [place, app]);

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
  return (
    <figure className="ski-compose">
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
      </div>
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
