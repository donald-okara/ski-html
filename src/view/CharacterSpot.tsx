import React from 'react';
import { usePeople, useSki } from '../context';
import type { Beat, CueValues, Scene } from '../format/types';
import type { Character, Theme } from '../theme';
import { Bubble } from './Bubble';
import { Safely } from './Safely';

/** Someone with a place on a slide. */
export interface Placed {
  character: Character;
  side: 'left' | 'right';
}
/** What one of them does in a step. */
export const cuesOf = ({ character }: Placed, beat: Beat): CueValues => (character.id && beat.each?.[character.id]) || beat.cues;
const showsIn = (one: Placed, beat: Beat) => one.character.shows(cuesOf(one, beat));

/** Everyone who has a place on a slide. One who is off in every step has none, so the words get the room. */
export const placedOn = (theme: Pick<Theme, 'character'>, people: Record<string, Character>, scene: Scene): Placed[] => {
  const all: Placed[] = scene.standing
    ? scene.standing.flatMap(({ id, side }) => {
        const character = id === theme.character?.id ? theme.character : people[id];
        return character ? [{ character, side }] : [];
      })
    : theme.character ? [{ character: theme.character, side: 'right' }] : [];
  return all.filter((one) => scene.beats.some((beat) => showsIn(one, beat)));
};
export const usePlaced = () => {
  const { theme } = useSki();
  const people = usePeople();
  return (scene: Scene) => placedOn(theme, people, scene);
};

export interface Speech {
  who?: string;
  name?: string;
  text: string;
  side: Placed['side'];
}
/** What is said in a step, if whoever says it can be seen. */
export const speechIn = (placed: Placed[], beat: Beat): Speech | undefined => {
  const one = beat.says && (placed.find(({ character }) => character.id === beat.says!.who) ?? (beat.says.who === undefined ? placed[0] : undefined));
  return one && showsIn(one, beat) ? { who: one.character.id, name: one.character.name, text: beat.says!.text, side: one.side } : undefined;
};

interface SpotProps {
  placed: Placed;
  beat: Beat;
  className: string;
  /** Changes with each step, so whoever speaks moves again. */
  step?: React.Key;
  speech?: Speech;
  small?: boolean;
  time?: number;
  before?: Beat;
  /** Drawn above their head. */
  bubble?: React.ReactNode;
}
/** One character for one beat, or an empty place if they are off in it. */
export const CharacterSpot: React.FC<SpotProps> = ({ placed, beat, className, step, speech, small = false, time, before, bubble }) => {
  const { character, side } = placed;
  const cues = cuesOf(placed, beat);
  const speaking = speech !== undefined && speech.who === character.id;
  const listening = speech !== undefined && !speaking;
  const drawn = character.shows(cues) && <Safely><character.Component cues={cues} small={small} time={time} before={before && cuesOf(placed, before)} {...(listening && { listening })} /></Safely>;
  return (
    <div className={`ski-character ${className}${speaking ? ' ski-speaking' : ''}${listening ? ' ski-listening' : ''}`} data-character={character.id} data-side={beat.each ? side : undefined}>
      {bubble}
      {beat.each || speech ? (
        // A new key would draw them again from nothing, so the move restarts by taking turns between two names.
        <div className="ski-body" data-turn={speaking && typeof step === 'number' ? step % 2 : undefined} style={speaking && time !== undefined ? { animationDelay: `${-time}s`, animationPlayState: 'paused' } : undefined}>{drawn}</div>
      ) : drawn}
    </div>
  );
};

/** Two on one slide, with the bubble of whoever speaks between them. */
export const PairSpot: React.FC<Omit<SpotProps, 'placed' | 'className' | 'bubble'> & { placed: Placed[]; className: string; stage?: boolean; onFit?: (zoom: number) => void }> = ({ placed, className, stage, onFit, ...rest }) => {
  const [left, right] = [...placed].sort((a, b) => a.side.localeCompare(b.side));
  const { speech } = rest;
  return (
    <div className={`ski-pair-spot ${className}`}>
      <CharacterSpot placed={left} className="ski-pair-one" {...rest} />
      <div className="ski-pair-middle"><Bubble speech={speech} stage={stage} onFit={onFit} /></div>
      <CharacterSpot placed={right} className="ski-pair-one" {...rest} />
    </div>
  );
};
