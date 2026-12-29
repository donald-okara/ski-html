import xml from 'highlight.js/lib/languages/xml';
import type { Grammar } from '../grammar';

export default { id: 'html', rules: xml, scopes: { attr: 'name', meta: 'mark', keyword: 'mark' } } satisfies Grammar;
