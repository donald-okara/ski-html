import rules from 'highlight.js/lib/languages/dart';
import { CALLS, TYPES, type Grammar } from '../grammar';

export default { id: 'dart', rules, more: [CALLS, TYPES] } satisfies Grammar;
