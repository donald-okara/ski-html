import React from 'react';
import type { Character, CharacterProps } from '../../../src/theme';
import { cues, poseNamed } from '../cues';
import { Sunguch } from './Sunguch';

// Sunguch as a character for any theme. Colours are the --sunguch-* variables, which a theme can set.

const poseOf = (pose?: string | null) => poseNamed(pose ?? '') ?? 'rest';
const Hare: React.FC<CharacterProps> = ({ cues: now, small, time, before, listening }) => (
  <Sunguch pose={poseOf(now.pose)} before={before ? poseOf(before.pose) : undefined} small={small} time={listening ? Infinity : time} />
);

export const sunguch = { id: 'sunguch', name: 'Sunguch', Component: Hare, shows: ({ pose }) => pose !== null, cues } satisfies Character;

export default sunguch;
