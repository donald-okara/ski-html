import type { Grammar } from '../grammar';
import javascript from './javascript';

export default { ...javascript, id: 'jsx' } satisfies Grammar;
