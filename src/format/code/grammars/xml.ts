import type { Grammar } from '../grammar';
import html from './html';

export default { ...html, id: 'xml' } satisfies Grammar;
