import dockerfile from 'highlight.js/lib/languages/dockerfile';
import type { Grammar } from '../grammar';

export default { id: 'dockerfile', rules: dockerfile, more: [[/(?<=^\s*FROM\s.*\s)AS(?=\s)/gim, 'word']] } satisfies Grammar;
