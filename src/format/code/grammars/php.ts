import php from 'highlight.js/lib/languages/php';
import type { Colour } from '../colours';
import { CALLS, TYPES, type Grammar } from '../grammar';

const types: Record<string, Colour> = Object.fromEntries(['int', 'float', 'string', 'bool', 'array', 'mixed', 'void', 'object', 'iterable', 'callable', 'never'].map((word) => [word, 'type']));

export default { id: 'php', rules: php, words: types, more: [CALLS, TYPES] } satisfies Grammar;
