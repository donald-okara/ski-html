import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { DemoFrame, DemoVersion, ParsedDeck } from './format/types';
import { charactersIn, marksOf, plain, withSomeone, type Character, type CharacterChoice, type Theme, type ThemeChoice } from './theme';

/** Interactive demos a deck can use with ":: demo name". Names are lower case, with dashes. */
export interface DemoProps {
  /** True on the 1920x1080 stage, where type is about twice as large. */
  stage: boolean;
  /** False while the step it belongs to has not appeared yet. */
  shown?: boolean;
  /** The version a writer asked for. Only Compose pieces have versions. */
  show?: DemoVersion;
  /** The phone a writer asked for, or "no-frame". Only for Compose pieces. */
  frame?: DemoFrame;
}
export type DemoRegistry = Record<string, React.ComponentType<DemoProps>>;

interface Ski {
  /** The look of a deck that doesn't choose one. */
  theme: Theme;
  /** The looks a deck can choose. Give the same list to the parser. */
  themes: ThemeChoice[];
  /** The characters a deck can choose. The themes' own are always there. */
  characters: CharacterChoice[];
  demos: DemoRegistry;
  /** What this kind of deck is called: "deck", "talk", "lesson". */
  noun: string;
  /** The folder that holds the exported Compose pieces. */
  artifacts: string;
}
/** `dressed` says which deck's settings are already in `theme`. */
type Inside = Ski & { dressed?: string; people?: Record<string, Character> };

const NONE: never[] = [];
const NOBODY: Record<string, Character> = {};
const Context = createContext<Inside>({ theme: plain, themes: NONE, characters: NONE, demos: {}, noun: 'deck', artifacts: '/artifacts' });

export const SkiProvider: React.FC<Partial<Ski> & { children: React.ReactNode }> = ({ theme = plain, themes = NONE, characters = NONE, demos, noun = 'deck', artifacts = '/artifacts', children }) => {
  const value = useMemo(() => ({ theme, themes, characters, demos: demos ?? {}, noun, artifacts }), [theme, themes, characters, demos, noun, artifacts]);
  return <Context value={value}>{children}</Context>;
};

export const useSki = (): Ski => useContext(Context);
/** The characters a deck names on its slides, by id, beside the usual one in the theme. */
export const usePeople = (): Record<string, Character> => useContext(Context).people ?? NOBODY;

/** Looks and characters that have been fetched. null for one that could not be. */
const fetched = new WeakMap<object, unknown>();

/** What a choice stands for, undefined while it is on its way, or null if it can't be had. */
const useChoice = <T,>(choice?: { load?: () => Promise<{ default: T }> }, atHand?: T): T | null | undefined => {
  const [, again] = useState(0);
  const ready = choice ? atHand ?? (choice.load ? fetched.get(choice) as T | null | undefined : null) : null;
  useEffect(() => {
    if (!choice?.load || ready !== undefined) return;
    let here = true;
    choice.load().then((module) => fetched.set(choice, module.default), () => fetched.set(choice, null))
      .then(() => here && again((n) => n + 1));
    return () => { here = false; };
  }, [choice, ready]);
  return ready;
};

/** The same for any number of characters. undefined until all of them are in. One that can't be had is left out. */
const useEveryone = (choices: CharacterChoice[]): Record<string, Character> | undefined => {
  const [, again] = useState(0);
  const key = choices.map(({ id }) => id).join(' ');
  const waiting = choices.filter((choice) => !choice.character && choice.load && fetched.get(choice) === undefined);
  useEffect(() => {
    if (!waiting.length) return;
    let here = true;
    void Promise.all(waiting.map((choice) => choice.load!().then((module) => fetched.set(choice, module.default), () => fetched.set(choice, null)))).then(() => here && again((n) => n + 1));
    return () => { here = false; };
  }, [key, waiting.length]);
  return useMemo(() => {
    if (waiting.length) return undefined;
    return Object.fromEntries(choices.flatMap((choice) => {
      const character = choice.character ?? fetched.get(choice) as Character | null | undefined;
      return character ? [[choice.id, character]] : [];
    }));
  }, [key, waiting.length]);
};

const DeckTheme: React.FC<{ deck: ParsedDeck; children: React.ReactNode }> = ({ deck, children }) => {
  const ski = useContext(Context);
  const settings = `${deck.theme ?? ''} ${deck.character ?? ''} ${deck.people ?? ''}`;
  const done = ski.dressed === settings;
  const look = done ? undefined : ski.themes.find(({ id }) => id === deck.theme);
  const chosen = useChoice<Theme>(look, look?.theme);
  const theme = chosen ?? ski.theme;
  const someone = done || !deck.character || deck.character === theme.character?.id ? undefined : charactersIn(ski).find(({ id }) => id === deck.character);
  const guest = useChoice<Character>(someone, someone?.character);
  const others = useEveryone(done || !deck.people ? NONE : charactersIn(ski).filter(({ id }) => deck.people!.includes(id)));
  const value = useMemo<Inside>(() => {
    const dressed = deck.character === false ? { ...theme, character: undefined } : guest ? withSomeone(theme, guest) : theme;
    return { ...ski, theme: dressed, dressed: settings, people: others };
  }, [ski, theme, guest, others, deck.character, settings]);
  if (done) return children;
  // A moment of nothing is better than a flash of the wrong look or character.
  if (chosen === undefined || guest === undefined || others === undefined) return null;
  const dressed = <Context value={value}>{children}</Context>;
  return value.theme.id ? <div className="ski-themed" {...marksOf(value.theme)} style={{ display: 'contents' }}>{dressed}</div> : dressed;
};

/** Gives a view the look its deck asks for. */
export const themed = <P extends { deck: ParsedDeck }>(View: React.FC<P>): React.FC<P> => {
  const Themed: React.FC<P> = (props) => <DeckTheme deck={props.deck}><View {...props} /></DeckTheme>;
  return Themed;
};

/** True only on the stage an audience sees, not in the small previews of it. */
export const OnStage = createContext(false);

/** Sets the accent colour for everything inside. */
export const accent = (theme: Theme, index: number): { className: string; style?: React.CSSProperties } =>
  theme.accents?.length
    ? { className: 'ski-accent', style: { '--ski-accent': theme.accents[index % theme.accents.length] } as React.CSSProperties }
    : { className: '' };
