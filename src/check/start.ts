import { audienceDeck, parseDeck, type AudienceDeck, type ParsedDeck } from '../format';
import { plain, wordsFor, type Character, type Theme } from '../theme';

// What `ski check` and `ski pictures` ask about a talk. It runs in Node, without a page: see cli/run.mjs.

export interface Parts {
  /** For a talk that doesn't ask for one. */
  theme?: Theme;
  themes?: { id: string; theme: Theme }[];
  characters?: { id: string; character: Character }[];
  demos?: string[];
  /** Demos that can't be live, and why. */
  notLive?: Record<string, string>;
  /** Demos without a clip, and why. Not `chosen` when the export was asked for stills only. */
  noClip?: Record<string, { chosen: boolean; reason: string }>;
}

export interface TalkReport {
  /** What has to be fixed: every message the editor would show. */
  problems: { line: number; message: string }[];
  /** Worth a look, and maybe fine. */
  looks: { line: number; message: string }[];
  slides: number;
  steps: number;
  /** Seconds the talk may take, if the writer said. */
  time?: number;
  /** Words in the notes. */
  said: number;
}

const FULL = 60;
const LONG_CODE = 12;

const words = (text: string) => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').match(/[\p{L}\p{N}][\p{L}\p{N}'’.,-]*/gu)?.length ?? 0;

const wordsOf = ({ theme = plain, themes = [], characters = [], demos }: Parts) => ({
  ...wordsFor({
    theme,
    themes: themes.map(({ id, theme: look }) => ({ id, name: look.name, cues: look.cues, theme: look })),
    characters: characters.map(({ id, character }) => ({ id, name: character.name ?? id, cues: character.cues, shows: character.shows, character })),
  }),
  demos,
});

/** Marks a writer leaves for something still to come: "[TODO: how many people?]". */
const gapsIn = (text: string) => text.split(/\r\n?|\n/).flatMap((line, i) => [...line.matchAll(/\[TODO\b[^\]]*\]?/gi)].map(([gap]) => ({ line: i + 1, message: `Still to fill in: ${gap}` })));

export const checkTalk = (text: string, parts: Parts = {}): TalkReport => {
  const deck: ParsedDeck = parseDeck(text, wordsOf(parts));
  const looks = gapsIn(text);
  let said = 0;
  deck.scenes.forEach((scene, i) => {
    const look = (message: string, line = scene.line) => looks.push({ line, message: `Slide ${i + 1}${scene.title ? `, "${scene.title}"` : ''}: ${message}` });
    const blocks = scene.beats.flatMap((beat) => beat.blocks);
    const seen = blocks.reduce((sum, block) => sum + (block.kind === 'markdown' ? words(block.text.replace(/^ {0,3}(`{3,}|~{3,})[\s\S]*?^ {0,3}\1.*$/gm, '')) : 0), 0);
    if (seen > FULL) look(`${seen} words to read. People can't read that and listen.`);
    for (const block of blocks) {
      if (block.kind === 'demo') {
        const { name, show } = block;
        const why = (reason: string) => (reason ? `: ${reason.replace(/\.$/, '')}` : '');
        const noClip = parts.noClip && Object.hasOwn(parts.noClip, name) ? parts.noClip[name] : undefined;
        if (show === 'live' && parts.notLive && Object.hasOwn(parts.notLive, name)) look(`the demo "${name}" can't be live, so its ${noClip ? 'still shows' : 'clip plays'}${why(parts.notLive[name])}.`);
        // Without a word after the name the clip plays, or the still when that is all somebody wanted.
        else if (noClip && (show === 'clip' || (!show && noClip.chosen))) look(`the demo "${name}" has no clip, so its still shows${why(noClip.reason)}.`);
      }
      if (block.kind === 'chart' && !block.chart.note) look('the chart doesn\'t say where its numbers are from. A "note:" line can.');
      if (block.kind !== 'markdown') continue;
      for (const [, , code] of block.text.matchAll(/^ {0,3}(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^ {0,3}\1/gm)) {
        const lines = code.trimEnd().split('\n').length;
        if (lines > LONG_CODE) look(`${lines} lines of code. Ten is a lot for the back row.`);
      }
      if (/!\[\s*\]\(/.test(block.text)) look("a picture has no description, for people who can't see it.");
    }
    const notes = scene.beats.map((beat) => beat.script).join(' ');
    said += words(notes);
    if (deck.isPresentation && !notes.trim()) look('no notes.');
  });
  return {
    problems: deck.scenes.length ? deck.problems : [{ line: 1, message: 'This talk has no slides yet. Start one with a line like ":: scene Hello".' }, ...deck.problems],
    looks: looks.sort((a, b) => a.line - b.line),
    slides: deck.scenes.length,
    steps: deck.scenes.reduce((sum, scene) => sum + scene.beats.length, 0),
    ...(deck.time !== undefined && { time: deck.time }),
    said,
  };
};

/** The slides without anything a slide doesn't show, for a picture of them. */
export const slidesOnly = (text: string, parts: Parts = {}): AudienceDeck => audienceDeck(text, wordsOf(parts));
export { themeFacts, type ThemeFacts } from './theme';
