import { straight, type Curve, type Point } from './ski';

// Sunguch is a snow hare. Its ears and legs are one pair of skis, and standing
// still it is those two skis with a hare in the middle.
//
// A pose is only numbers, so any pose can move to any other. Everything here is
// worked out from the pose and the seconds since it began, with no clock and no
// chance in it: the same second always gives the same picture.

export const POSES = ['rest', 'hello', 'point', 'explain', 'think', 'surprised', 'celebrate', 'typing', 'goodbye'] as const;
export type Pose = (typeof POSES)[number];

export const POSE_USES: Record<Pose, string> = {
  rest: 'Listening. This is how every scene starts',
  hello: 'A greeting',
  point: 'Look at this',
  explain: 'Going through something',
  think: 'A question, or a problem',
  surprised: 'A number nobody expected',
  celebrate: 'It worked',
  typing: 'Writing code, or doing the work',
  goodbye: 'The end',
};

export type Mouth = 'smile' | 'open' | 'round' | 'unsure';

/** The body's numbers. Ears and legs are curves of four points: `leftEar`, 0 is the tip. */
export interface Rig {
  leftEar: Curve;
  rightEar: Curve;
  leftLeg: Curve;
  rightLeg: Curve;
  /** Degrees. */
  tilt: number;
  /** Where the face looks. */
  lookX: number;
  lookY: number;
  /** How far off the ground. */
  hop: number;
  shift: number;
  /** 0 faces you, 1 has its back to you. */
  turn: number;
  /** Below 1 is squashed. */
  tall: number;
  eyeWidth: number;
  eyeHeight: number;
  /** 0 is an open eye, 1 a happy arc. */
  happy: number;
  glintX: number;
  glintY: number;
}

const BASE = 235; // where an ear goes into the coat
const standing: Rig = {
  leftEar: straight(-71, 0, -71, BASE),
  rightEar: straight(71, 0, 71, BASE),
  leftLeg: straight(-71, 250, -71, 390),
  rightLeg: straight(71, 250, 71, 390),
  tilt: 0, lookX: 0, lookY: 0, hop: 0, shift: 0, turn: 0, tall: 1,
  eyeWidth: 10.5, eyeHeight: 14.5, happy: 0, glintX: 3, glintY: -5,
};

const earTo = (side: 1 | -1, tip: Point, a: Point, b: Point): Curve => [tip, a, b, [71 * side, BASE]];

/** What differs from standing still. `air` is only true off the ground. */
const SPECS: Record<Pose, Partial<Rig> & { mouth?: Mouth; air?: Partial<Rig> }> = {
  rest: {},
  hello: { tilt: -4, lookX: -3, lookY: -4, happy: 1, mouth: 'open', rightEar: earTo(1, [168, 22], [166, 92], [84, 118]) },
  point: {
    // To the left, where the words are.
    tilt: -3, lookX: -20, lookY: -5, glintX: -3.4,
    leftEar: earTo(-1, [-236, 128], [-160, 112], [-66, 92]), rightEar: earTo(1, [86, 2], [70, 80], [71, 160]),
  },
  explain: {
    tilt: -2, lookX: 7, lookY: -2, glintX: 3.4, mouth: 'open',
    leftEar: earTo(-1, [-176, 74], [-122, 92], [-71, 130]), rightEar: earTo(1, [176, 74], [122, 92], [71, 130]),
  },
  think: {
    tilt: 5, lookX: 12, lookY: -15, glintX: 3.4, mouth: 'unsure',
    leftEar: earTo(-1, [-80, 6], [-76, 80], [-71, 160]), rightEar: earTo(1, [20, 56], [66, -14], [178, 52]),
  },
  surprised: {
    lookY: -4, eyeWidth: 14, eyeHeight: 18.5, mouth: 'round',
    leftEar: earTo(-1, [-104, -34], [-80, 50], [-71, 140]), rightEar: earTo(1, [104, -34], [80, 50], [71, 140]),
    air: { hop: 34, leftLeg: straight(-71, 250, -84, 372), rightLeg: straight(71, 250, 84, 372) },
  },
  celebrate: {
    tilt: -7, lookY: -8, happy: 1, mouth: 'open',
    leftEar: earTo(-1, [-172, -6], [-170, 84], [-84, 110]), rightEar: earTo(1, [172, -6], [170, 84], [84, 110]),
    air: { hop: 58, leftLeg: straight(-60, 250, -138, 366), rightLeg: straight(60, 250, 138, 366) },
  },
  typing: {
    tilt: 4, lookX: 20, lookY: 9, shift: -58, eyeHeight: 12, glintX: 3.4, glintY: 3,
    leftEar: [[176, 286], [176, 20], [-60, -40], [-66, BASE]], rightEar: [[236, 286], [236, 84], [66, 40], [66, BASE]],
  },
  goodbye: { turn: 1, tilt: 5, rightEar: earTo(1, [170, 26], [166, 94], [84, 118]) },
};

export const mouthOf = (pose: Pose): Mouth => SPECS[pose].mouth ?? 'smile';

/** Standing on the ground in a pose, which is where each move ends. */
const landed = (pose: Pose): Rig => {
  const { mouth: _mouth, air: _air, ...rest } = SPECS[pose];
  return { ...standing, ...rest };
};

/** The one picture that stands for a pose, for people who ask for less motion. A hop is caught in the air. */
export const still = (pose: Pose): Rig => ({ ...landed(pose), ...SPECS[pose].air });

const CURVES = ['leftEar', 'rightEar', 'leftLeg', 'rightLeg'] as const;
const NUMBERS = ['tilt', 'lookX', 'lookY', 'hop', 'shift', 'turn', 'tall', 'eyeWidth', 'eyeHeight', 'happy', 'glintX', 'glintY'] as const;

const blend = (a: Rig, b: Rig, share: (part: string, point: number) => number): Rig => {
  const result = {} as Rig;
  const mix = (from: number, to: number, by: number) => from + (to - from) * by;
  for (const name of NUMBERS) result[name] = mix(a[name], b[name], share(name, 3));
  for (const name of CURVES) result[name] = a[name].map((p, i) => [mix(p[0], b[name][i][0], share(name, i)), mix(p[1], b[name][i][1], share(name, i))]) as Curve;
  return result;
};

/** From 0 to 1 like a spring let go: a little too far, then back. */
const spring = (t: number, stiffness: number, bounce: number) =>
  t <= 0 ? 0 : 1 - Math.exp(-stiffness * t) * (Math.cos(bounce * t) + (stiffness / bounce) * Math.sin(bounce * t));

/** 0 outside from..to, and up to 1 in the middle. */
const during = (t: number, from: number, to: number) => (t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from)) ** 2);

interface Hop { at: number; high: number }
const HOPS: Partial<Record<Pose, Hop[]>> = {
  surprised: [{ at: 0.05, high: 58 }],
  celebrate: [{ at: 0.14, high: 78 }, { at: 0.78, high: 58 }, { at: 1.36, high: 30 }],
};
const airTime = (high: number) => 0.32 + high / 250;

const nudge = (curve: Curve, x: number, y: number): Curve =>
  curve.map(([px, py], i) => { const share = [1, 0.55, 0.12, 0][i]; return [px + x * share, py + y * share]; }) as Curve;

/** Each pose's own small move, played once. */
const gesture = (pose: Pose, t: number, rig: Rig) => {
  if (pose === 'hello' || pose === 'goodbye') {
    const from = pose === 'hello' ? 0.3 : 0.55;
    const wave = Math.sin((t - from) * 2 * Math.PI * 1.8) * during(t, from, from + 1.7);
    rig.rightEar = nudge(rig.rightEar, wave * 34, Math.abs(wave) * 8);
  } else if (pose === 'point') {
    const poke = during(t, 0.45, 0.8) + during(t, 0.85, 1.2);
    rig.leftEar = nudge(rig.leftEar, poke * -20, poke * -3);
  } else if (pose === 'explain') {
    rig.leftEar = nudge(rig.leftEar, 0, during(t, 0.4, 1) * -26);
    rig.rightEar = nudge(rig.rightEar, 0, during(t, 0.85, 1.45) * -26);
  } else if (pose === 'think') {
    const tap = during(t, 0.6, 0.9) + during(t, 1, 1.3);
    rig.rightEar = nudge(rig.rightEar, 0, tap * -16);
  } else if (pose === 'typing') {
    const busy = Math.min(1, Math.max(0, (t - 0.4) * 4)) * Math.min(1, Math.max(0, (3 - t) * 4));
    const key = (offset: number) => Math.max(0, Math.sin((t * 3.4 + offset) * 2 * Math.PI)) * busy;
    rig.leftEar = nudge(rig.leftEar, 0, key(0) * -15);
    rig.rightEar = nudge(rig.rightEar, 0, key(0.5) * -15);
  }
  const air = SPECS[pose].air;
  for (const { at, high } of HOPS[pose] ?? []) {
    const end = at + airTime(high);
    // Down before, stretched on the way, soft at the end.
    rig.tall -= 0.09 * during(t, at - 0.14, at + 0.04) + 0.11 * during(t, end - 0.03, end + 0.24);
    if (t <= at || t >= end || !air) continue;
    const u = (t - at) / (end - at);
    const lift = 4 * u * (1 - u);
    rig.hop += high * lift;
    rig.tall += 0.05 * Math.sin(Math.PI * 2 * u + 0.6) * (1 - u);
    const kicked = blend(rig, { ...rig, leftLeg: air.leftLeg!, rightLeg: air.rightLeg! }, () => Math.min(1, lift * 1.15));
    rig.leftLeg = kicked.leftLeg;
    rig.rightLeg = kicked.rightLeg;
    // The ears trail: down as it rises, up as it falls.
    const drag = (1 - 2 * u) * lift * 22;
    rig.leftEar = nudge(rig.leftEar, -drag * 0.4, drag);
    rig.rightEar = nudge(rig.rightEar, drag * 0.4, drag);
  }
};

/** Every move has finished by now, except a blink. */
export const SETTLED = 3.1;

// Blinks, as seconds into a pose. Uneven on purpose, and they stop: nothing on a slide should move for ever.
const BLINKS = [4.2, 9.1, 9.45, 15.6, 21.3, 28.4];
const BLINK = 0.16;
const FLICKS = [12.4, 25.2];
const FLICK = 0.45;

/** When the drawing next changes: now, at a later second, or never again. */
export const nextChange = (seconds: number): number => {
  if (seconds < SETTLED) return seconds;
  const events = [...BLINKS.map((at) => [at, at + BLINK]), ...FLICKS.map((at) => [at, at + FLICK])].sort((a, b) => a[0] - b[0]);
  const next = events.find(([, end]) => seconds < end);
  return next ? Math.max(seconds, next[0]) : Infinity;
};

/**
 * The hare at one moment. `from` is how it stood when the pose began.
 * `Infinity` is the still picture.
 */
export const rigAt = (pose: Pose, seconds: number, from: Rig = landed('rest')): Rig => {
  if (seconds === Infinity) return still(pose);
  const t = Math.max(0, seconds);
  if (t > 40) return landed(pose);
  const rig = blend(from, landed(pose), (part, point) => {
    // An ear swings from its base, and the tip arrives last.
    if (part.endsWith('Ear')) return t > SETTLED ? 1 : spring(t - [0.09, 0.05, 0.02, 0][point], 6.5, 12);
    if (part === 'turn') return Math.min(1, t / 0.45) ** 2 * (3 - 2 * Math.min(1, t / 0.45));
    if (part === 'happy') return Math.min(1, t / 0.16);
    return t > SETTLED ? 1 : spring(t, 9, 11);
  });
  gesture(pose, t, rig);
  if (rig.happy < 0.5) rig.eyeHeight *= 1 - 0.9 * Math.max(...BLINKS.map((at) => during(t, at, at + BLINK)));
  const flick = Math.max(...FLICKS.map((at) => Math.sin((t - at) * 26) * during(t, at, at + FLICK)));
  if (flick) rig.leftEar = nudge(rig.leftEar, flick * 12, 0);
  return rig;
};
