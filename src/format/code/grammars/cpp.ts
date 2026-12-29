import cpp from 'highlight.js/lib/languages/cpp';
import { CALLS, TYPES, type Grammar } from '../grammar';
import { beside } from './c';

export default { id: 'cpp', rules: cpp, words: beside, more: [CALLS, TYPES] } satisfies Grammar;
