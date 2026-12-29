import { castOf, hidesAll, readCast, showsOf, writeCast, type Standing, type Words } from '../format';
import type { Edits } from './text/edits';
import type { OutlineStep, Slide } from './text/outline';

// Who stands on one slide, as the editor shows and changes it. On or off and the
// side belong to the slide. A pose and a line belong to a step.

export interface SlideStanding {
  /** What the slide says itself. Without it, it follows the talk. */
  asks?: 'on' | 'off';
  /** What the talk says. */
  talk: boolean;
  /** Hidden on every slide, so what the slide says has to wait. */
  hidden: boolean;
  /** Is anyone meant to be here, if they weren't all hidden? */
  on: boolean;
  /** Who it is, or would be. */
  people: Standing[];
}

/** Above the first ":: scene" these lines are about the talk, so a slide without one says nothing. */
const saysOf = (slide: Slide, word: string) => (slide.head === null ? [] : slide.steps[0].cues.filter((cue) => cue.word === word).map((cue) => cue.written.trim().toLowerCase()));
const idsIn = (words: Words) => (words.characters ?? []).map(({ id }) => id);
/** Who a slide has when it names nobody. */
const usualOn = (text: string, words: Words): Standing[] => {
  const { people, usual } = castOf(text, words);
  return people.length ? people : usual ? [{ id: usual, side: 'right' }] : [];
};

export const standingOn = (text: string, slide: Slide, words: Words): SlideStanding => {
  const asks = saysOf(slide, 'mascot').filter((says): says is 'on' | 'off' => says === 'on' || says === 'off').at(-1);
  const talk = showsOf(text) ?? true;
  const named = saysOf(slide, 'character').map((says) => readCast(says, idsIn(words)).people).filter((people) => people.length).at(-1);
  return { asks, talk, hidden: hidesAll(text), on: asks ? asks === 'on' : talk, people: named ?? usualOn(text, words) };
};

/** Puts these people on a slide. The talk's usual one needs no line. */
export const placePeople = (edit: Edits, text: string, slide: number, people: Standing[], words: Words) =>
  edit.setSlideCue(text, slide, 'character', writeCast(people) === writeCast(usualOn(text, words)) ? null : writeCast(people));

/** "fox run" is the word "run" for fox. A name alone is not a name but the word. */
const nameIn = (written: string, ids: string[]) => {
  const [name, ...rest] = written.trim().split(/\s+/);
  const id = rest.length ? ids.find((one) => one === name.toLowerCase()) : undefined;
  return { id, rest: id ? rest.join(' ') : written.trim() };
};

/** One word, such as a pose, of one person on a slide. Without a name in the text, a word belongs to the first who has it. */
export const wordOf = (word: string, who: string, people: Standing[], words: Words) => {
  const ids = idsIn(words);
  const first = people.find(({ id }) => Object.hasOwn(words.characters?.find((one) => one.id === id)?.cues ?? {}, word))?.id;
  const mine = (written: string) => (nameIn(written, ids).id ?? first) === who;
  return {
    /** What a step says about it. */
    read: (step: OutlineStep) => {
      const own = step.cues.filter((cue) => cue.word === word && mine(cue.written)).at(-1)?.written;
      return own === undefined ? undefined : nameIn(own, ids).rest;
    },
    write: (edit: Edits, text: string, slide: number, step: number, value: string | null) =>
      edit.setCue(text, slide, step, word, value === null ? null : people.length > 1 ? `${who} ${value}` : value, mine),
  };
};

/** "fox: Hello" is a line for fox. */
const speakerIn = (written: string, ids: string[]) => {
  const [, name, rest] = written.trim().match(/^([^\s:]+)\s*:\s*(.*)$/) ?? [];
  const id = ids.find((one) => one === name?.toLowerCase());
  return { id, text: id ? rest : written.trim() };
};

/** What is said in a step, and by whom. Who it could be, when nobody speaks yet: the other one than last time. */
export const lineOf = (slide: Slide, step: number, people: Standing[], words: Words) => {
  const ids = idsIn(words);
  const lines = slide.steps.map(({ cues }) => {
    const written = cues.find((cue) => cue.word === 'line' && cue.written.trim())?.written;
    if (written === undefined) return undefined;
    const { id, text } = speakerIn(written, ids);
    return { who: id ?? people[0]?.id, text };
  });
  const before = lines.slice(0, step).filter(Boolean).at(-1)?.who;
  return lines[step] ?? { who: (before && people.find(({ id }) => id !== before)?.id) ?? people[0]?.id, text: '' };
};
/** Writes it with a name only where the name is needed. */
export const writeLine = (edit: Edits, text: string, slide: number, step: number, line: { who?: string; text: string }, people: Standing[], words: Words) => {
  const said = line.text.trim();
  const named = line.who !== undefined && (people.length > 1 || speakerIn(said, idsIn(words)).id !== undefined);
  return edit.setCue(text, slide, step, 'line', said ? `${named ? `${line.who}: ` : ''}${said}` : null);
};
