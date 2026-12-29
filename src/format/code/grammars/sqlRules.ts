import type { LanguageFn, Mode } from 'highlight.js';
import { CALLS, type Grammar } from '../grammar';

// SQL for PostgreSQL, MySQL and SQLite. The package has one set of rules for
// standard SQL and one for PostgreSQL, and neither knows what people put on a
// slide: LIMIT, AUTOINCREMENT, "ON CONFLICT", backticks. Many of SQL's words are
// also fine names for a column, so those only count where they can mean something.

const list = (words: string) => words.trim().split(/\s+/);

/** Key words wherever they stand. */
const EVERYWHERE = list(`
  select from where group having order by limit offset fetch distinct all any some exists between like is null not and or in as on using
  join inner outer left right full cross natural union intersect except with recursive insert into values update set delete returning
  create alter drop table view index unique primary foreign references constraint check default add column rename to cascade restrict
  if else then when case end asc desc nulls true false unknown collate over partition window filter within lateral
  current_date current_time current_timestamp generated always identity temporary temp database schema`);
const POSTGRES = list('ilike similar only materialized concurrently except conflict nothing');
const MYSQL = list('auto_increment unsigned zerofill rlike regexp straight_join force ignore engine charset div xor');
const SQLITE = list('autoincrement glob rowid without virtual ignore abort indexed conflict nothing strict');

/** Key words at the start of a statement, or after another one. In other places they are names. */
const FIRST = 'begin|commit|rollback|savepoint|release|start transaction|explain|analyze|vacuum|truncate|grant|revoke|call|execute|prepare|deallocate|merge|copy|comment|lock|show|describe|desc|use|replace|pragma|attach|detach|reindex|set|do|declare|refresh|listen|notify';
/** A key word in these company only. */
const TOGETHER = [
  /\b(?:primary|foreign|duplicate|unique|partition)\s+key\b/,
  /\bkey\s+update\b/,
  /\b(?:create|alter|drop|replace)(?:\s+or\s+replace)?(?:\s+(?:temp|temporary|materialized|unique|virtual|recursive|aggregate|constraint|event))*\s+(?:function|procedure|trigger|type|domain|sequence|extension|policy|role|user|rule|event|server|publication|subscription|aggregate|operator|tablespace)\b/,
  /\b(?:language|owner|tablespace)(?=\s+(?:plpgsql|sql|c|plpython3u|to|'))/,
  /\b(?:for each|before|after|instead of)\s+(?:row|statement|insert|update|delete|truncate)\b/,
  /\bfor\s+(?:each\s+)?(?:row|select|insert|update|delete|share|all|no key)\b/,
  /\b(?:row|rows|range|groups)\s+between\b/, /\b(?:unbounded\s+)?(?:preceding|following)\b/, /\bcurrent\s+row\b/, /\bnulls\s+(?:first|last)\b/,
  /\bdo\s+(?:update|nothing)\b/, /\bwith(?:out)?\s+(?:time zone|ordinality|check option|no data)\b/, /\bat\s+time\s+zone\b/, /\benable\s+row\s+level\s+security\b/,
  /\b(?:read|repeatable)\s+(?:only|write|committed|uncommitted)\b/, /\b(?:row_number|rank|dense_rank)\b(?=\s*\()/, /\bfetch\s+(?:first|next)\b/, /\brows?\s+only\b/, /\binsert\s+or\s+(?:ignore|replace|abort|fail|rollback)\b/,
  /\breturns\b(?=\s+\w)/, /\breturns\s+(?:table|setof|trigger|null)\b/, /\bexecute\s+(?:function|procedure)\b/, /\b(?:security\s+(?:definer|invoker)|immutable|volatile)\b(?=\s)/,
  /\bload\s+data\b/, /\bshow\s+(?:tables|databases|columns|indexes|create table)\b/, /\bwith\s+rollup\b/, /\b(?:modify|change)\s+column\b/,
];
/** The words of a function's body. */
const BODY = list('begin end declare return raise notice warning exception elsif elseif loop while for foreach exit continue perform execute found diagnostics get strict next query call leave iterate until repeat do');

/** Types that nobody calls a column. */
const TYPES = 'integer|int[248]?|smallint|bigint|tinyint|mediumint|(?:small|big)?serial|decimal|numeric|double precision|float[48]?|varchar|nvarchar|character varying|varbinary|bytea|boolean|bool|timestamptz|timetz|timestamp|datetime|jsonb|uuid|tinytext|mediumtext|longtext|blob|(?:tiny|medium|long)blob|tsvector|tsquery|citext|inet|cidr|hstore|int4range|tstzrange|daterange';
/** Types that are good names too. They count behind a name, "::" or a word such as AS. */
const MAYBE = 'text|date|time|year|json|xml|real|double|enum|char|character|bit|money|point|polygon|geometry|geography|interval|vector|any';

export const sql = (id: string, words: string[], { mysql = false, dollars = !mysql }: { mysql?: boolean; dollars?: boolean } = {}): Grammar => {
  const rules: LanguageFn = (hljs) => {
    const key = new Set(words);
    const string: Mode = { scope: 'string', variants: [
      { begin: /'/, end: /'/, contains: [{ match: /''/ }, ...(mysql ? [hljs.BACKSLASH_ESCAPE] : [])] },
      ...(mysql ? [{ begin: /"/, end: /"/, contains: [{ match: /""/ }, hljs.BACKSLASH_ESCAPE] }] : [{ begin: /\bE'/, end: /'/, contains: [{ match: /''/ }, hljs.BACKSLASH_ESCAPE] }, { begin: /\b[XBN]'/, end: /'/ }]),
    ] };
    const comment: Mode = { variants: [hljs.COMMENT(/--/, /$/), ...(mysql ? [hljs.HASH_COMMENT_MODE] : []), hljs.COMMENT(/\/\*/, /\*\//, { contains: mysql ? [] : ['self'] })] };
    const keywords = { $pattern: /[A-Za-z_]\w*/, keyword: words };
    const body = { $pattern: /[A-Za-z_]\w*/, keyword: [...words, ...BODY] };
    const start = new RegExp(`(?<=^\\s*|[;(]\\s*|\\bexplain\\s+)(?:${FIRST})\\b`);
    const contains: Mode[] = [
      comment, string,
      // Quoted names, and what comes after a dot.
      ...(mysql ? [] : [{ begin: /"/, end: /"/, contains: [{ match: /""/ }] }]),
      { begin: /`/, end: /`/ }, { match: /\.\s*[A-Za-z_"`][\w$]*/ },
      { scope: 'number', match: /(?<![\w$.])(?:0x[\da-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?|\.\d+)\b/ },
      { match: /(?<!:)[$@:]\w+\b(?!\$)/ },
      ...TOGETHER.map((match): Mode => ({ scope: 'keyword', match })),
      { scope: 'keyword', match: start },
      { scope: 'type', match: new RegExp(`(?<=::\\s*)[a-z_]\\w*|\\b(?:${TYPES})\\b(?!\\s*\\.)`) },
      { scope: 'type', match: new RegExp(`(?<=[\\w"\`)]\\s+)(?:${MAYBE})\\b(?=\\s*(?:[(),;\\[]|$|\\s\\w|'))`), 'on:begin': (match, response) => {
        // "title TEXT" is a type and "SELECT text" is a column.
        const before = match.input!.slice(Math.max(0, match.index! - 40), match.index).match(/([\w"`)]+)\s+$/)?.[1].toLowerCase() ?? '';
        if (key.has(before) && !['as', 'add', 'column'].includes(before) && !(before === 'null' || before === 'default')) response.ignoreMatch();
      } },
      ...(mysql ? [] : [{ scope: 'type', match: /\binterval(?=\s+')/ }, { scope: 'keyword', match: /\barray(?=\[)/ }]),
    ];
    if (dollars) contains.unshift(
      // The body of a function is code. Any other text between dollars is text.
      hljs.END_SAME_AS_BEGIN({ begin: /(?<=\b(?:as|do)\s+)\$(\w*)\$/, end: /\$(\w*)\$/, beginScope: 'string', endScope: 'string', keywords: body, contains: [...contains] }),
      hljs.END_SAME_AS_BEGIN({ scope: 'string', begin: /\$(\w*)\$/, end: /\$(\w*)\$/ }),
    );
    return { name: id, case_insensitive: true, keywords, contains };
  };
  return { id, rules, more: [CALLS] };
};

export const WORDS = {
  postgresql: [...EVERYWHERE, ...POSTGRES],
  mysql: [...EVERYWHERE, ...MYSQL],
  sqlite: [...EVERYWHERE, ...SQLITE],
  /** Somebody who writes only "sql" may mean any of them. */
  sql: [...new Set([...EVERYWHERE, ...POSTGRES, ...MYSQL, ...SQLITE])],
};
