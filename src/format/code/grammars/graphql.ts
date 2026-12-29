import type { LanguageFn } from 'highlight.js';
import graphql from 'highlight.js/lib/languages/graphql';
import { TYPES, type Grammar } from '../grammar';

/** Descriptions between three quotes are missing from the rules. */
const rules: LanguageFn = (hljs) => {
  const all = graphql(hljs);
  all.contains.unshift({ scope: 'string', begin: /"""/, end: /"""/ });
  return all;
};

export default {
  id: 'graphql', rules, scopes: { symbol: null },
  more: [[/\b(?:implements|repeatable|extend)\b(?=\s)/g, 'word'], [/\bID\b/g, 'type'], TYPES],
} satisfies Grammar;
