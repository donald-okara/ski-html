import { readTransition, transitionOf, withTransition } from '../format';
import type { Slide } from './text/outline';

// How slides come in, as the editor shows and changes it. "?" is a word nobody knows: the slide then has none.

/** What a slide says itself. Empty when it follows the talk. Above the first ":: scene" the line is about the talk. */
export const slideTransition = (slide: Slide): string => {
  const written = slide.head === null ? undefined : slide.steps[0].cues.filter((cue) => cue.word === 'transition' && cue.written.trim()).at(-1)?.written;
  return written === undefined ? '' : readTransition(written) ?? '?';
};

export const talkTransition = (text: string): string => {
  const written = transitionOf(text);
  return written === undefined ? 'none' : readTransition(written) ?? '?';
};

/** None is what a talk has without the line. */
export const chooseTalkTransition = (text: string, name: string): string => withTransition(text, name === 'none' ? null : name);
