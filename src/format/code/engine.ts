/*! Has highlight.js, copyright (c) 2006 Ivan Sagalaev and others, BSD-3-Clause: github.com/highlightjs/highlight.js/blob/main/LICENSE */
import core from 'highlight.js/lib/core';
import type { Colour, Engine } from './colours';
import type { Grammar } from './grammar';

// highlight.js reads the code. This turns what it found into Ski's few colours,
// and adds what a language needs beside it.

/** Plain, and closed to `more`: words between two tags are not code. */
const QUIET = 'quiet';

/** highlight.js's scopes. One that isn't here keeps the colour around it. */
const SCOPES: Record<string, Found | null> = {
  quiet: QUIET,
  keyword: 'word', literal: 'word', 'variable.language': 'word', section: 'word',
  string: 'text', regexp: 'text', symbol: 'text', code: 'text', subst: null,
  comment: 'note', quote: null, number: 'number',
  type: 'type', 'title.class': 'type', 'title.class.inherited': 'type', name: 'type', 'selector-tag': 'type', 'selector-class': 'type', 'selector-id': 'type',
  'title.function': 'name', 'title.function.invoke': 'name', attribute: 'name', attr: null,
  meta: 'mark', addition: 'added', deletion: 'removed',
  operator: null, punctuation: null, tag: null, variable: null, params: null, property: null, 'variable.constant': null,
};
/** Everything inside these looks the same. */
const WHOLE = new Set<Found | undefined>(['note', 'added', 'removed']);
const LETTERS: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'" };

type Found = Colour | typeof QUIET;
interface Part { grammar: Grammar; from: number; to: number }

export const createEngine = (): Engine & { add: (grammar: Grammar) => void } => {
  const hljs = core.newInstance();
  const known = new Map<string, Grammar>();
  return {
    add: (grammar) => {
      hljs.registerLanguage(grammar.id, grammar.rules);
      known.set(grammar.id, grammar);
    },
    has: (id) => known.has(id),
    colours: (whole, id) => {
      // Some rules take far longer for a word of thousands of letters, such as a
      // picture written as text. They see the start of it, and the rest looks the same.
      const long = [...whole.matchAll(/(?<=[\w$]{100})[\w$]+/g)].filter(({ 0: rest }) => rest.length > 200);
      let code = '';
      let from = 0;
      for (const { index, 0: rest } of long) {
        code += whole.slice(from, index);
        from = index + rest.length;
      }
      code += whole.slice(from);
      const colours: (Found | undefined)[] = [];
      /** What is open around this place: its colour, and whose rules read it. */
      const open: { colour?: Found; grammar: Grammar; part?: Part }[] = [{ grammar: known.get(id)! }];
      /** Where each language inside this one starts and ends. */
      const parts: Part[] = [];

      const meaning = (scope: string, text: () => string): Found | null | undefined => {
        const { grammar } = open.at(-1)!;
        const own = grammar.scopes?.[scope];
        if (own !== undefined) return own;
        if (scope !== 'built_in' && scope !== 'title') return SCOPES[scope];
        // These two say "a name of some kind". Functions are the ones that get called.
        const [, name = '', called] = text().match(/^([\w$!?]+)(\s*(?:<[^<>()]*>)?\s*\()?/) ?? [];
        return called ? 'name' : scope === 'built_in' || /^[A-Z]/.test(name) ? 'type' : 'name';
      };

      const { value } = hljs.highlight(code, { language: id, ignoreIllegals: true });
      for (const [, scope, end, letter, text] of value.matchAll(/<span class="([^"]*)">|(<\/span>)|(&(?:amp|lt|gt|quot|#x27);)|([^<&]+)/g)) {
        const { colour, grammar } = open.at(-1)!;
        const at = colours.length;
        if (scope?.startsWith('language-')) {
          const inner = WHOLE.has(colour) ? undefined : known.get(scope.slice('language-'.length));
          const part = inner && { grammar: inner, from: at, to: code.length };
          if (part) parts.push(part);
          open.push(part ? { grammar: part.grammar, part } : { colour, grammar });
        } else if (scope !== undefined) {
          // "hljs-title function_" is title.function.
          const name = scope.replace(/^hljs-/, '').replace(/_+(?= |$)/g, '').replaceAll(' ', '.');
          const means = meaning(name, () => code.slice(at, at + 200));
          // A key word in a line like "#include" is part of that line.
          const same = means === undefined || WHOLE.has(colour) || (colour === 'mark' && !['text', 'number', 'note'].includes(means!));
          open.push({ colour: same ? colour : means ?? undefined, grammar });
        } else if (end) {
          const { part } = open.pop()!;
          if (part) part.to = at;
        } else {
          for (let i = (letter ? LETTERS[letter] : text).length; i > 0; i--) colours.push(colour);
        }
      }
      if (colours.length !== code.length) return null;

      /** Goes over the parts that belong to one language, and leaves out any other language in them. */
      const owner = parts.length ? new Array<Grammar>(code.length).fill(open[0].grammar) : undefined;
      for (const { grammar, from, to } of parts) owner!.fill(grammar, from, to);
      const each = (grammar: Grammar, pattern: RegExp, use: (text: string, from: number) => void) => {
        for (const found of code.matchAll(pattern)) if (!owner || owner[found.index] === grammar) use(found[0], found.index);
      };
      /** Is all of it like this? */
      const all = (from: number, length: number, colour?: Colour) => {
        for (let i = from; i < from + length; i++) if (colours[i] !== colour) return false;
        return true;
      };
      for (const grammar of new Set([open[0].grammar, ...parts.map((part) => part.grammar)])) {
        const { words, names, more = [] } = grammar;
        if (words) each(grammar, /[\w$]+/g, (text, from) => {
          if (Object.hasOwn(words, text) && (all(from, text.length, 'word') || all(from, text.length, 'type') || all(from, text.length, 'name'))) colours.fill(words[text], from, from + text.length);
        });
        if (names) each(grammar, names, (text, from) => { if (all(from, text.length, 'word')) colours.fill(undefined, from, from + text.length); });
        for (const [pattern, colour] of more) each(grammar, pattern, (text, from) => { if (all(from, text.length)) colours.fill(colour, from, from + text.length); });
      }
      // The end of a number, such as the "ul" of 0x1Ful.
      for (const { index, 0: text } of code.matchAll(/(?<=\d)\w+/g)) {
        if (colours[index - 1] !== 'number') continue;
        for (let i = index; i < index + text.length && (!colours[i] || colours[i] === 'number'); i++) colours[i] = 'number';
      }
      for (const { index, 0: rest } of long) colours.splice(index, 0, ...new Array<Found | undefined>(rest.length).fill(colours[index - 1]));
      return colours.map((colour) => (colour === QUIET ? undefined : colour));
    },
  };
};
