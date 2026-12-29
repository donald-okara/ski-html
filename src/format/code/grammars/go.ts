import rules from 'highlight.js/lib/languages/go';
import { CALLS, type Grammar } from '../grammar';

export default { id: 'go', rules, more: [CALLS] } satisfies Grammar;
