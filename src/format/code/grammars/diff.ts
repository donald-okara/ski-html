import rules from 'highlight.js/lib/languages/diff';
import type { Grammar } from '../grammar';

export default { id: 'diff', rules, scopes: { meta: 'note' } } satisfies Grammar;
