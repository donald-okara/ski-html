import rules from 'highlight.js/lib/languages/swift';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default { id: 'swift', rules, more: [CALLS, TYPES] } satisfies Grammar;
