import type { Cues } from './types';

// How one line of the format is read. The parser and the editor share this, so
// they can't disagree about what a line is.

// "::scene" and ":: scene" both count. An unknown word only counts as a
// misspelt command when there is a space, so "::std" in prose is left alone.
export const UNKNOWN = /^ {0,3}::\s+(\S+)/;
export const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^`]*)$/;

/** Every command, with the theme's words. */
export const commandsWith = (cues: Cues = {}) => ['scene', 'beat', 'say', ...Object.keys(cues), 'demo', 'time', 'qr', 'theme', 'character', 'mascot', 'hide', 'line', 'transition'];
export const knownCommand = (commands: string[]) => new RegExp(`^ {0,3}::\\s*(${commands.join('|')})\\b\\s*(.*)$`, 'i');

/** The line that closes the code block opened at `start`, or `lines.length` when nothing does. */
export const fenceEnd = (lines: string[], start: number, marker: string): number => {
  const closing = new RegExp(`^ {0,3}\\${marker[0]}{${marker.length},}\\s*$`);
  let end = start + 1;
  while (end < lines.length && !closing.test(lines[end])) end++;
  return end;
};

/** "\:: scene" in notes is the words ":: scene", as it already is in Markdown. */
export const plainNote = (line: string) => line.replace(/^( {0,3})\\::/, '$1::');

/** Seconds in "20", "2:30", "1:05:00", "20 min" or "90 sec". null when it is none of those. */
export const readTime = (written: string): number | null => {
  const clock = written.match(/^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/);
  const plain = written.match(/^(\d{1,3}(?:\.\d+)?)\s*(m|min|mins|minutes?|s|sec|secs|seconds?)?$/i);
  const seconds = clock
    ? Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3])
    : plain ? Math.round(Number(plain[1]) * (/^s/i.test(plain[2] ?? '') ? 1 : 60)) : 0;
  return seconds || null;
};
