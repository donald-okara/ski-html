import type { LanguageFn, Mode } from 'highlight.js';
import kotlin from 'highlight.js/lib/languages/kotlin';
import { CALLS, TYPES, type Grammar } from '../grammar';

/** The rules leave the code in "${…}" alone. It is code like any other. */
const rules: LanguageFn = (hljs) => {
  const all = kotlin(hljs);
  const text = all.contains.find((mode) => mode.className === 'string')!;
  const inside = text.variants![0].contains!.find((mode) => mode !== 'self' && mode.className === 'subst') as Mode;
  const parts: Mode[] = [text, hljs.C_NUMBER_MODE, hljs.C_LINE_COMMENT_MODE, hljs.C_BLOCK_COMMENT_MODE];
  // Braces come in pairs in there: "${list.map { it.name }}".
  parts.push({ begin: /\{/, end: /\}/, keywords: all.keywords, contains: ['self', ...parts] });
  Object.assign(inside, { keywords: all.keywords, contains: parts });
  return all;
};

// "open class" has a key word, and "open(row.id)" only a name.
export default { id: 'kotlin', rules, scopes: { symbol: 'mark' }, names: /\b(?:data|external|infix|inner|open|operator|value)(?=\s*[(.=,:)])/g, more: [CALLS, TYPES] } satisfies Grammar;
