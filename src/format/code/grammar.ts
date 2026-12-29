import type { LanguageFn } from 'highlight.js';
import type { Colour } from './colours';

/** One language: highlight.js's rules, and what Ski does differently. */
export interface Grammar {
  id: string;
  rules: LanguageFn;
  /** Patterns for what the rules leave plain. They never reach into text or comments. */
  more?: [RegExp, Colour][];
  /** What one of highlight.js's scopes means here, if it isn't the usual. null for plain. */
  scopes?: Record<string, Colour | null>;
  /** Words that are something else than the rules say. */
  words?: Record<string, Colour>;
  /** Places where a key word is only a name, such as "match" in Python's "match = 3". */
  names?: RegExp;
}

/** For `more`: something that is called, and a name written the way types are. */
export const CALLS: [RegExp, Colour] = [/(?<![\w$])[A-Za-z_$][\w$]*(?=\()/g, 'name'];
export const TYPES: [RegExp, Colour] = [/(?<![\w$])[A-Z][A-Z\d]*[a-z][\w$]*/g, 'type'];
