import { characterIn, themeOf, type Cast, type Cues } from '../format';
import { charactersIn, withSomeone, wordsFor, type CharacterChoice, type Theme, type ThemeChoice } from '../theme';

// Which theme and character the words in the file ask for. They dress the slides, bring their
// own `::` words, and never change the editor around them.

export interface Look {
  /** What is written after ":: theme", whether there is such a theme or not. */
  written: string | undefined;
  /** The choice that was written, if it exists. */
  choice: ThemeChoice | undefined;
  /** The theme, with the character that is on the slides and only the words that work now. */
  theme: Theme;
  /** Who is on the slides, and what the text says about them. */
  cast: Cast;
  /** Every word that is a setting and not something to show, with the ones that wait for another theme or character. */
  words: Cues;
}

const setting = { start: '', lasts: 'deck' as const, read: (value: string) => ({ value }) };

export const lookFor = (text: string, ski: { theme: Theme; themes: ThemeChoice[]; characters?: CharacterChoice[] }): Look => {
  const written = themeOf(text);
  const choice = ski.themes.find(({ id }) => id === written);
  const people = charactersIn(ski);
  const cast = characterIn(text, wordsFor(ski));
  const look = choice?.theme ?? ski.theme;
  const someone = cast.id === cast.usual ? undefined : people.find(({ id }) => id === cast.id)?.character;
  const theme = someone ? withSomeone(look, someone) : look;
  const words: Cues = { theme: setting, character: setting, mascot: setting, hide: setting, transition: setting };
  for (const other of [...ski.themes, ...people]) Object.assign(words, Object.fromEntries((other.words ?? []).map((word) => [word, setting])), other.cues);
  return { written, choice, theme, cast, words: { ...words, ...theme.cues } };
};
