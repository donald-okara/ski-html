import python from 'highlight.js/lib/languages/python';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default {
  id: 'python', rules: python, more: [CALLS, TYPES],
  // Key words only at the start of a line, with something after them.
  names: /(?<![\w.])(?:match|case|type)(?=\s*[=.,)\]:[]|\s*$)|(?<=[^\s].*)\b(?:match|case|type)\b/gm,
} satisfies Grammar;
