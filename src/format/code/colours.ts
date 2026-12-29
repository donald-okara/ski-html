import { languageOf, withInner } from './languages.mjs';

/**
 * What a piece of code is. Few on purpose, to read from the back of a room:
 * key words, text in quotes, comments, types and tags, functions and the names
 * of settings, numbers, annotations, and the two sides of a diff.
 */
export const COLOURS = ['word', 'text', 'note', 'type', 'name', 'number', 'mark', 'added', 'removed'] as const;
export type Colour = (typeof COLOURS)[number];
export interface Piece { text: string; colour?: Colour }

/** Does the work, once it is here. It is the package highlight.js with Ski's own rules: see engine.ts. */
export interface Engine {
  add: (grammar: never) => void;
  has: (id: string) => boolean;
  /** The colour of every character, or null when it can't say. */
  colours: (code: string, id: string) => (Colour | undefined)[] | null;
}

/** Longer than any slide. It would only make typing slow. */
const LONGEST = 30_000;

let engine: Engine | undefined;
/** For a page that comes with its languages, such as a talk. */
export const setEngine = (one: Engine | undefined) => {
  engine = one;
};
type Load = (ids: string[]) => Promise<Engine>;
let load: Load | undefined;
/** For a site, where a language is fetched the first time a slide needs it. */
export const setLoader = (one: Load) => {
  load = one;
};

const missing = (names: string[]) => withInner(names).filter((id) => !engine?.has(id));

/** Gets the rules of these languages, and of any that can stand inside them. Says if there is something new to draw. */
export const loadLanguages = async (...names: string[]): Promise<boolean> => {
  const ids = missing(names);
  if (!ids.length || !load) return false;
  try {
    engine = await load(ids);
    return true;
  } catch {
    // Without them code is plain, and as easy to read as ever.
    return false;
  }
};
export const isLoaded = (...names: string[]) => missing(names).length === 0;

/**
 * Colours code, in one list for each line. The words always come from the code
 * itself, so this can't change it. A language Ski doesn't know stays plain, and
 * so does one that isn't loaded yet: see loadLanguages.
 */
export const colourCode = (code: string, language: string): Piece[][] => {
  const id = languageOf(language)?.id;
  const colours = id && engine?.has(id) && code.length <= LONGEST ? engine.colours(code, id) : null;
  const rows: Piece[][] = [];
  let at = 0;
  for (const line of code.split('\n')) {
    const row: Piece[] = [];
    for (let from = 0, to = 0; from < line.length; from = to) {
      const colour = colours?.[at + from];
      while (to < line.length && colours?.[at + to] === colour) to++;
      const text = line.slice(from, to);
      row.push(colour ? { text, colour } : { text });
    }
    rows.push(row);
    at += line.length + 1;
  }
  return rows;
};

/** What a screen reader calls a block of code. */
export const codeName = (language: string): string => {
  const name = language && (languageOf(language)?.name ?? language);
  return name ? `${name} code` : 'Code';
};
