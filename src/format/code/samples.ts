import type { Colour } from "./colours";

/**
 * Real and tricky code, one piece or more for each language, and what has to
 * come out of it. `plain` must have no colour. A word that is there more than
 * once is written with what is around it: "«end» if" is the "end" before " if".
 */
export interface Sample { language: string; code: string; has: Partial<Record<Colour | 'plain', string[]>> }

const raw = String.raw;

export const SAMPLES: Sample[] = [
  { language: 'kotlin', code: raw`package demo.snow

import androidx.compose.runtime.Composable

/* outer /* inner */ still a note */
@Composable
fun Greeting(name: String, count: Int = 1_000, onClick: () -> Unit) {
    // "not text"
    val text = "Hello, $name! You have ${"$"}{if (count > 1) "many" else "one"} // not a note"
    Text(text = text, modifier = Modifier.padding(8.dp))
    val raw = """ "quoted" \ and ${"$"}{list.map { it.name }} """
    when (count) { in 1..9 -> println('x'); else -> Unit }
}

@Serializable data class Trip(val id: Long, private var title: String? = null) : Base(), Parcelable
suspend inline fun <reified T : Any> load(): Result<T> = withContext(Dispatchers.IO) { TODO() }`,
    has: {
      word: ['package', 'import', 'fun', 'val', '«when» (count)', 'else', 'data class', 'private var', 'null', 'suspend inline', '«if» (count'],
      text: ['"Hello, ', '! You have ', '"many"', '"one"', ' // not a note"', `""" "quoted" ${'\\'} and `, "'x'"],
      note: ['/* outer /* inner */', '// "not text"'],
      type: ['String', 'Trip', '«Int» = 1'],
      name: ['Greeting', '«load»()'],
      number: ['1_000'],
      mark: ['@Composable', '@Serializable'],
      plain: ['onClick', '«count» > 1', 'modifier'],
    } },
  { language: 'java', code: raw`package demo;
import java.util.List;

@RestController
public final class Trips extends Base implements Runnable {
    /** Says "hi" to /* everyone. */
    @Override public String find(@PathVariable("id") long id) throws IOException {
        var text = """
            { "id": "%d" } // not a note
            """.formatted(id);
        char quote = '"'; char other = '\'';
        List<String> all = new ArrayList<>(0x1F);
        if (id == 42L) return null; // 'done
        return switch (id) { case 1 -> "one \" // more"; default -> text; };
    }
    record Point(int x, double y) {}
}`,
    has: {
      word: ['package', 'import', 'public final class', 'extends', 'implements', 'throws', 'new', '«if» (id', 'return null', 'switch', 'default'],
      text: ['{ "id": "%d" } // not a note', `'"'`, `'\\''`, `"one \\" // more"`],
      note: ['/** Says "hi" to /* everyone. */', "// 'done"],
      type: ['Trips', 'Point'],
      name: ['«find»(@'],
      number: ['42L', '0x1F'],
      mark: ['@RestController', '@Override', '@PathVariable'],
      plain: ['«all» = new', '«quote» = '],
    } },
  { language: 'sql', code: raw`-- "people" and 'trips'
CREATE TABLE IF NOT EXISTS trips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title VARCHAR(80) NOT NULL DEFAULT 'it''s "new"',
  made TIMESTAMP REFERENCES days (id) ON DELETE CASCADE
);
INSERT INTO trips (title) VALUES ('a -- b');
UPDATE trips SET title = 'x' WHERE id = 3;
/* the
   report */
SELECT p.name, COUNT(*) AS total, "group", ${'`'}order${'`'}
FROM people p
LEFT JOIN trips t ON t.person = p.id
INNER JOIN days d USING (day)
WHERE p.age >= 18.5 AND p.name LIKE 'A%' OR p.city IS NULL
GROUP BY p.name HAVING COUNT(*) > 2
ORDER BY total DESC LIMIT 10 OFFSET 5;
select name from people where id in (1, 2) union all select 'x';
WITH recent AS (SELECT * FROM trips) DELETE FROM trips WHERE id NOT IN (SELECT id FROM recent);
ALTER TABLE trips ADD COLUMN note TEXT; DROP INDEX old; BEGIN; COMMIT;`,
    has: {
      word: ['CREATE TABLE IF NOT EXISTS', 'PRIMARY KEY', 'AUTOINCREMENT', 'NOT NULL DEFAULT', 'REFERENCES', 'ON DELETE CASCADE', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'SELECT', '«FROM» people', 'LEFT JOIN', '«ON» t.person', 'INNER JOIN', 'USING', '«WHERE» p.age', 'AND', 'LIKE', 'OR', 'IS NULL', 'GROUP BY', 'HAVING', 'ORDER BY', 'DESC', 'LIMIT', 'OFFSET', '«select» name', 'from', 'where', 'union all', 'WITH', 'DELETE FROM', 'ALTER TABLE', 'ADD COLUMN', 'DROP INDEX', 'BEGIN', 'COMMIT', '«AS» total'],
      text: [`'it''s "new"'`, `'a -- b'`, `'A%'`],
      note: [`-- "people" and 'trips'`, '/* the', '   report */'],
      type: ['INTEGER', 'VARCHAR', 'TIMESTAMP', 'TEXT'],
      name: ['«COUNT»(*) AS'],
      number: ['18.5', '80'],
      plain: ['«trips» (title)', '"group"', '`order`', 'recent AS'.split(' ')[0], '«total», "'],
    } },
  { language: 'postgresql', code: raw`CREATE OR REPLACE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS $body$
BEGIN
  -- 'inside
  IF NEW.title = 'it''s' THEN RAISE NOTICE 'saved %', NEW.id; END IF;
  RETURN NEW;
END;
$body$;
SELECT data->>'name', id::text, $$it's plain$$ FROM logs WHERE tags @> ARRAY['a'] AND note ILIKE '%x%' AND at > now() - INTERVAL '1 day'
ON CONFLICT (id) DO UPDATE SET n = excluded.n RETURNING id;
CREATE TABLE t (id SERIAL, data JSONB, at TIMESTAMPTZ, u UUID, p TEXT); CREATE POLICY own ON t FOR SELECT USING (true);`,
    has: {
      word: ['CREATE OR REPLACE FUNCTION', 'RETURNS', 'LANGUAGE', '«BEGIN»\n', '«IF» NEW', 'THEN', 'ILIKE', 'ON CONFLICT', 'DO UPDATE SET', 'RETURNING', 'CREATE POLICY', 'END IF', '«RETURN» NEW'],
      text: [`'it''s'`, `'saved %'`, `'name'`, `'%x%'`, `'1 day'`, `it's plain`],
      note: [`-- 'inside`],
      type: ['SERIAL', 'JSONB', 'TIMESTAMPTZ', 'UUID', 'TEXT', '::«text»'],
    } },
  { language: 'mysql', code: raw`# a note
SELECT ${'`'}select${'`'}, "it""s", IFNULL(a, 'x\'y') FROM ${'`'}my table${'`'};
CREATE TABLE a (id INT UNSIGNED AUTO_INCREMENT, d DATETIME, e ENUM('a','b')) ENGINE=InnoDB;
REPLACE INTO a VALUES (1) ON DUPLICATE KEY UPDATE id = 2; SHOW TABLES; EXPLAIN SELECT 1;`,
    has: {
      word: ['«SELECT» ' + '`', 'FROM', 'AUTO_INCREMENT', 'ON DUPLICATE KEY UPDATE', 'REPLACE INTO', 'SHOW', 'EXPLAIN'],
      text: ['"it""s"', `'x\\'y'`],
      note: ['# a note'],
      type: ['INT', 'DATETIME', 'ENUM'],
      plain: ['`select`', '`my table`'],
    } },
  { language: 'sqlite', code: raw`PRAGMA foreign_keys = ON;
CREATE VIRTUAL TABLE notes USING fts5(body);
INSERT OR IGNORE INTO t (a) VALUES (x'0f') ON CONFLICT DO NOTHING;
CREATE TABLE t (id INTEGER, b BLOB, r REAL) WITHOUT ROWID; SELECT a FROM t WHERE a GLOB 'x*';`,
    has: { word: ['PRAGMA', 'VIRTUAL TABLE', 'INSERT OR IGNORE INTO', 'DO NOTHING', 'WITHOUT ROWID', 'GLOB'], text: [`'x*'`], type: ['INTEGER', 'BLOB', 'REAL'] } },
  { language: 'js', code: raw`#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
export default class Snow extends Base {
  #cold = true;
  static async load(url, { retry = 3 } = {}) {
    const text = ${'`'}a ${'$'}{retry > 1 ? ${'`'}b ${'$'}{url}${'`'} : "c"} // still text${'`'};
    const found = text.match(/["'\/]+/gi); // /not/ a pattern
    return found?.length / 2 / 0xff ?? undefined;
  }
}
const add = (a, b) => a + b; /* "x" */ let of = 'it\'s';
for (const one of many) await add(one, 1_000n);`,
    has: {
      word: ['import', '«from» \'node', 'export default class', 'extends', 'static async', '«const» text', 'return', '«const» add', '«of» many', 'await', 'undefined'],
      text: ["'node:fs/promises'", '`a ', '`b ', '"c"', ' // still text`', `/["'\\/]+/gi`, `'it\\'s'`],
      note: ['// /not/ a pattern', '/* "x" */'],
      type: ['Snow'],
      name: ['«load»(url', '«add» = '],
      number: ['0xff', '1_000n', '3'],
      plain: ['«url», {', '«length» / 2'],
    } },
  { language: 'typescript', code: raw`@Component({ selector: 'app' })
export abstract class Store<T extends { id: string }> implements Reader<T> {
  private readonly items = new Map<string, T>();
  constructor(@Inject(KEY) public name: string, private age?: number) { super(); }
  get<K extends keyof T>(id: string): T[K] | undefined { return this.items.get(id) as unknown as T[K]; }
}
type Name = ${'`'}on${'$'}{string}${'`'}; interface Trip { from: Date; type: 'ski' | "snow" }
enum Kind { A = 1 } declare function f(x: unknown): asserts x is string;
const ok = { a: 1 } satisfies Record<string, number>; // done`,
    has: {
      word: ['export abstract class', 'implements', 'private readonly', 'new', 'return', 'keyof', 'interface', 'enum', 'declare function', 'satisfies'],
      text: ["'app'", "'ski'", '"snow"'],
      note: ['// done'],
      type: ['Store', '«string»): T', 'Trip', 'Kind', '«number») {'],
      name: ['«constructor»(', '«get»<K', '«f»(x'],
      mark: ['@Component', '@Inject'],
      plain: ['«from»: Date', '«type»: \'ski', 'items = '.slice(0, 5)],
    } },
  { language: 'tsx', code: raw`export const Card: React.FC<Props> = ({ title, children }) => {
  const [open, setOpen] = useState<boolean>(false);
  if (a < b && c > d) return null;
  return (
    <section className="card" onClick={() => setOpen(!open)} {...rest}>
      {/* a note */}
      <h2 aria-label={${'`'}The ${'$'}{title}${'`'}}>It's {title} for you</h2>
      {open ? <Details item={{ a: 1 }} /> : <></>}
    </section>
  );
};`,
    has: {
      word: ['export const', '«const» [', 'return null', '«if» (a'],
      text: ['"card"', '`The '],
      note: ['/* a note */'],
      name: ['useState', '«setOpen»(!'],
      type: ['<«section»', '<«h2»', '<«Details»', '</«section»'],
      plain: ["It's ", ' for you'],
    } },
  { language: 'jsx', code: raw`function App() {
  return <ul id='a'>{list.map((x) => <li key={x.id}>don't return // here</li>)}</ul>;
}
const n = 1; // after`,
    has: { word: ['function', '«return» <ul', 'const'], text: ["'a'"], note: ['// after'], name: ['App', 'map'], type: ['<«ul»', '<«li»'], plain: ["don't return // here"] } },
  { language: 'python', code: raw`#!/usr/bin/env python3
from dataclasses import dataclass

@dataclass(frozen=True)
class Trip(Base):
    """Says 'hi' # not a note"""
    name: str = f"it's {user['name']!r} and {n:>10}"  # a "note"
    path = r'C:\new' + b'\x00'.hex()

    async def load(self, *, n: int = 0x1F) -> list[str]:
        if n is not None and n in (1, 2.5e3): return [x for x in range(n)]
        raise ValueError('no') from None
print(len("a"), True, lambda x: x)
match = 3`,
    has: {
      word: ['from', 'import', '«class» Trip', 'async def', '«if» n', 'is not None', 'return', 'raise', 'lambda', '«True», lambda'],
      text: [`"""Says 'hi' # not a note"""`, `f"it's `, ` and `, `r'C:\\new'`, `b'\\x00'`, "'no'"],
      note: ['# a "note"'],
      type: ['Trip'],
      name: ['«load»(self', 'print', 'len', 'range'],
      number: ['0x1F', '2.5e3'],
      mark: ['@dataclass'],
      plain: ['«match» = 3', '«path» ='],
    } },
  { language: 'swift', code: raw`import SwiftUI
/* a /* b */ c */
@MainActor
struct ContentView: View {
    @State private var count = 1_000
    let raw = #"a "b" \(c)"#
    var body: some View {
        Text("You have \(count > 1 ? "many" : "one") // left")
    }
    func load(_ id: Int) async throws -> [String]? { guard let x = try? await go() else { return nil }; return x }
}`,
    has: {
      word: ['import', 'struct', 'private var', '«let» raw', 'some', 'func', 'async throws', 'guard let', 'try', 'await', 'else', 'return nil'],
      text: ['#"a "b" \\(c)"#', '"You have ', '"many"', ' // left"'],
      note: ['/* a /* b */ c */'],
      type: ['ContentView', 'String', 'Int'],
      name: ['«load»('],
      number: ['1_000'],
      mark: ['@MainActor', '@State'],
      plain: ['«count» = '],
    } },
  { language: 'dart', code: raw`import 'package:flutter/material.dart';
@immutable
class Home extends StatelessWidget {
  const Home({super.key, required this.title});
  final String title;
  /// Says "hi"
  @override
  Widget build(BuildContext context) => Text('It\'s $title and ${'$'}{title.length > 3 ? "long" : "short"} // no', style: r'a\');
  Future<int?> load() async { await go(); return 0xFF; } // end
}`,
    has: {
      word: ['import', 'class', 'extends', 'required', 'final', 'async', 'await', 'return'],
      text: ["'package:flutter/material.dart'", "'It\\'s ", ' and ', '"long"', " // no'", "r'a\\'"],
      note: ['/// Says "hi"', '// end'],
      type: ['String', '«Home» extends'],
      number: ['0xFF'],
      mark: ['@immutable', '@override'],
      plain: ['«context») =>'],
    } },
  { language: 'go', code: raw`package main

import "fmt"

type Trip[T any] struct {
	Name string ${'`'}json:"name" // tag${'`'}
}

func (t *Trip[T]) Load(ctx context.Context, n int) (err error) {
	defer func() { recover() }()
	ch := make(chan int, 0b11)
	go fmt.Println("it's \"ok\" // no", '\'', t.Name)
	for i := range 10 { select { case ch <- i: default: } }
	if err != nil { return err } /* done */
	return nil // ok
}`,
    has: {
      word: ['package', 'import', 'type', 'struct', '«func» (t', 'defer', '«go» fmt', 'range', 'select', 'chan', '«return» err', 'nil {'.slice(0, 3)],
      text: ['"fmt"', '`json:"name" // tag`', `"it's \\"ok\\" // no"`, `'\\''`],
      note: ['/* done */', '// ok'],
      type: ['«string» `', '«int») (', 'error'],
      name: ['«Load»(', 'make'],
      number: ['0b11', '10'],
    } },
  { language: 'rust', code: raw`use std::collections::HashMap;
/* a /* b */ c */
#[derive(Debug, Clone)]
pub struct Trip<'a> { name: &'a str, n: u32 }
impl<'a> Trip<'a> {
    pub async fn load(&mut self, c: char) -> Result<Option<String>, Error> {
        let s = r#"a "b" // c"#; let q = '"'; let e = '\'';
        println!("it's {} // no", 1_000u64);
        match self.n { 0..=9 => None, _ => Some(s.to_string()) } // ok
    }
}`,
    has: {
      word: ['use', 'pub struct', 'impl', 'pub async fn', '«mut» self', '«let» s', 'match'],
      text: ['r#"a "b" // c"#', `'"'`, `'\\''`, '"it\'s {} // no"'],
      note: ['/* a /* b */ c */', '// ok'],
      type: ['«Trip»<\'a> {', 'u32', '«str»,', 'Option'],
      name: ['«load»(', 'println!'],
      number: ['1_000u64'],
      mark: ['#[derive(Debug, Clone)]'],
      plain: ['«name»: &', '«s».to_string'],
    } },
  { language: 'c', code: raw`#include <stdio.h>
#define MAX(a, b) ((a) > (b) ? (a) : (b))
typedef struct { unsigned int id; char *name; } trip_t;
static int load(const char *path, size_t n) {
    char q = '"', e = '\''; /* "x" */
    printf("it's %d \" // no\n", 0x1Ful);
    for (int i = 0; i < 10; i++) if (!path) return -1; // ok
    return 0;
}`,
    has: {
      word: ['typedef struct', 'static', 'for', '«if» (!', '«return» -1'],
      text: [`'"'`, `'\\''`, `"it's %d \\" // no\\n"`],
      note: ['/* "x" */', '// ok'],
      type: ['«int» load', '«char» q', '«int» i'],
      name: ['«load»(', 'printf'],
      number: ['0x1Ful', '10'],
      mark: ['#include', '#define'],
    } },
  { language: 'c++', code: raw`#include <vector>
namespace snow {
template <typename T> class Store final : public Base {
 public:
  explicit Store(std::string name) noexcept : name_(std::move(name)) {}
  [[nodiscard]] auto find(int id) const -> const T* { return nullptr; }
  virtual ~Store() = default;
};
const auto raw = R"(a "b" // c)"; // ok
std::cout << "it's \" // no" << 1'000 << std::endl;
co_await load<int>(true);
}`,
    has: {
      word: ['namespace', 'template', 'typename', 'class', 'public', 'explicit', 'noexcept', '«const» ->', 'nullptr', 'virtual', 'co_await'],
      text: ['R"(a "b" // c)"', `"it's \\" // no"`],
      note: ['// ok'],
      type: ['«Store» final', '«int» id'],
      name: ['«find»('],
      number: ["1'000"],
      mark: ['#include'],
    } },
  { language: 'c#', code: raw`using System.Linq;
namespace Snow;
[Serializable]
public sealed record Trip(int Id, string? Name = null);
public class Store : IStore {
    public required string Name { get; init; }
    /// <summary>Says "hi"</summary>
    public async Task<string> Load(int id) {
        var a = $"it's {Name ?? "none"} // no"; var b = @"C:\new ""x"""; char q = '\'';
        var all = from t in trips where t.Id > 1_000 select t.Name; // ok
        await Go(); return nameof(id);
    }
}`,
    has: {
      word: ['using', 'namespace', 'public sealed record', 'public class', 'required', 'public async', 'await', '«return» nameof', 'null', '«where» t', 'select'],
      text: [`$"it's `, ` // no"`, `@"C:\\new ""x"""`, `'\\''`],
      note: ['// ok'],
      type: ['«int» id', '«string»?', '«Store» :'],
      name: ['«Load»('],
      number: ['1_000'],
      mark: ['Serializable'],
    } },
  { language: 'php', code: raw`<?php
declare(strict_types=1);
namespace App\Models;
use Illuminate\Support\Str;
#[Route('/trips')]
final class Trip extends Model {
    public function __construct(private readonly string $name, ?int $n = null) {}
    public static function load(int $id): ?self {
        $a = "it's {$this->name} // no # no"; $b = 'a \' $b'; # a note
        foreach ($rows as $key => $row) { echo strlen($row) . 0x1F; } // ok
        return match (true) { $id > 1 => new self($a), default => null };
    }
}`,
    has: {
      word: ['namespace', 'final class', 'extends', 'public function', 'private readonly', 'foreach', 'echo', 'return match', 'new', '«null»)'],
      text: [`"it's `, ' // no # no"', `'a \\' $b'`],
      note: ['# a note', '// ok'],
      type: ['Trip', '«int» $id'],
      name: ['«load»(', 'strlen'],
      number: ['0x1F'],
      mark: ['Route'],
    } },
  { language: 'ruby', code: raw`# frozen
require 'json'
class Trip < ApplicationRecord
  attr_accessor :name
  def self.load(id, retry: 3)
    puts "it's #{name.map { |x| "a #{x}" }} # no" unless id.nil? # a note
    text = <<~SQL
      SELECT 'x' # no
    SQL
    return %w[a b] if name =~ /a#b/i
    yield @name, :sym, 1_000
  end
end`,
    has: {
      word: ['class', 'def', 'unless', 'return', '«if» name', 'yield'],
      text: ["'json'", `"it's `, ' # no"', "SELECT 'x' # no", '/a#b/i', '%w[a b]'],
      note: ['# frozen', '# a note'],
      type: ['Trip'],
      name: ['load'],
      number: ['1_000'],
    } },
  { language: 'bash', code: raw`#!/usr/bin/env bash
set -euo pipefail
NAME="it's ${'$'}{USER:-none} $(date +%F) # no"  # a note
if [[ -z "$NAME" && $# -gt 1 ]]; then echo 'a # "b"'; exit 1; fi
for f in *.kt; do grep -c "x" "$f" | sort; done
load() { local a=1; cat <<EOF
hello # no
EOF
}
case $1 in start) load ;; *) return ;; esac`,
    has: {
      word: ['«if» [[', 'then', 'fi', '«for» f', '«in» *', 'do ', 'done', 'case', 'esac'].map((x) => x.trim()),
      text: [`"it's `, `'a # "b"'`, '"x"', 'hello # no'],
      note: ['# a note'],
      name: ['«load»()'],
    } },
  { language: 'html', code: raw`<!DOCTYPE html>
<!-- <b>not a tag</b> "x" -->
<html lang="en">
<style>.a > b { color: #ff0000; }</style>
<body class='x > y' hidden>
  <h1>It's "fine" &amp; for you</h1>
  <input value=5 onclick="go('a')">
  <script>const a = "</b>"; // note</script>
</body>
</html>`,
    has: {
      note: ['<!-- <b>not a tag</b> "x" -->', '// note'],
      type: ['<«html»', '<«h1»', '<«input»', '</«body»'],
      name: ['lang', 'class', 'onclick', 'hidden'],
      text: ['"en"', "'x > y'", `"go('a')"`, '"</b>"'],
      word: ['const'],
      plain: [`It's "fine" `, ' for you'],
    } },
  { language: 'xml', code: raw`<?xml version="1.0" encoding="utf-8"?>
<!-- a "note" -->
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android" android:text='it"s'>
  <androidx.Card.View app:size="8dp"/>
  <![CDATA[ <b> "x" ]]>
  words = "here" for if
</LinearLayout>`,
    has: { note: ['<!-- a "note" -->'], type: ['<«LinearLayout»', 'androidx.Card.View'], name: ['xmlns:android', 'android:text', 'app:size'], text: ['"http://schemas.android.com/apk/res/android"', `'it"s'`, '"8dp"'], plain: ['words = "here" for if'] } },
  { language: 'lua', code: raw`--[[ a "long"
note ]]
local M = {}
function M.load(id, ...)
  local text = [[it's "raw" -- no]] .. 'a \'b\'' -- a note
  for i = 1, #M do if i ~= 0x1F and not id then return nil end end
  return M:save("x -- y", 2.5)
end`,
    has: { word: ['local', 'function', 'for', 'if', 'and not', 'then', 'return nil', 'end'], text: [`[[it's "raw" -- no]]`, `'a \\'b\\''`, '"x -- y"'], note: ['--[[ a "long"', 'note ]]', '-- a note'], name: ['«save»('], number: ['0x1F', '2.5'] } },
  { language: 'scala', code: raw`package demo
/* a /* b */ c */
@tailrec final case class Trip[T](id: Int, name: String = "it's") extends Base with Node {
  def load(n: Long): Option[String] = n match { case 1L => Some(s"a \${name.map(_ + "b")} // no"); case _ => None } // ok
  lazy val raw = """a "b" // c"""
}`,
    has: { word: ['package', 'final case class', 'extends', 'with', 'def', '«match» {', 'lazy val'], text: [`"it's"`, 's"a ', ' // no"', '"""a "b" // c"""'], note: ['// ok'], type: ['Trip', 'Option', 'Long'], name: ['«load»('], mark: ['@tailrec'] } },
  { language: 'scss', code: raw`// it's a note
$tip: #9565df;
@mixin card($pad: 1.5rem) { padding: $pad; }
.card { @include card(2rem); &:hover { color: darken($tip, 10%); } a { content: "// no"; } }`,
    has: { note: ["// it's a note"], word: ['@mixin', '@include'], text: ['"// no"'], number: ['#9565df', '1.5rem', '10%'], type: ['«.card» {'], name: ['«padding»:', '«content»:'] } },
  { language: 'css', code: raw`/* it's "a" */
@import url("a.css");
:root { --tip: #9565df; }
@media (min-width: 40rem) and (hover: hover) {
  .card > a:hover::before, #main[data-x="y"] { color: var(--tip); content: "/* no */"; margin: 0 -1.5em !important; }
}`,
    has: { note: [`/* it's "a" */`], text: ['"a.css"', '"/* no */"', '"y"'], number: ['#9565df', '40rem', '1.5em'], word: ['@media'], name: ['«color»:', '«content»:'], type: ['.card', '#main'] } },
  { language: 'json', code: raw`{ "name": "it's \"ok\" // no", "n": -1.5e3, "on": true, "none": null, "list": [1, "a"] }`,
    has: { name: ['"name"', '"n"', '"list"'], text: [`"it's \\"ok\\" // no"`, '«"a"»]'], number: ['1.5e3'], word: ['true', 'null'] } },
  { language: 'yaml', code: raw`# a note
name: Test it's # not text
on:
  push: { branches: [main, "a # b"] }
version: 1.5
url: http://a.b/#c
run: |
  npm test # inside
"quoted key": 'it''s'
base: &base
<<: *base
ok: true`,
    has: { note: ['# a note', '# not text'], name: ['«name»:', '«on»:', '«push»:', '«version»:', '«run»:', '"quoted key"'], text: ['"a # b"', "'it''s'"], number: ['1.5'], word: ['true'] } },
  { language: 'toml', code: raw`# a note
[package.metadata]
name = "it's # no" # yes
raw = 'C:\new'
made = 1979-05-27T07:32:00Z
"a b".c = [1_000, 0xFF, true]
text = """
two "lines" # no
"""
[[bin]]`,
    has: { note: ['# a note', '# yes'], type: ['[package.metadata]', '[[bin]]'], name: ['«name» =', '«raw» =', '«text» ='], text: [`"it's # no"`, `'C:\\new'`, 'two "lines" # no'], word: ['true'], number: ['1_000', '0xFF'] } },
  { language: 'gradle.kts', code: raw`plugins { id("com.android.application") version "8.0" }
val kotlinVersion by extra("2.0")
android { compileSdk = 35 } // note
dependencies { implementation(libs.compose) }`,
    has: { word: ['val', 'by'], text: ['"com.android.application"', '"8.0"'], note: ['// note'], name: ['«id»(', 'implementation'], number: ['35'] } },
  { language: 'gradle', code: raw`plugins { id 'com.android.library' version "${'$'}{v} // no" } // note
def names = ['a': 1, b: 2]
@CompileStatic
class Snow extends DefaultTask { @Input String name = """it's ${'$'}{x}""" }
dependencies { testImplementation 'junit:junit:4.13' }`,
    has: { word: ['def', 'class', 'extends'], text: ["'com.android.library'", ' // no"', "'junit:junit:4.13'"], note: ['// note'], number: ['1, '.slice(0, 1)], mark: ['@CompileStatic', '@Input'] } },
  { language: 'graphql', code: raw`# a note
"""It's "described" """
type Trip implements Node @key(fields: "id") {
  id: ID!
  days(first: Int = 10): [Day!]! @deprecated(reason: "no # note")
}
query Load($id: ID!) { trip(id: $id) { ...Parts on Trip { name } } }
enum Kind { SKI }`,
    has: { note: ['# a note'], word: ['type', 'implements', 'query', 'enum'], text: ['"id"', '"no # note"', `It's "described"`], type: ['«Trip» implements', '«Int» =', '«ID»!\n'], number: ['10'], mark: ['@key', '@deprecated'] } },
  { language: 'dockerfile', code: raw`# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
ENV NAME="it's # no"
RUN npm ci && \
    npm run build
COPY --from=build /app /app
EXPOSE 8080
CMD ["node", "from.js"]`,
    has: { note: ['# syntax=docker/dockerfile:1'], word: ['FROM', 'AS', 'ENV', 'RUN', 'COPY', 'EXPOSE', 'CMD'], text: [`"it's # no"`, '"node"'], plain: ['--«from»='] } },
  { language: 'markdown', code: raw`# It's a title

Some **bold** and *slanted* words, ${'`'}code # here${'`'} and [a link](https://example.com).

- a list for you
> said`,
    has: { word: ["# It's a title"], text: ['`code # here`'], plain: ['Some ', 'a list for you'] } },
  { language: 'diff', code: raw`diff --git a/x.kt b/x.kt
--- a/x.kt
+++ b/x.kt
@@ -1,3 +1,3 @@ fun load()
 val same = "a"
-val old = 1 // gone
+val new = 2 // here`,
    has: { removed: ['-val old = 1 // gone'], added: ['+val new = 2 // here'], plain: [' val same = "a"'], note: ['@@ -1,3 +1,3 @@'] } },
];

/** Code somebody is still typing, or that isn't what its language says. */
export const BROKEN = [
  'val a = "open', 'val a = """open\n${x', "it's", '/* open', '`a ${b', '<div class="a', '<a><b></', 'SELECT * FROM', "select 'open\nfrom x", '$$ open', '{', '"', "'", '\\', '@', '#[', '#', '<!--',
  'const a = /[/', 'f"{x', '{{{{((([[[', '}}}))', '\r\nval a = 1\r\n', '\tx\t', '\u0000', '🏔️ = "🏔️" // 🏔️', '&lt;b&gt; &amp; <b>', '</script>', '<span class="hljs-x">', '\n\n\n', '', ' ', 'x'.repeat(5000), `"${'a\\"'.repeat(2000)}`, '('.repeat(3000),
];
