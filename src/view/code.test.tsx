import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import React from 'react';
import { marked } from 'marked';
import { renderToStaticMarkup } from 'react-dom/server';
import { alpenglow } from '../../themes/alpenglow/index';
import { SkiProvider } from '../context';
import { deckSteps } from '../deck/steps';
import { parseDeck } from '../format';
import { everyLanguage } from '../format/code/all';
import { COLOURS, setEngine } from '../format/code/colours';
import { plain } from '../theme';
import { Markdown } from './Markdown';
import { Stage } from './Stage';

const CODE = 'val a = "<b> & \'c\'" // done\n\nfun  hello() = `x`\n';
const draw = (node: React.ReactNode) => renderToStaticMarkup(node);
const words = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&#x?(\w+);/g, (_, n: string) => String.fromCharCode(_.startsWith('&#x') ? parseInt(n, 16) : Number(n)))
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

test('colours change neither the words nor the lines of a page', () => {
  for (const text of [`\`\`\`kotlin a.kt\n${CODE}\`\`\``, `- one\n\n  \`\`\`kt\n  ${CODE.trim().replaceAll('\n', '\n  ')}\n  \`\`\``, '```\n<plain>\n```', '    val a = 1', '```unheard-of\nval a\n```', '```sql\n```']) {
    setEngine(undefined);
    const before = draw(<Markdown content={text} />);
    setEngine(everyLanguage());
    const after = draw(<Markdown content={text} />);
    assert.equal(words(after), words(before), text);
    assert.equal(words(after), words(marked.parse(text) as string), text);
    // The same boxes too: only the spans are new.
    assert.equal(after.replace(/<\/?span[^>]*>/g, ''), before, text);
  }
  assert.match(draw(<Markdown content={'```kt\nval a\n```'} />), /<pre role="group" aria-label="Kotlin code"><code class="language-kt"><span class="ski-code-word">val<\/span>/);
});

test('a theme with a box shows the same colours, its lines and the name of the language', () => {
  setEngine(everyLanguage());
  const deck = parseDeck(`:: scene A\n\`\`\`kotlin a.kt {2}\n${CODE}\`\`\`\n\`\`\`\nplain\n\`\`\``);
  const html = draw(<SkiProvider theme={alpenglow}><Stage deck={deck} step={deckSteps(deck)[0]} /></SkiProvider>);
  assert.match(html, /role="group" aria-label="Kotlin code"/);
  assert.match(html, /role="group" aria-label="Code"/);
  assert.equal(html.match(/ski-code-here/g)?.length, 1);
  assert.match(html, /ski-code-word">fun</);
});

/* Every colour has to be easy to read, from the back of a room too. */
const css = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const varsOf = (text: string) => Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{3,6})\b/gi)].map(([, name, value]) => [name, value]));
type Rgb = number[];
const rgb = (hex: string): Rgb => (hex.length === 4 ? [...hex.slice(1)].map((c) => c + c) : hex.slice(1).match(/../g)!).map((c) => parseInt(c, 16));
const mix = (a: Rgb, b: Rgb, part = 0.5) => a.map((value, i) => value * part + b[i] * (1 - part));
const light = (color: Rgb) => color.map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: Rgb, b: Rgb) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test('every colour of code is readable, on a line that stands out too', () => {
  const [day, dusk] = css('../../themes/alpenglow/theme.css').split('.ski-dark[data-ski-theme="ski"]');
  for (const [name, vars] of Object.entries({ light: varsOf(day), dusk: varsOf(dusk) })) for (const colour of COLOURS) for (const behind of ['--ski-code', '--alp-tint']) {
    const found = contrast(rgb(vars[`--ski-code-${colour}`]), rgb(vars[behind]));
    assert.ok(found >= 4.5, `${colour} on ${behind} in ${name}: ${found.toFixed(2)}`);
  }
  // A theme with no colours for code, as the README says.
  const own = varsOf(css('../ski.css'));
  const [link, good, ink, muted, warning, code, accent] = ['link', 'good', 'ink', 'muted', 'warning', 'code', 'accent'].map((one) => rgb(own[`--ski-${one}`]));
  for (const colour of [link, good, muted, mix(link, good), mix(link, ink), warning]) for (const behind of [code, mix(accent, code, 0.14)]) assert.ok(contrast(colour, behind) >= 4.5, `${colour}: ${contrast(colour, behind)}`);
});
