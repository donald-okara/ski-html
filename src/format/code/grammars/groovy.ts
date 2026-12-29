import groovy from 'highlight.js/lib/languages/groovy';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default { id: 'groovy', rules: groovy, more: [[/@[A-Za-z_][\w.]*/g, 'mark'], CALLS, TYPES] } satisfies Grammar;
