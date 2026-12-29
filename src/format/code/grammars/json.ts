import json from 'highlight.js/lib/languages/json';
import type { Grammar } from '../grammar';

export default { id: 'json', rules: json, scopes: { attr: 'name' } } satisfies Grammar;
