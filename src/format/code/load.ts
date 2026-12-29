import type { Engine } from './colours';

// For a site: each language is a file of its own, and a page only fetches the ones it shows.

const FILES: Record<string, () => Promise<{ default: unknown }>> = {
  bash: () => import('./grammars/bash'),
  c: () => import('./grammars/c'),
  cpp: () => import('./grammars/cpp'),
  csharp: () => import('./grammars/csharp'),
  css: () => import('./grammars/css'),
  dart: () => import('./grammars/dart'),
  diff: () => import('./grammars/diff'),
  dockerfile: () => import('./grammars/dockerfile'),
  go: () => import('./grammars/go'),
  graphql: () => import('./grammars/graphql'),
  groovy: () => import('./grammars/groovy'),
  html: () => import('./grammars/html'),
  java: () => import('./grammars/java'),
  javascript: () => import('./grammars/javascript'),
  json: () => import('./grammars/json'),
  jsx: () => import('./grammars/jsx'),
  kotlin: () => import('./grammars/kotlin'),
  lua: () => import('./grammars/lua'),
  markdown: () => import('./grammars/markdown'),
  mysql: () => import('./grammars/mysql'),
  php: () => import('./grammars/php'),
  postgresql: () => import('./grammars/postgresql'),
  python: () => import('./grammars/python'),
  ruby: () => import('./grammars/ruby'),
  rust: () => import('./grammars/rust'),
  scala: () => import('./grammars/scala'),
  scss: () => import('./grammars/scss'),
  sql: () => import('./grammars/sql'),
  sqlite: () => import('./grammars/sqlite'),
  swift: () => import('./grammars/swift'),
  toml: () => import('./grammars/toml'),
  tsx: () => import('./grammars/tsx'),
  typescript: () => import('./grammars/typescript'),
  xml: () => import('./grammars/xml'),
  yaml: () => import('./grammars/yaml'),
};

let engine: Promise<Engine> | undefined;
export const fetchLanguages = async (ids: string[]): Promise<Engine> => {
  engine ??= import('./engine').then((module) => module.createEngine());
  // One that can't be had now is tried again the next time.
  engine.catch(() => (engine = undefined));
  const [ready, ...found] = await Promise.all([engine, ...ids.map((id) => FILES[id]())]);
  for (const one of found) ready.add(one.default as never);
  return ready;
};
