import type { DemoFrame, DemoVersion } from './demoLine.mjs';
export interface ChartSeries {
  name: string;
  values: number[];
}

export type ChartSpec =
  | {
      type: 'bar' | 'line';
      title: string;
      unit: string;
      note: string;
      /** One label per bar group or point. */
      labels: string[];
      series: ChartSeries[];
      /** Which label stands out. null unless the writer chose one. */
      highlight: number | null;
    }
  | { type: 'number'; title: string; unit: string; note: string; value: number };

export type { DemoFrame, DemoVersion } from './demoLine.mjs';

export type Block =
  | { kind: 'markdown'; text: string }
  | { kind: 'chart'; chart: ChartSpec }
  | { kind: 'demo'; name: string; show?: DemoVersion; frame?: DemoFrame }
  /** An address, drawn as a QR code. */
  | { kind: 'qr'; text: string }
  | { kind: 'broken'; what: 'chart' | 'demo' | 'qr'; message: string };

/**
 * A `::` word that a theme adds, such as ":: pose wave". The format only
 * carries its value from step to step; the theme decides what it means.
 */
export interface Cue {
  /** The value before anyone sets it. */
  start: string;
  /** 'scene' goes back to the start with each scene. 'deck' stays until changed. */
  lasts: 'scene' | 'deck';
  /**
   * Turns what was written into a value. Leave `value` out to keep the one
   * before. `problem` is a sentence for the writer.
   */
  read: (written: string) => { value?: string | null; problem?: string };
  /** What the editor calls it. Without this, its word. */
  label?: string;
  /** What the editor offers. `value` is written after the word. Without this, there is a box to type in. */
  options?: { value: string; label: string }[];
}
export type Cues = Record<string, Cue>;

/** What the parser needs to know about a look that a deck can choose. */
export interface ThemeWords {
  /** The name in the text: ":: theme night" chooses the one with the id "night". Lower case. */
  id: string;
  /** Its own `::` words. */
  cues?: Cues;
  /** Only their names, for a look that isn't loaded. They are then skipped without a warning. */
  words?: string[];
  /** The id of the character it usually has. */
  character?: string;
}

/** What the parser needs to know about a character that a deck can choose. */
export interface CharacterWords {
  /** The name in the text: ":: character fox" chooses the one with the id "fox". Lower case, and not "on" or "off". */
  id: string;
  /** The `::` words that belong to it. They come along into any theme. */
  cues?: Cues;
  /** Only their names, for a character that isn't loaded. */
  words?: string[];
  /** False when these values hide it. Without this, it always shows. */
  shows?: (cues: CueValues) => boolean;
}
/** null means "none": the writer switched it off. */
export type CueValues = Record<string, string | null>;

/** Someone on a slide. */
export interface Standing {
  id: string;
  side: 'left' | 'right';
}

export interface Beat {
  /** One value for each cue the theme has, with those of the first character on the slide. */
  cues: CueValues;
  /** The values of everyone on the slide, by id, when the text says who they are. */
  each?: Record<string, CueValues>;
  /** What one of them says to the audience in this step. `who` is missing for a character without an id. */
  says?: { who?: string; text: string };
  blocks: Block[];
  /** What the speaker says. Never render this outside the presenter window and editor. */
  script: string;
  /** 1-based line in the source text. */
  line: number;
}

/** How a slide takes the place of the one before it. "none" is left out: the slide is then there at once. */
export type Transition = 'fade' | 'slide' | 'morph';

export interface Scene {
  title: string;
  slug: string;
  beats: Beat[];
  line: number;
  /** Who stands here, when the text says so. Empty for nobody. Without it, the usual character does. */
  standing?: Standing[];
  /** How this slide comes in, if not at once. */
  transition?: Transition;
  /** Seconds the speaker plans to spend here, if they said. */
  time?: number;
}

export interface Problem {
  line: number;
  message: string;
}

export interface ParsedDeck {
  /** False for plain Markdown, which renders as an ordinary article. */
  isPresentation: boolean;
  scenes: Scene[];
  /** Seconds the whole talk may take, if the writer said. */
  time?: number;
  /** The id of the look the writer chose, if it exists. */
  theme?: string;
  /** The id of the character the writer chose, if it exists, or false when they left it out of every slide. */
  character?: string | false;
  /** What ":: mascot" says about slides that follow the deck, if it says anything. */
  shows?: boolean;
  /** True when they are hidden on every slide, whatever a slide says. */
  hidden?: true;
  /** Everyone the text names on a slide, by id, for having them ready. */
  people?: string[];
  problems: Problem[];
}
