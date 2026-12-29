import React, { useId, useLayoutEffect, useRef } from 'react';
import { useSeconds } from '../../../src/view/useSeconds';
import { mouthOf, nextChange, rigAt, SETTLED, type Mouth, type Pose, type Rig } from './rig';
import { skiShape, straight, type Curve } from './ski';

// Colours are CSS variables, so a theme can change them. These are the fallbacks:
// a dark summer coat, for light slides.
const TIP = 'var(--sunguch-tip, #9565df)';
const TAIL = 'var(--sunguch-tail, #e0521b)';
const COAT = 'var(--sunguch-coat, #41205a)';
const FACE = 'var(--sunguch-face, #f8f1fd)';
const EYE = 'var(--sunguch-eye, #2a1038)';
const NOSE = 'var(--sunguch-nose, #b23a6b)';
const BLUSH = 'var(--sunguch-blush, #f2b9a4)';

/** A colour part of the way down a ski. */
const fade = (share: number) => (share <= 0 ? TIP : share >= 1 ? TAIL : `color-mix(in srgb, ${TAIL} ${Math.round(share * 100)}%, ${TIP})`);

const Ski: React.FC<{ curve: Curve; from?: number; to?: number; width?: number }> = ({ curve, from = 0, to = 1, width = 40 }) => {
  const id = useId();
  const [[x1, y1], , , [x2, y2]] = curve;
  return (
    <>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
        <stop style={{ stopColor: fade(from) }} /><stop offset="1" style={{ stopColor: fade(to) }} />
      </linearGradient>
      <path d={skiShape(curve, width)} fill={`url(#${id})`} stroke={`url(#${id})`} strokeWidth={width * 0.62} strokeLinejoin="round" />
    </>
  );
};

const Eye: React.FC<{ side: 1 | -1; rig: Rig }> = ({ side, rig }) => {
  const x = side * 33 + rig.lookX;
  const y = 222 + rig.lookY;
  if (rig.happy >= 0.5) {
    const bend = (rig.happy - 0.5) * 2;
    return <path d={`M${x - 12} ${y + 5 * bend}Q${x} ${y - 15 * bend} ${x + 12} ${y + 5 * bend}`} fill="none" stroke={EYE} strokeWidth="7.5" strokeLinecap="round" />;
  }
  const height = Math.max(1.6, rig.eyeHeight * (1 - 1.7 * rig.happy));
  return (
    <>
      <ellipse cx={x} cy={y} rx={rig.eyeWidth} ry={height} fill={EYE} />
      {height > 9 && <circle cx={x + rig.glintX} cy={y + rig.glintY} r={rig.eyeWidth > 13 ? 5 : 3.8} fill="#fff" />}
    </>
  );
};

/** Two front teeth, which are the two skis again, very small. */
const Teeth: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g fill="#fff" stroke={EYE} strokeWidth="3">
    <rect x={x - 8.5} y={y} width="8.5" height="14" rx="2.5" />
    <rect x={x} y={y} width="8.5" height="14" rx="2.5" />
  </g>
);

const MouthShape: React.FC<{ kind: Mouth; x: number; y: number }> = ({ kind, x, y }) => {
  const line = { fill: 'none', stroke: EYE, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  if (kind === 'open') {
    return (
      <>
        <path d={`M${x - 17} ${y - 1}H${x + 17}Q${x + 16} ${y + 25} ${x} ${y + 25}T${x - 17} ${y - 1}Z`} fill={EYE} stroke={EYE} strokeWidth="4" strokeLinejoin="round" />
        <rect x={x - 8} y={y - 1} width="6.5" height="11" rx="2" fill="#fff" />
        <rect x={x + 1.5} y={y - 1} width="6.5" height="11" rx="2" fill="#fff" />
      </>
    );
  }
  if (kind === 'round') return <ellipse cx={x} cy={y + 10} rx="8" ry="10.5" fill={EYE} />;
  if (kind === 'unsure') return <path d={`M${x - 9} ${y + 6}Q${x + 2} ${y} ${x + 12} ${y + 5}`} {...line} />;
  return <><Teeth x={x} y={y + 4} /><path d={`M${x - 17} ${y}Q${x - 8} ${y + 10} ${x} ${y}Q${x + 8} ${y + 10} ${x + 17} ${y}`} {...line} /></>;
};

const COAT_SHAPE = 'M0 142C50 142 82 164 92 208L110 222L97 233L112 247L102 256C126 284 122 344 70 351Q0 358 -70 351C-122 344 -126 284 -102 256L-112 247L-97 233L-110 222L-92 208C-82 164 -50 142 0 142Z';
const FACE_SHAPE = 'M0 184C44 180 74 196 79 230C84 272 48 304 0 304S-84 272 -79 230C-74 196 -44 180 0 184Z';
const TUFT = 'M0-34C14-40 28-30 27-17C39-9 39 9 27 17C28 30 14 40 0 34C-14 40-28 30-27 17C-39 9-39-9-27-17C-28-30-14-40 0-34Z';

const Head: React.FC<{ rig: Rig; mouth: Mouth }> = ({ rig, mouth }) => {
  // Turning round: the face narrows to nothing, then the tail comes into view.
  const facing = Math.cos(Math.PI * rig.turn);
  if (facing <= 0) return <path transform={`translate(0 300) scale(${1.05 * -facing} 1.05)`} fill={FACE} d={TUFT} />;
  const { lookX: x, lookY: y } = rig;
  return (
    <g transform={facing < 1 ? `scale(${facing} 1)` : undefined}>
      <path d={FACE_SHAPE} transform={`translate(${x * 0.45} ${y * 0.3})`} fill={FACE} />
      <ellipse cx={x - 56} cy={250 + y} rx="11" ry="7" fill={BLUSH} />
      <ellipse cx={x + 56} cy={250 + y} rx="11" ry="7" fill={BLUSH} />
      <Eye side={-1} rig={rig} /><Eye side={1} rig={rig} />
      <MouthShape kind={mouth} x={x * 1.15} y={258 + y} />
      <path d={`M${x * 1.15} ${246 + y}V${257 + y}`} stroke={EYE} strokeWidth="5" strokeLinecap="round" />
      <rect x={x * 1.15 - 9} y={237 + y} width="18" height="11" rx="5.5" fill={NOSE} />
    </g>
  );
};

const CONFETTI = [[-112, -44, -24, 0], [-30, -22, 8, 0.5], [62, -22, 30, 1], [-206, 96, -40, 0.8], [208, 100, 34, 0.15], [-46, -78, 40, 1], [30, -92, -20, 0.2]];

/** What a pose adds around the hare. `seconds` lets each one arrive. */
const Marks: React.FC<{ pose: Pose; seconds: number }> = ({ pose, seconds }) => {
  const arrive = (from: number, length = 0.25) => Math.min(1, Math.max(0, (seconds - from) / length));
  const line = (d: string, colour: string, width = 7) => <path d={d} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" />;
  if (pose === 'hello') return <g opacity={arrive(0.35)}>{line('M204 26Q213 52 206 78', TIP)}{line('M227 14Q241 50 229 90', TIP)}</g>;
  if (pose === 'surprised') return <g opacity={arrive(0.05, 0.1)}>{line('M-54 386H54', TIP)}{line('M-34 404H34', TIP, 5)}</g>;
  if (pose === 'celebrate') {
    return (
      <>
        {CONFETTI.map(([x, y, angle, colour], i) => {
          const a = arrive(0.3 + i * 0.05, 0.3);
          return (
            <g key={i} opacity={a} transform={`translate(${x} ${y + (1 - a) * 60}) rotate(${angle * a}) scale(${0.4 + 0.6 * a})`} style={{ fill: fade(colour) }}>
              <rect x="-10" y="-13" width="7" height="26" rx="2.2" /><rect x="3" y="-13" width="7" height="26" rx="2.2" />
            </g>
          );
        })}
      </>
    );
  }
  return null;
};

/** Drawn first, on the ground, so it doesn't move with the hare. */
const Ground: React.FC<{ pose: Pose; seconds: number }> = ({ pose, seconds }) => {
  const a = Math.min(1, seconds / 0.3);
  if (pose === 'typing') {
    return (
      <g opacity={a}>
        <path d="M136 314H292Q300 314 300 322V390H128V322Q128 314 136 314Z" fill={`color-mix(in srgb, ${COAT} 55%, ${TIP})`} />
        <path d="M140 303H268L306 206" fill="none" stroke={COAT} strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M262 288L291 214" stroke={TAIL} strokeWidth="6" strokeLinecap="round" />
      </g>
    );
  }
  if (pose === 'goodbye') {
    return <>{[-1, 1].map((s) => <path key={s} d={`M${71 * s} 392C${76 * s} 412 ${92 * s} 430 ${112 * s} 446`} fill="none" stroke={TAIL} strokeWidth="9" strokeLinecap="round" opacity={0.9 * Math.min(1, Math.max(0, seconds - 0.4) / 0.4)} />)}</>;
  }
  return null;
};

/** One picture: this pose, this many seconds in. Nothing in it moves by itself. */
export const SunguchArt: React.FC<{ pose: Pose; seconds?: number; from?: Rig; small?: boolean; style?: React.CSSProperties }> = ({
  pose, seconds = Infinity, from, small = false, style,
}) => {
  const rig = rigAt(pose, seconds, from);
  const squash = rig.tall === 1 ? '' : ` translate(0 ${356 * (1 - rig.tall)}) scale(${2 - rig.tall} ${rig.tall})`;
  const move = `translate(${rig.shift} ${-rig.hop}) rotate(${rig.tilt} 0 330)${squash}`;
  return (
    <svg viewBox={small ? '-200 -40 400 440' : '-250 -30 560 440'} aria-hidden="true" className="sunguch" style={{ overflow: 'visible', ...style }}>
      <Ground pose={pose} seconds={seconds} />
      <g transform={rig.hop > 0 ? move : `translate(${rig.shift} 0)`}>
        <Ski curve={rig.leftLeg} from={0.64} /><Ski curve={rig.rightLeg} from={0.64} />
      </g>
      <g transform={move}>
        <Ski curve={rig.leftEar} to={0.6} /><Ski curve={rig.rightEar} to={0.6} />
        <path d={COAT_SHAPE} fill={COAT} stroke={COAT} strokeWidth="6" strokeLinejoin="round" />
        <Head rig={rig} mouth={seconds < 0.12 ? 'smile' : mouthOf(pose)} />
      </g>
      {!small && <Marks pose={pose} seconds={seconds} />}
    </svg>
  );
};

/** Sunguch, moving. With `time`, exactly that second instead. */
export const Sunguch: React.FC<{ pose: Pose; before?: Pose; time?: number; small?: boolean }> = ({ pose, before, time, small }) => {
  const last = useRef<{ pose: Pose; rig?: Rig; from?: Rig }>({ pose });
  const seconds = useSeconds(pose, nextChange, time);
  // A pose begins from wherever the one before had got to.
  if (last.current.pose !== pose) last.current = { pose, from: last.current.rig };
  const from = time === undefined ? last.current.from : before && rigAt(before, SETTLED);
  useLayoutEffect(() => { last.current.rig = rigAt(pose, seconds, from); });
  return <SunguchArt pose={pose} seconds={seconds} from={from} small={small} />;
};

/** For an icon, 16 to 48 pixels: thicker skis, bigger eyes, no small parts. */
export const SunguchIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
    <Ski curve={straight(10, 1, 10, 31)} width={5} /><Ski curve={straight(22, 1, 22, 31)} width={5} />
    <path d="M16 12C23 12 26 15 26 21S22 29 16 29S6 27 6 21S9 12 16 12Z" fill={COAT} />
    <path d="M16 15C21 15 23.8 17.2 23.8 20.8S20.5 26.6 16 26.6S8.2 24.4 8.2 20.8S11 15 16 15Z" fill={FACE} />
    <ellipse cx="12.5" cy="20" rx="1.6" ry="2.2" fill={EYE} /><ellipse cx="19.5" cy="20" rx="1.6" ry="2.2" fill={EYE} />
    <rect x="14.6" y="22.3" width="2.8" height="1.8" rx=".9" fill={NOSE} />
  </svg>
);
