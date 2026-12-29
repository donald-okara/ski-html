import rules from 'highlight.js/lib/languages/java';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default { id: 'java', rules, more: [CALLS, TYPES] } satisfies Grammar;
