import { marked } from 'marked';
import { characterIn } from './characters';
import { parseDeck, type ParseOptions } from './parseDeck';
import type { Beat, Block, CueValues, ParsedDeck, Scene } from './types';

// A talk for people who only watch. It is built up from what the slides show,
// not cut down from the text, so anything forgotten here is missing for them,
// never leaked to them.

/** Text an audience can't see on the slide, but could find in the page: HTML comments, and links that nothing uses. */
const withoutHidden = (text: string): string => {
  const hidden = new Set<string>();
  const tokens = marked.lexer(text);
  marked.walkTokens(tokens, (token) => {
    if (token.type === 'html') for (const [comment] of token.raw.matchAll(/<!--[\s\S]*?(?:-->|$)/g)) hidden.add(comment);
    if (token.type === 'def') hidden.add(token.raw.trim());
  });
  let seen = text;
  // A used link is written out by its own name, so its line has to stay.
  for (const one of hidden) {
    const label = one.match(/^\[([^\]]+)\]:/)?.[1];
    if (label && seen.split(one).join('').toLowerCase().includes(`[${label.toLowerCase()}]`)) continue;
    seen = seen.split(one).join('');
  }
  return seen.trim();
};

const shown = (block: Block): Block[] => {
  switch (block.kind) {
    case 'markdown': {
      const text = withoutHidden(block.text);
      return text ? [{ kind: 'markdown', text }] : [];
    }
    case 'chart': return [{ kind: 'chart', chart: block.chart }];
    // A clip is the same for everyone, and starts at once.
    case 'demo': return [{ kind: 'demo', name: block.name, show: block.show === 'still' ? 'still' : 'clip', ...(block.frame && { frame: block.frame }) }];
    case 'qr': return [{ kind: 'qr', text: block.text }];
    // Its message is for the writer and can repeat a line of the text.
    case 'broken': return [];
  }
};

const same = (a: CueValues, b: CueValues, words: string[]) => words.every((word) => a[word] === b[word]);

export interface AudienceDeck {
  /** No scripts, times, problems or line numbers. */
  deck: ParsedDeck;
  /** Why this talk should not be shown yet, in words for its writer. */
  stop?: string;
  /** Everyone who is on a slide, by id. Empty when no slide has a character. */
  people: string[];
}

/** What an audience may have of a talk. */
export const audienceDeck = (source: string, options: ParseOptions = {}): AudienceDeck => {
  const { isPresentation, scenes, theme, character, problems } = parseDeck(source, options);
  const { characters = [] } = options;
  const usual = character === false ? undefined : characterIn(source, options).id;
  const theirs = new Set(characters.flatMap(({ cues }) => Object.keys(cues ?? {})));
  const seen = (id: string, cues: CueValues) => characters.find((one) => one.id === id)?.shows?.(cues) ?? true;
  const people = new Set<string>();

  /** The line in a step, if whoever says it is there to be seen. Without that nobody hears it, so it isn't public. */
  const saysIn = ({ standing }: Scene, { says, each, cues }: Beat): Beat['says'] => {
    if (!says || character === false) return undefined;
    const { who, text } = says;
    if (standing && !standing.some(({ id }) => id === who)) return undefined;
    if (who !== undefined && !seen(who, each?.[who] ?? cues)) return undefined;
    return { ...(who !== undefined && { who }), text };
  };

  const shownScenes = scenes.flatMap((scene): Scene[] => {
    const { title, slug, standing, transition } = scene;
    const beats: Beat[] = [];
    for (const from of scene.beats) {
      const says = saysIn(scene, from);
      const beat: Beat = {
        cues: { ...from.cues }, blocks: from.blocks.flatMap(shown), script: '', line: 0,
        ...(from.each && { each: Object.fromEntries(Object.entries(from.each).map(([id, cues]) => [id, { ...cues }])) }),
        ...(says && { says }),
      };
      const before = beats.at(-1);
      // Nobody sees a pose on a slide without a character.
      const words = Object.keys(beat.cues).filter((word) => standing?.length !== 0 || !theirs.has(word));
      const still = before && !before.says && !says && same(before.cues, beat.cues, words)
        && Object.entries(beat.each ?? {}).every(([id, cues]) => same(before.each?.[id] ?? {}, cues, Object.keys(cues)));
      // A step that only had notes changes nothing on the slide.
      if (still && !beat.blocks.length) continue;
      beats.push(beat);
    }
    if (!title && !beats.some((beat) => beat.blocks.length || beat.says)) return [];
    const here = standing?.map(({ id, side }) => ({ id, side }));
    const ids = here ? here.map(({ id }) => id) : usual === undefined ? [] : [usual];
    for (const id of ids) if (scene.beats.some(({ each, cues }) => seen(id, each?.[id] ?? cues))) people.add(id);
    return [{ title, slug, beats, line: 0, ...(here && { standing: here }), ...(transition && { transition }) }];
  });
  // The page needs to know whom to have ready, beside the usual one.
  const others = [...people].filter((id) => id !== usual);
  const deck: ParsedDeck = {
    isPresentation, scenes: shownScenes,
    ...(theme && { theme }),
    ...((character === false || (character !== undefined && (people.has(character) || shownScenes.some(({ standing }) => !standing)))) && { character }),
    ...(others.length && { people: others }),
    problems: [],
  };
  const cast = [...people];
  // It may have been meant as ":: say", and then the notes under it read as part of the slide.
  const unknown = problems.find(({ message }) => /^":: \S+" is not a command/.test(message));
  if (unknown) return { deck, people: cast, stop: `Line ${unknown.line} starts with "::" but isn't a command. If it was meant to be ":: say", the notes under it would show. Fix that line first.` };
  if (!deck.scenes.length) return { deck, people: cast, stop: 'This talk has no slides yet.' };
  return { deck, people: cast };
};

/** All the text of an audience's deck that can point at pictures. */
export const markdownIn = (deck: ParsedDeck): string =>
  deck.scenes.flatMap(({ beats }) => beats.flatMap(({ blocks }) => blocks.flatMap((block) => (block.kind === 'markdown' ? [block.text] : [])))).join('\n\n');
