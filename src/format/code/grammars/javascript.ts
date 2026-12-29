import javascript from 'highlight.js/lib/languages/javascript';
import type { Grammar } from '../grammar';
import { more, NAMES, withJsx } from './script';

export const rules = withJsx(javascript);
export default { id: 'javascript', rules, more, names: NAMES } satisfies Grammar;
