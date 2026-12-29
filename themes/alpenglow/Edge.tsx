import React, { useLayoutEffect, useRef } from 'react';
import { useSeconds } from '../../src/view/useSeconds';
import type { Place } from '../../src/theme';
import { skiShape, type Point } from './sunguch/ski';

// Two ski tracks run down the left of every slide, with a gate for each scene.
// The skis move down them as the talk goes on.

const TOP = 96;
const BOTTOM = 930;
const FIRST = TOP + 60;
const MOST_GATES = 16;
const MOVE = 0.7;

const middle = (y: number) => 92 + 20 * Math.sin(((y - TOP) / (BOTTOM - TOP)) * Math.PI * 4);
const rail = (side: 1 | -1, to: number) => {
  let d = `M${(middle(0) + 21 * side).toFixed(1)} 0`;
  for (let y = 8; y <= to; y += 8) d += `L${(middle(y) + 21 * side).toFixed(1)} ${y}`;
  return d;
};
const WHOLE = rail(-1, 1080) + rail(1, 1080);

/** From 0 at the first slide to 1 at the last step. */
export const progress = ({ scene, scenes, beat, beats }: Place): number => {
  const steps = scene + beat / Math.max(1, beats);
  const end = scenes - 1 + (scene === scenes - 1 ? (beats - 1) / Math.max(1, beats) : 0);
  return end > 0 ? Math.min(1, steps / end) : 1;
};
const before = (place: Place): number =>
  place.beat > 0 ? progress({ ...place, beat: place.beat - 1 }) : place.scene > 0 ? progress({ ...place, scene: place.scene - 1 }) : 0;

export const Edge: React.FC<Place> = (place) => {
  const { scene, scenes, time } = place;
  const to = progress(place);
  const seconds = useSeconds(to, (now) => (now < MOVE ? now : Infinity), time);
  const drawn = useRef<{ to: number; from: number; at: number }>({ to, from: to, at: to });
  if (drawn.current.to !== to) drawn.current = { to, from: drawn.current.at, at: drawn.current.at };
  const from = time === undefined ? drawn.current.from : before(place);
  const share = Math.min(1, seconds / MOVE);
  const at = from + (to - from) * (1 - (1 - share) ** 3);
  useLayoutEffect(() => { drawn.current.at = at; });

  const room = BOTTOM - FIRST;
  const here = FIRST + room * at;
  const every = Math.ceil(scenes / MOST_GATES);
  return (
    <svg viewBox="0 0 1920 1080" aria-hidden="true">
      <g fill="none" strokeWidth="7" strokeLinecap="round">
        <path d={WHOLE} stroke="var(--alp-groove)" />
        <path d={rail(-1, here) + rail(1, here)} stroke="var(--alp-run)" />
      </g>
      {Array.from({ length: scenes }, (_, i) => {
        if (i % every || scenes === 1) return null;
        const y = FIRST + room * (i / (scenes - 1)) - 40;
        const side = (i / every) % 2 ? -1 : 1;
        return <circle key={i} cx={middle(y + 40) + side * 46} cy={y} r="6" strokeWidth="3" style={{ fill: i <= scene ? 'var(--alp-run)' : 'var(--ski-board)', stroke: 'var(--alp-run)' }} />;
      })}
      <linearGradient id="alpenglow-ski" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={here - 100} y2={here + 14}>
        <stop style={{ stopColor: 'var(--alp-tip)' }} /><stop offset="1" style={{ stopColor: 'var(--alp-tail)' }} />
      </linearGradient>
      {[-1, 1].map((side) => {
        const on = (y: number): Point => [middle(y) + 21 * side, y];
        return <path key={side} d={skiShape([on(here - 100), on(here - 62), on(here - 24), on(here + 14)], 13)} fill="url(#alpenglow-ski)" stroke="url(#alpenglow-ski)" strokeWidth="8" strokeLinejoin="round" />;
      })}
      <rect x="44" y="968" width="112" height="52" rx="14" fill="var(--ski-board)" />
      <text x="100" y="1006" textAnchor="middle" className="alp-count">{scene + 1}<tspan>/{scenes}</tspan></text>
    </svg>
  );
};
