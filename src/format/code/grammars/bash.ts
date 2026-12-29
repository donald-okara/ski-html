import bash from 'highlight.js/lib/languages/bash';
import type { Grammar } from '../grammar';

export default { id: 'bash', rules: bash, scopes: { built_in: 'name', meta: 'note' } } satisfies Grammar;
