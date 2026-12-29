import type { LanguageFn, Mode } from 'highlight.js';
import type { Colour } from '../colours';
import { CALLS, TYPES, type Grammar } from '../grammar';

// What JavaScript and TypeScript share, and JSX. highlight.js reads JSX as XML, so
// the code between braces in it stays plain. These rules go into the braces.

const NAME = /[A-Za-z][\w$.:-]*/;

/** Puts Ski's rules for JSX in the place of the package's. */
export const withJsx = (base: LanguageFn): LanguageFn => (hljs) => {
  const all = base(hljs);
  const values = all.contains.find((mode) => mode.contains?.some((one) => one !== 'self' && one.subLanguage === 'xml' && one.variants))!;
  const at = values.contains!.findIndex((one) => one !== 'self' && one.subLanguage === 'xml');
  const theirs = values.contains![at] as Mode;
  /** Tells a tag from a type, as in "<T,>(x: T) => x". */
  const isTag = theirs.variants!.find((one) => one['on:begin'])!['on:begin'];

  const code: Mode = { scope: 'subst', begin: /\{/, end: /\}/, keywords: all.keywords, contains: [] };
  const element: Mode = { variants: [], end: /\/>/ };
  /** From the ">" of the first tag to the end of the last one. */
  const children: Mode = { begin: />/, scope: 'quiet', end: [/<\//, /(?:[A-Za-z][\w$.:-]*)?/, /\s*>/], endScope: { 2: 'name' }, endsParent: true, contains: [code, element] };
  const head: Mode[] = [
    children, code, hljs.C_BLOCK_COMMENT_MODE,
    { scope: 'attribute', match: /[A-Za-z_][\w$:-]*/ },
    { scope: 'string', begin: /"/, end: /"/ }, { scope: 'string', begin: /'/, end: /'/ },
  ];
  element.variants = [
    { begin: /<(?=>)/, contains: [children] },
    { begin: [/</, NAME], beginScope: { 2: 'name' }, 'on:begin': isTag, contains: head },
  ];
  code.contains = [{ match: /\{\s*\}/ }, element, { ...code, contains: ['self', element, ...all.contains] }, ...all.contains];
  values.contains!.splice(at, 1, element);
  return all;
};

/** Words of the language that are ordinary names in most places, such as "of" and "type". */
export const NAMES = /(?<![\w$])(?:from|of|as|get|set|static|async|type|declare|abstract|readonly|override|satisfies|namespace|module|private|public|protected|implements|interface)(?=\s*(?:[=.,;)?:\]]|$(?![\s\S])))|(?<=\.)[\w$]+|(?<=[(,]\s*)(?:from|of|as|get|set|type)(?=\s*[,)])/g;

const PLAIN_TYPES = ['any', 'void', 'number', 'boolean', 'string', 'object', 'never', 'symbol', 'bigint', 'unknown'];
export const typeWords: Record<string, Colour> = Object.fromEntries(PLAIN_TYPES.map((word) => [word, 'type']));
export const more: Grammar['more'] = [
  // "get<K extends keyof T>(id)"
  [/(?<![\w$.])[a-z_$][\w$]*(?=<[^<>()=;]*>\()/g, 'name'], CALLS, TYPES,
];
