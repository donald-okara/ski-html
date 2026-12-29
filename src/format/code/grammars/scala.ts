import type { LanguageFn, Mode } from 'highlight.js';
import scala from 'highlight.js/lib/languages/scala';
import { CALLS, TYPES, type Grammar } from '../grammar';

/** Text and numbers are missing from the rules for "class Trip(name: String = "a", days: Int = 1)". */
const rules: LanguageFn = (hljs) => {
  const all = scala(hljs);
  const text = all.contains.filter((mode) => mode.className === 'string');
  for (const mode of all.contains) for (const part of mode.contains ?? []) if ((part as Mode).className === 'params') (part as Mode).contains!.push(...text, hljs.C_NUMBER_MODE);
  return all;
};

export default { id: 'scala', rules, more: [CALLS, TYPES] } satisfies Grammar;
