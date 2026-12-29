import c from 'highlight.js/lib/languages/c';
import { CALLS, type Grammar } from '../grammar';
import type { Colour } from '../colours';

/** The rules call these types, because they stand beside one. */
export const beside: Record<string, Colour> = Object.fromEntries(['const', 'static', 'volatile', 'extern', 'register', 'inline', 'restrict', 'constexpr', 'thread_local', 'mutable'].map((word) => [word, 'word']));

export default { id: 'c', rules: c, words: beside, more: [CALLS] } satisfies Grammar;
