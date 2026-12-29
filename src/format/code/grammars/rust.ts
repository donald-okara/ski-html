import rules from 'highlight.js/lib/languages/rust';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default { id: 'rust', rules, more: [CALLS, TYPES] } satisfies Grammar;
