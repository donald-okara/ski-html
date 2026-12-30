import React, { useLayoutEffect, useRef, useState } from 'react';
import type { ParsedDeck, Scene } from '../format/types';
import { isTitleScene } from '../format/codeInfo';
import { accent, OnStage, useSki, themed } from '../context';
import type { Step } from '../deck/steps';
import { Bubble } from './Bubble';
import { Carried, DemosInBoxes, useCarried } from './Carried';
import { CharacterSpot, PairSpot, speechIn, usePlaced } from './CharacterSpot';
import { Before, useMoves } from './moves';
import { Safely } from './Safely';
import { SceneContent } from './SceneContent';

const WIDTH = 1920;
const HEIGHT = 1080;
const ROOM = HEIGHT - 2 * 84;
/** Above two characters. The rest of the height is theirs: see .ski-canvas-two in ski.css. */
const ROOM_ABOVE_TWO = HEIGHT - 70 - 430;
const SMALLEST = 0.4;

/** One demo with words. If it is tall, the words go beside it: see .ski-beside in ski.css. */
const hasOneDemo = ({ title, beats }: Scene) => {
  const blocks = beats.flatMap((beat) => beat.blocks);
  return blocks.filter(({ kind }) => kind === 'demo').length === 1 && (Boolean(title) || blocks.length > 1);
};

interface StageProps {
  deck: ParsedDeck;
  step: Step;
  showProblems?: boolean;
  /** True for the window an audience sees, where Compose pieces play. Previews show their stills. */
  audience?: boolean;
  /** How far type had to shrink for this scene to fit. 1 means full size. */
  onFit?: (zoom: number) => void;
  /** The same for what a character says. 0 when some of it still doesn't fit. */
  onLineFit?: (zoom: number) => void;
  /** Bigger or smaller type. It still shrinks to stay on the slide. */
  textZoom?: number;
  /** Shows faintly what is still to come in the scene. */
  peek?: boolean;
  /** Seconds since this step appeared. Drawings then show that moment, whatever the real clock says. */
  time?: number;
}

/** A 1920x1080 canvas scaled to fill its parent, so it looks the same everywhere. */
export const Stage: React.FC<StageProps> = themed(({ deck, step, showProblems, audience = false, onFit, onLineFit, textZoom = 1, peek = false, time }) => {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const fitNow = useRef<(() => void) | null>(null);
  const [scale, setScale] = useState(0);
  const report = useRef(onFit);
  report.current = onFit;

  const scene = deck.scenes[step.scene];
  const { theme } = useSki();
  const carried = useCarried(deck, step, audience);
  const tone = accent(theme, step.scene);
  const { Edge, Title } = theme.parts ?? {};
  const isTitle = Boolean(Title) && isTitleScene(scene, step.scene);
  const beside = hasOneDemo(scene);
  const place = { scene: step.scene, scenes: deck.scenes.length, beat: step.beat, beats: scene.beats.length, time };
  const before = time === undefined ? undefined : (scene.beats[step.beat - 1] ?? deck.scenes[step.scene - 1]?.beats.at(-1));
  const placed = usePlaced()(scene);
  const two = placed.length > 1;
  const beat = scene.beats[step.beat];
  const speech = speechIn(placed, beat);
  const spot = { beat, speech, step: step.beat, time, before };
  const room = two ? ROOM_ABOVE_TWO : ROOM;

  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return;
    const measure = () => setScale(Math.min(el.clientWidth / WIDTH, el.clientHeight / HEIGHT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Hidden beats already take up their space, so the size is settled for the
  // whole scene and never changes in the middle of a take.
  useLayoutEffect(() => {
    const el = content.current;
    const board = canvas.current;
    if (!el || !board || !scale) return;
    const fit = () => {
      const unit = board.getBoundingClientRect().height / HEIGHT;
      let zoom = textZoom;
      el.style.zoom = String(zoom);
      const tooWide = () => (textZoom > 1 || isTitle || beside) && el.scrollWidth > el.clientWidth + 1;
      while (zoom > SMALLEST && (el.getBoundingClientRect().height / unit > room + 1 || tooWide())) {
        zoom = Math.round((zoom - 0.05) * 100) / 100;
        el.style.zoom = String(zoom);
      }
      report.current?.(zoom);
    };
    fit();
    fitNow.current = fit;
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [scene, scale, textZoom, isTitle, beside, room]);

  // Below the one above, so it starts from sizes that are settled.
  const beforeNext = useMoves({ holder, canvas, scene: step.scene, size: `${scale} ${textZoom}`, fit: fitNow, carried });

  return (
    <div ref={holder} className={peek ? 'ski ski-stage ski-peek' : 'ski ski-stage'}>
      <div
        ref={canvas}
        className={`ski-canvas ${tone.className}${isTitle ? ' ski-canvas-title' : ''}${two ? ' ski-canvas-two' : placed[0]?.side === 'left' ? ' ski-canvas-left' : ''}`}
        style={{ ...tone.style, width: WIDTH, height: HEIGHT, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {isTitle && Title && <div className="ski-canvas-layer" data-layer="title"><Safely><Title {...place} /></Safely></div>}
        {Edge && <div className="ski-canvas-layer" data-layer="edge"><Safely><Edge {...place} /></Safely></div>}
        <div className="ski-canvas-content">
          <div key={step.scene} ref={content} className={`ski-scene ski-canvas-scene${beside ? ' ski-beside' : ''}`}>
            <OnStage value={audience}><Carried value={carried?.homes ?? null}><SceneContent scene={scene} beatIndex={step.beat} stage reserve showProblems={showProblems} /></Carried></OnStage>
          </div>
        </div>
        {two ? <PairSpot placed={placed} className="ski-canvas-pair" stage onFit={onLineFit} {...spot} />
          : placed[0] && <CharacterSpot placed={placed[0]} className="ski-canvas-character" bubble={scene.beats.some((one) => one.says) && <Bubble speech={speech} stage onFit={onLineFit} />} {...spot} />}
      </div>
      {carried && <><DemosInBoxes carried={carried} /><Before at={step.scene} run={beforeNext} /></>}
    </div>
  );
});
