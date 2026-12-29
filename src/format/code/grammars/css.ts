import rules from 'highlight.js/lib/languages/css';
import { CALLS, type Grammar } from '../grammar';

export default { id: 'css', rules, more: [CALLS] } satisfies Grammar;
