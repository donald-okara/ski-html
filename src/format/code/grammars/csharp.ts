import rules from 'highlight.js/lib/languages/csharp';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default { id: 'csharp', rules, more: [CALLS, TYPES] } satisfies Grammar;
