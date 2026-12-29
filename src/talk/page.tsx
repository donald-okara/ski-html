import React from 'react';
import { createRoot } from 'react-dom/client';
import { ComposeDemo, type ComposePiece } from '../compose/ComposeDemo';
import type { DemoProps, DemoRegistry } from '../context';
import type { CharacterWords, ThemeWords } from '../format';
import { setEngine, type Engine } from '../format/code/colours';
import type { Character, CharacterChoice, Theme } from '../theme';

// What the page for a speaker and the page for a reader share. It stays apart
// from both, so a reader's page has none of the speaker's window in it.

export interface TalkPage {
  theme?: Theme;
  demos?: DemoRegistry;
  /** The id that asked for this theme, if the text did. */
  look?: string;
  /** Every id the text could ask for. Only one theme is in the page. */
  themes?: ThemeWords[];
  /** Everyone the text names, on any slide. */
  cast?: { id: string; character: Character }[];
  /** Every id the text could ask for. */
  characters?: CharacterWords[];
}

/** Everyone the text could ask for. Only the ones in this page can be drawn. */
export const peopleIn = ({ theme, cast = [], characters = [] }: TalkPage): CharacterChoice[] => characters.map((one) => {
  const character = cast.find(({ id }) => id === one.id)?.character ?? (one.id === theme?.character?.id ? theme.character : undefined);
  return { ...one, name: character?.name ?? one.id, ...(character && { cues: character.cues, character }) };
});

/** The demos in the page, and the Compose pieces that come with a talk. */
export const withPieces = (pieces: ComposePiece[] = [], demos?: DemoRegistry): DemoRegistry => ({
  ...demos,
  // A talk that brings its own copy of a piece shows that one.
  ...Object.fromEntries(pieces.map((piece) => [piece.name, (props: DemoProps) => <ComposeDemo {...props} piece={piece} />])),
});

/** The rules that colour the code of this talk. `withLanguages` puts them in a script before this one. */
export const takeLanguages = () => setEngine((globalThis as { skiCode?: Engine }).skiCode);

/** Draws the page. The code is in its head, so the body may not be there yet. */
export const draw = (what: React.ReactNode) => {
  const start = () => createRoot(document.getElementById('ski')!).render(what);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
};
