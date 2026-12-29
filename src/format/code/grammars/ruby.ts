import type { LanguageFn, Mode } from 'highlight.js';
import ruby from 'highlight.js/lib/languages/ruby';
import { CALLS, TYPES, type Grammar } from '../grammar';

/** "if /#{part}/" is a pattern. The rules know only the ones after a sign, and take the # for a comment. */
const rules: LanguageFn = (hljs) => {
  const all = ruby(hljs);
  const text = all.contains.find((mode) => mode.className === 'string')!;
  const inside = text.contains!.filter((mode) => mode !== 'self') as Mode[];
  all.contains.unshift({
    scope: 'regexp',
    begin: /(?<=(?:\b(?:if|elsif|unless|while|until|and|or|not|when|then|return|in)\s|[&|(,=~!{[]) *)\/(?![ =])(?=[^\n]*\/)/,
    end: /\/[a-z]*/,
    contains: inside,
  });
  return all;
};

export default { id: 'ruby', rules, more: [[/(?<=\bdef\s+(?:self\.)?)[a-z_]\w*[?!=]?/g, 'name'], CALLS, TYPES] } satisfies Grammar;
