import rules from 'highlight.js/lib/languages/scss';
import { CALLS, type Grammar } from '../grammar';

export default { id: 'scss', rules, more: [CALLS] } satisfies Grammar;
