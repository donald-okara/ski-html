import type { Cues } from '../../src/format/types';
import { POSES, type Pose } from './sunguch/rig';

// ":: pose hello". Sunguch keeps a pose until the scene ends.

/** Other words for the same poses, so a word from another theme often works here too. */
const ALSO: Record<string, Pose> = {
  idle: 'rest', stand: 'rest', wave: 'hello', hi: 'hello', show: 'point', talk: 'explain', wonder: 'think', surprise: 'surprised',
  happy: 'celebrate', cheer: 'celebrate', type: 'typing', working: 'typing', bye: 'goodbye',
};

export const poseNamed = (written: string): Pose | undefined => {
  const name = written.toLowerCase().trim();
  return POSES.find((pose) => pose === name) ?? (Object.hasOwn(ALSO, name) ? ALSO[name] : undefined);
};

export const cues = {
  pose: {
    label: 'Pose',
    options: [...POSES.map((pose) => ({ value: pose, label: pose[0].toUpperCase() + pose.slice(1) })), { value: 'none', label: 'Hidden' }],
    start: 'rest',
    lasts: 'scene',
    read: (written) => {
      if (written.toLowerCase() === 'none') return { value: null };
      const value = poseNamed(written);
      return value ? { value } : { problem: `${written ? `"${written}" is not a pose.` : 'Say which pose.'} Choose ${POSES.join(', ')} or none.` };
    },
  },
} satisfies Cues;
