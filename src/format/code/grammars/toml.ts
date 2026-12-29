import ini from 'highlight.js/lib/languages/ini';
import type { Grammar } from '../grammar';

export default { id: 'toml', rules: ini, scopes: { attr: 'name', section: 'type' } } satisfies Grammar;
