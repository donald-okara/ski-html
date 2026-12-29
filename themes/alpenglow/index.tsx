import React from 'react';
import { defineTheme, type BoxProps } from '../../src/theme';
import { NotchFrame } from '../../src/view/NotchFrame';
import { cues } from './cues';
import { Edge } from './Edge';
import { Peak } from './Peak';
import { sunguch } from './sunguch';

// Alpenglow, the look Ski comes with. One thing on each slide glows: the peak,
// the newest point, the bar or the line of code that matters.
// Colours, type and surfaces are in theme.css, in light and dusk.

/** The two skis that draw the frame, seen from above. */
const Skis: React.FC = () => (
  <g fill="var(--alp-tail)"><rect x="-44" y="-13" width="44" height="9" rx="3" /><rect x="-44" y="4" width="44" height="9" rx="3" /></g>
);
const Pair: React.FC = () => (
  <svg viewBox="0 0 34 44" aria-hidden="true" className="alp-pair"><rect width="12" height="44" rx="4" /><rect x="22" width="12" height="44" rx="4" /></svg>
);

const Box: React.FC<BoxProps> = ({ kind, label, note, stage, children }) =>
  kind === 'qr'
    ? <NotchFrame stage={stage} head={<Skis />} label={<Pair />} note="Scan me">{children}</NotchFrame>
    : <NotchFrame stage={stage} head={<Skis />} label={label} note={note}>{children}</NotchFrame>;

const ChartGlow: React.FC = () => (
  <linearGradient id="alpenglow-bar" x1="0" x2="1" y1="0" y2="0">
    <stop style={{ stopColor: 'var(--alp-tip)' }} /><stop offset="1" style={{ stopColor: 'var(--alp-tail)' }} />
  </linearGradient>
);

export const alpenglow = defineTheme({
  id: 'ski',
  name: 'Ski (classic)',
  dark: true,
  chart: {
    series: ['var(--alp-series-1)', 'var(--alp-series-2)', 'var(--alp-series-3)', 'var(--alp-series-4)'],
    highlight: 'url(#alpenglow-bar)',
    quiet: 'var(--alp-run)',
    Defs: ChartGlow,
  },
  parts: { Edge, Title: Peak, Box },
  character: sunguch,
  cues,
});

export default alpenglow;
export { cues } from './cues';
export { POSES, POSE_USES, rigAt, type Pose, type Rig } from './sunguch/rig';
export { Sunguch, SunguchArt, SunguchIcon } from './sunguch/Sunguch';
export { sunguch };
