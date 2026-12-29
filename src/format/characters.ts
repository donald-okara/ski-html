import { characterOf, themeOf, withCharacter, withTheme } from './settings.mjs';
import type { CharacterWords, Cues, Standing, ThemeWords } from './types';

// Who stands beside the slides. A theme has a usual character, and the text can
// pick another. The parser, the views and the editors all ask here.

/** What the text can say, and what it gets when it says nothing. `wordsFor` makes this from what the views have. */
export interface Words {
  /** The words of the usual theme, with those of its character. */
  cues?: Cues;
  /** The usual theme's character, by id. */
  character?: string;
  /** The looks a writer can choose with ":: theme name". The one they choose brings its own words. */
  themes?: ThemeWords[];
  /** The characters a writer can choose with ":: character name". */
  characters?: CharacterWords[];
}

/** The words of a theme when someone else stands in it. */
export const swapWords = (cues: Cues = {}, usual: Cues = {}, next: Cues = {}): Cues => ({
  ...Object.fromEntries(Object.entries(cues).filter(([word]) => !Object.hasOwn(usual, word))), ...next,
});

/** "a, b or c" */
export const either = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' or $1');

/** Reads "fox", "fox left" and "fox left, owl right". One stands on the right, and two on both sides. */
export const readCast = (written: string, ids: string[]): { people: Standing[]; problem?: string } => {
  const asked: { id: string; side?: Standing['side'] }[] = [];
  let problem: string | undefined;
  for (const part of written.toLowerCase().split(',').map((one) => one.trim()).filter(Boolean)) {
    const [id, side, ...more] = part.split(/\s+/);
    if (!ids.includes(id)) problem ??= `There is no character called "${id}".${ids.length ? ` Choose ${either(ids)}.` : ''}`;
    else if (asked.some((one) => one.id === id)) problem ??= `"${id}" is here twice. Each can be on a slide once.`;
    else if (asked.length === 2) problem ??= 'Two can share a slide, so the others are left out.';
    else {
      const known = side === 'left' || side === 'right';
      if ((side && !known) || more.length) problem ??= `Write left or right after "${id}", and a comma between two names.`;
      asked.push({ id, ...(known && { side }) });
    }
  }
  const [one, two] = asked;
  if (!one) return { people: [], problem };
  if (!two) return { people: [{ id: one.id, side: one.side ?? 'right' }], problem };
  if (one.side && one.side === two.side) problem ??= `Both are on the same side, so "${two.id}" is on the other one.`;
  const side = one.side ?? (two.side === 'left' ? 'right' : 'left');
  return { people: [{ id: one.id, side }, { id: two.id, side: side === 'left' ? 'right' : 'left' }], problem };
};
/** The words after ":: character" for these people. */
export const writeCast = (people: Standing[]) => (people.length === 1 && people[0].side === 'right' ? people[0].id : people.map(({ id, side }) => `${id} ${side}`).join(', '));

/** The theme, the character and the words of a text. */
export const castOf = (text: string, { cues, character, themes = [], characters = [] }: Words) => {
  const asked = themeOf(text);
  const theme = themes.find(({ id }) => id === asked);
  const written = characterOf(text);
  const usual = theme ? theme.character : character;
  const wordsOf = (id?: string) => characters.find((one) => one.id === id);
  const people = written && written !== 'off' && written !== 'on' ? readCast(written, characters.map(({ id }) => id)).people : [];
  const chosen = wordsOf(people[0]?.id);
  const base = theme ? theme.cues : cues;
  return { asked, theme, written, usual, chosen, people, cues: chosen && chosen.id !== usual ? swapWords(base, wordsOf(usual)?.cues, chosen.cues) : base ?? {} };
};

export interface Cast {
  /** Who is on the slides, or would be if they weren't hidden. */
  id: string | undefined;
  /** Who it is without a line in the text. */
  usual: string | undefined;
  /** What the line says, even if nobody has that name. */
  written: string | undefined;
  /** True when the text hides them. */
  off: boolean;
}
/** Who is on the slides of this text, for showing the choice in an editor. */
export const characterIn = (text: string, words: Words): Cast => {
  const { chosen, usual, written } = castOf(text, words);
  return { id: chosen?.id ?? usual, usual, written, off: written === 'off' };
};

/** Another theme with the same character. If the new theme would bring someone else, the text now names who it was. */
export const changeTheme = (text: string, id: string | null, words: Words): string => {
  const { id: who, written } = characterIn(text, words);
  const next = withTheme(text, id);
  const decided = written !== undefined && written !== 'on';
  return who && !decided && characterIn(next, words).id !== who ? withCharacter(next, who) : next;
};
