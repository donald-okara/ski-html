import type React from 'react';
import { swapWords, type Words } from './format/characters';
import type { CharacterWords, Cues, CueValues, ThemeWords } from './format/types';

// What a look can change. Ski has no look of its own: colours, type and
// surfaces are CSS variables with plain values (the top of ski.css), and
// everything CSS can't do is here. Every field but the name is optional.

export interface ChartStyle {
  /** One colour for each series, up to four. A lone series uses the second, and a highlighted bar the first. */
  series?: string[];
  /** An SVG `<filter>` with this id, laid over bars and lines. `scale` grows with the type size. */
  Texture?: React.ComponentType<{ id: string; scale: number }>;
  /** A lone series: the bar the writer picked out, and the others. Any SVG paint. */
  highlight?: string;
  quiet?: string;
  /** Goes in the `<defs>` of every chart, for paints such as a gradient. */
  Defs?: React.ComponentType;
}

/** Where a slide is in its deck. Scenes and beats count from 0. */
export interface Place {
  scene: number;
  scenes: number;
  beat: number;
  beats: number;
  /** Seconds since this step appeared, for drawing one moment of a video. Without it, use the real clock. */
  time?: number;
}

export interface BoxProps {
  kind: 'code' | 'qr';
  /** What the writer put after the language: ```ts start.ts "A note" */
  label: string;
  note: string;
  stage: boolean;
  children: React.ReactNode;
}

export interface Parts {
  /** Drawn over the edge of the reader's board. */
  Frame?: React.ComponentType;
  /** Drawn under a big number. */
  NumberLine?: React.ComponentType;
  /** Drawn behind every slide, over the whole 1920x1080. Made for showing progress along an edge. */
  Edge?: React.ComponentType<Place>;
  /** Drawn behind the title slide, which then also gets the class `ski-canvas-title`. */
  Title?: React.ComponentType<Place>;
  /** Goes around code and QR codes. Code inside it is coloured. `NotchFrame` is a ready-made one. */
  Box?: React.ComponentType<BoxProps>;
}

export interface CharacterProps {
  cues: CueValues;
  /** True in the row of controls on a phone, about 64 pixels high. */
  small: boolean;
  /** Seconds since this step appeared, for drawing one moment of a video. Without it, use the real clock. */
  time?: number;
  /** The values in the step before. Only comes with `time`. */
  before?: CueValues;
  /** True while the other one on the slide is speaking. Stand still then, in the pose you have. */
  listening?: boolean;
}

/** Someone who stands beside the scene. */
export interface Character {
  /** What ":: character name" calls them, and what people see in a list. */
  id?: string;
  name?: string;
  Component: React.ComponentType<CharacterProps>;
  /** False leaves the character out. Its place stays while another step still needs it. */
  shows: (cues: CueValues) => boolean;
  /** The `::` words that belong to them, in whatever theme they stand. */
  cues?: Cues;
}

export interface Theme {
  name: string;
  /**
   * For a stylesheet that only touches what is inside `[data-ski-theme="id"]`,
   * so it can share a page with another look. Ski then puts that around its views.
   */
  id?: string;
  /**
   * The id of the theme whose stylesheet this one also wears, for a look that starts from another.
   * Its own rules then go inside `[data-ski-look="id"]`, so they never reach the one it started from.
   */
  base?: string;
  /** Any CSS colours. Scenes take turns with them, as `--ski-accent`. */
  accents?: string[];
  chart?: ChartStyle;
  parts?: Parts;
  /** Who stands beside the slides when the text doesn't say. */
  character?: Character;
  /** True for a light look whose stylesheet also has dark colours, under `.ski-dark`. A talk can then switch between them. */
  dark?: boolean;
  /** The same for a dark look that also has light colours, under `.ski-light`. */
  light?: boolean;
  /** Words the theme adds to the format, with those of its character. */
  cues?: Cues;
}

/** A look that decks can ask for with ":: theme id". */
export interface ThemeChoice extends ThemeWords {
  /** What people see in a list. */
  name: string;
  /** The look itself, or a way to fetch it when a deck asks for it. */
  theme?: Theme;
  load?: () => Promise<{ default: Theme }>;
}

/** A character that decks can ask for with ":: character id". */
export interface CharacterChoice extends CharacterWords {
  /** What people see in a list. */
  name: string;
  /** The character, or a way to fetch it when a deck asks for it. */
  character?: Character;
  load?: () => Promise<{ default: Character }>;
}

/** What a deck can look like: the usual theme, and what the text can choose. */
interface Choices {
  theme: Theme;
  themes?: ThemeChoice[];
  characters?: CharacterChoice[];
}
/** Everyone a writer can pick. A theme's usual character is one of them, listed or not. */
export const charactersIn = ({ theme, themes = [], characters = [] }: Choices): CharacterChoice[] => {
  const all = new Map(characters.map((one) => [one.id, one]));
  for (const character of [theme.character, ...themes.map((choice) => choice.theme?.character)]) {
    if (character?.id && !all.has(character.id)) all.set(character.id, { id: character.id, name: character.name ?? character.id, cues: character.cues, character });
  }
  return [...all.values()];
};
/** What the parser and the editors need to know about all of it. */
export const wordsFor = ({ theme, themes = [], characters }: Choices): Words => ({
  cues: theme.cues, character: theme.character?.id,
  themes: themes.map((choice) => ({ ...choice, character: choice.character ?? choice.theme?.character?.id })),
  characters: charactersIn({ theme, themes, characters }),
});
/** The same theme with someone else beside the slides. */
export const withSomeone = (theme: Theme, character: Character): Theme => ({ ...theme, character, cues: swapWords(theme.cues, theme.character?.cues, character.cues) });

/** What tells a stylesheet that a view wears this theme. Nothing for one without an id. */
export const marksOf = ({ id, base }: Theme): Record<string, string> => (id ? { 'data-ski-theme': base ?? id, ...(base && { 'data-ski-look': id }) } : {});
/** Puts the marks on the page itself, for the windows around the slides. */
export const wearTheme = (theme: Theme) => {
  for (const [name, value] of Object.entries(marksOf(theme))) document.documentElement.setAttribute(name, value);
};

/** Only checks the types, and keeps the exact ones. */
export const defineTheme = <T extends Theme>(theme: T): T => theme;

export const plain = defineTheme({ name: 'plain', dark: true });
