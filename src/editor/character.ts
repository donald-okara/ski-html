import { characterIn, characterOf, readCast, withCharacter, withHidden, type Cast, type Words } from '../format';
import type { CharacterChoice } from '../theme';

// The choice of who usually stands beside the slides. Whether they show is a choice of its own.

/** What the editor's list shows. "?" is what the text says when no name in the list means the same. */
export const characterChoice = (cast: Cast, people: Pick<CharacterChoice, 'id' | 'name'>[]) => {
  const { id, written } = cast;
  const named = written === undefined || written === 'off' || written === 'on' ? [] : readCast(written, people.map((one) => one.id)).people;
  const names = named.map((one) => people.find((who) => who.id === one.id)!.name);
  const odd = names.length > 1 ? names.join(' + ') : written !== undefined && written !== 'off' && written !== 'on' && !names.length ? `${written} (not known)` : undefined;
  return {
    value: odd ? '?' : id ?? '',
    options: [
      ...(odd ? [{ value: '?', label: odd }] : []),
      ...(id === undefined ? [{ value: '', label: 'Nobody' }] : []),
      ...people.map((who) => ({ value: who.id, label: who.name })),
    ],
  };
};

/** The same text with that choice. The usual character needs no line. Someone hidden stays hidden. */
export const chooseCharacter = (text: string, who: string, words: Words): string => {
  const next = withCharacter(text, !who || who === characterIn(text, words).usual ? null : who);
  return characterOf(text) === 'off' ? withHidden(next, true) : next;
};
