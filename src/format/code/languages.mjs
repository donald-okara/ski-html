// The languages Ski can colour, by the names people write after ```. This list is
// small and always there. The rules of a language come only when a page uses it.

/**
 * `name` is what people call it, `also` its other names in small letters, and
 * `needs` the languages that can stand inside it.
 * @typedef {{ id: string, name: string, also: string[], needs?: string[] }} Language
 */

/** @type {Language[]} */
export const LANGUAGES = [
  { id: 'bash', name: 'Shell', also: ['sh', 'shell', 'zsh', 'console', 'shellscript'] },
  { id: 'c', name: 'C', also: ['h'] },
  { id: 'cpp', name: 'C++', also: ['c++', 'cc', 'cxx', 'hpp', 'h++'] },
  { id: 'csharp', name: 'C#', also: ['cs', 'c#'] },
  { id: 'css', name: 'CSS', also: [] },
  { id: 'dart', name: 'Dart', also: ['flutter'] },
  { id: 'diff', name: 'Diff', also: ['patch'] },
  { id: 'dockerfile', name: 'Dockerfile', also: ['docker', 'containerfile'], needs: ['bash'] },
  { id: 'go', name: 'Go', also: ['golang'] },
  { id: 'graphql', name: 'GraphQL', also: ['gql'] },
  { id: 'groovy', name: 'Groovy, Gradle', also: ['gradle'] },
  { id: 'html', name: 'HTML', also: ['htm', 'xhtml'], needs: ['css', 'javascript'] },
  { id: 'java', name: 'Java', also: [] },
  { id: 'javascript', name: 'JavaScript', also: ['js', 'mjs', 'cjs', 'node'] },
  { id: 'json', name: 'JSON', also: ['jsonc', 'json5'] },
  { id: 'jsx', name: 'JSX', also: ['react'] },
  { id: 'kotlin', name: 'Kotlin', also: ['kt', 'kts', 'gradle.kts', 'compose'] },
  { id: 'lua', name: 'Lua', also: [] },
  { id: 'markdown', name: 'Markdown', also: ['md', 'mdx'] },
  { id: 'mysql', name: 'MySQL', also: ['mariadb'] },
  { id: 'php', name: 'PHP', also: ['php8'] },
  { id: 'postgresql', name: 'PostgreSQL', also: ['postgres', 'pgsql', 'plpgsql', 'psql'] },
  { id: 'python', name: 'Python', also: ['py', 'python3'] },
  { id: 'ruby', name: 'Ruby', also: ['rb'] },
  { id: 'rust', name: 'Rust', also: ['rs'] },
  { id: 'scala', name: 'Scala', also: ['sc'] },
  { id: 'scss', name: 'SCSS', also: ['sass'] },
  { id: 'sql', name: 'SQL', also: [] },
  { id: 'sqlite', name: 'SQLite', also: ['sqlite3'] },
  { id: 'swift', name: 'Swift', also: ['swiftui'] },
  { id: 'toml', name: 'TOML', also: ['ini', 'properties'] },
  { id: 'tsx', name: 'TSX', also: [] },
  { id: 'typescript', name: 'TypeScript', also: ['ts', 'mts', 'cts'] },
  { id: 'xml', name: 'XML', also: ['svg', 'plist', 'xsl', 'xsd'] },
  { id: 'yaml', name: 'YAML', also: ['yml'] },
];

/** @type {Map<string, Language>} */
const byName = new Map(LANGUAGES.flatMap((one) => [one.id, ...one.also]
  .map((name) => /** @type {[string, Language]} */ ([name, one]))));

/** The language somebody means with a name, or undefined for one Ski doesn't know. @param {string} name */
export const languageOf = (name) => byName.get(name.trim().toLowerCase());

/** These languages, and the ones that can stand inside them. Names Ski doesn't know are left out. @param {Iterable<string>} names */
export const withInner = (names) => {
  /** @type {Set<string>} */
  const all = new Set();
  const add = (/** @type {string} */ name) => {
    const one = languageOf(name);
    if (!one || all.has(one.id)) return;
    all.add(one.id);
    one.needs?.forEach(add);
  };
  for (const name of names) add(name);
  return [...all].sort();
};

/**
 * The languages that the code blocks of a text use, and the ones inside them.
 * It looks at every line that could start a block, so it may find one too many, never one too few.
 * @param {string} text
 */
export const languagesIn = (text) =>
  withInner([...text.matchAll(/^[ \t>*+\-\d.)]*(?:`{3,}|~{3,})(.*)$/gm)].map(([, info]) => info.replace(/["“][^"”]*["”]|\{[^}]*\}/g, ' ').trim().split(/\s+/)[0]));
