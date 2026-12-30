import React, { createContext, Suspense, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { OnStage, useSki } from '../context';
import type { Step } from '../deck/steps';
import { moveBetween, pairUp, type Move } from '../deck/transitions';
import type { Block, ParsedDeck } from '../format/types';
import { Safely } from './Safely';
import { Missing } from './SceneContent';

// A demo that is on two slides in a row goes along to the next one, so a live app keeps running and a clip plays on.
// Each demo lives in a small box of its own, and the slide only has a place for that box. A deck without transitions has none of this.

/** The boxes by place, "step-thing", for the slide that is drawn inside. */
export const Carried = createContext<Map<string, HTMLElement> | null>(null);

type Demo = Extract<Block, { kind: 'demo' }>;
export interface Piece {
  id: number;
  at: string;
  demo: Demo;
  shown: boolean;
  host: HTMLElement;
  /** On the slide before, and still in sight until the transition is over. */
  leaving?: true;
}
export interface Held extends Step {
  deck: ParsedDeck;
  /** How this slide came in. */
  move?: Move;
  pieces: Piece[];
}
export interface CarriedDemos {
  held: Held;
  homes: Map<string, HTMLElement>;
  /** Lets go of what was on the slide before. */
  drop: () => void;
}

/** Moving a page inside a page starts it again, except in browsers that can move it in one go. */
const canTravel = (host: HTMLElement) => 'moveBefore' in Element.prototype || !host.querySelector('iframe');

/** Puts something in another place without stopping it, if the browser can. */
export const put = (into: Element, what: HTMLElement) => {
  if (what.parentNode === into) return;
  const all = into as Element & { moveBefore?: (what: Node, before: Node | null) => void };
  if (all.moveBefore && what.isConnected && into.isConnected) return all.moveBefore(what, null);
  const playing = [...what.querySelectorAll('video')].filter((video) => what.isConnected && !video.paused && !video.ended);
  into.append(what);
  for (const video of playing) void video.play().catch(() => undefined);
};

const newBox = (): HTMLElement => {
  const box = document.createElement('div');
  box.style.display = 'contents';
  return box;
};

let last = 0;
/** The demos for this step. Which are the same as before, which are new, and which are about to go. */
export const follow = (deck: ParsedDeck, { scene, beat }: Step, before?: Held, travels = canTravel, box = newBox): Held => {
  const places = deck.scenes[scene].beats.flatMap(({ blocks }, b) => blocks.flatMap((demo, i) => (demo.kind === 'demo' ? [{ at: `${b}-${i}`, demo, shown: b <= beat }] : [])));
  const here = before?.pieces.filter(({ leaving }) => !leaving) ?? [];
  const stays = before?.scene === scene;
  const move = before && (stays ? before.move : moveBetween(deck, before.scene, scene));
  // On the same slide a demo stays where it is. Into a new one it only goes along if it was in sight, and is again.
  const free = stays ? here : move?.kind === 'morph' ? here.filter(({ shown, host }) => shown && travels(host)) : [];
  const key = ({ at, demo, shown }: Pick<Piece, 'at' | 'demo' | 'shown'>) => (stays ? `${at} ${demo.name}` : shown ? demo.name : '');
  const from = pairUp(free.map(key), places.map(key));
  const pieces = places.map((place, i): Piece => {
    const old = from[i] === undefined ? undefined : free[from[i]];
    if (old) return { ...place, id: old.id, host: old.host };
    return { ...place, id: ++last, host: box() };
  });
  const left = stays ? before!.pieces.filter(({ leaving }) => leaving) : move ? here.filter(({ id }) => !pieces.some((one) => one.id === id)).map((one) => ({ ...one, leaving: true as const })) : [];
  return { deck, scene, beat, ...(move && { move }), pieces: [...pieces, ...left] };
};

/** The demos of the slide on show, and of the one that leaves. null where nothing moves: a preview, or a deck without transitions. */
export const useCarried = (deck: ParsedDeck, step: Step, audience: boolean): CarriedDemos | null => {
  const on = audience && deck.scenes.some(({ transition }) => transition);
  const [state, setState] = useState<Held | null>(null);
  let held = state;
  if (on && (held?.deck !== deck || held.scene !== step.scene || held.beat !== step.beat)) setState(held = follow(deck, step, held ?? undefined));
  const drop = useCallback(() => setState((now) => (now?.pieces.some(({ leaving }) => leaving) ? { ...now, pieces: now.pieces.filter(({ leaving }) => !leaving) } : now)), []);
  if (!on || !held) return null;
  return { held, homes: new Map(held.pieces.filter(({ leaving }) => !leaving).map(({ at, host }) => [at, host])), drop };
};

/** A demo's place on a slide. */
export const Carry: React.FC<{ home: HTMLElement }> = ({ home }) => {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => put(place.current!, home), [home]);
  return <div ref={place} style={{ display: 'contents' }} />;
};

/** The demos themselves, each in its own box. */
export const DemosInBoxes: React.FC<{ carried: CarriedDemos }> = ({ carried: { held } }) => {
  const { demos } = useSki();
  return held.pieces.map(({ id, demo, shown, host }) => {
    const Demo = Object.hasOwn(demos, demo.name) ? demos[demo.name] : undefined;
    return Demo && createPortal(
      <OnStage value><Safely instead={<Missing what="demo" />}><Suspense fallback={null}><Demo stage show={demo.show} frame={demo.frame} shown={shown} /></Suspense></Safely></OnStage>,
      host, String(id)
    );
  });
};
