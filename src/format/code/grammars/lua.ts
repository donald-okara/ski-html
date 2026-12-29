import rules from 'highlight.js/lib/languages/lua';
import { CALLS, type Grammar } from '../grammar';

export default { id: 'lua', rules, more: [CALLS] } satisfies Grammar;
