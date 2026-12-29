import yaml from 'highlight.js/lib/languages/yaml';
import type { Grammar } from '../grammar';

export default { id: 'yaml', rules: yaml, scopes: { attr: 'name' } } satisfies Grammar;
