import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TalkPresenter } from './talk/TalkPresenter';
import { TalkSlides } from './talk/TalkSlides';
import { schemeOf } from './talk/useScheme';
import { Article, deckSteps, defineTheme, marksOf, parseDeck, plain, PlayerFrame, SkiProvider, Stage, type Theme } from './index';

// The same deck in two looks: none, and one with a dot for a character.

const dot = defineTheme({
  name: 'dot',
  accents: ['red', 'green'],
  chart: { series: ['#111111', '#222222', '#333333', '#444444'], Texture: ({ id }) => <filter id={id} data-texture /> },
  parts: { Frame: () => <hr data-frame />, NumberLine: () => <hr data-line /> },
  character: {
    Component: ({ cues, small }) => <svg data-dot={cues.dot} data-small={small}><circle r="1" /></svg>,
    shows: (cues) => cues.dot !== null,
  },
  cues: { dot: { start: 'still', lasts: 'scene', read: (written) => ({ value: written === 'none' ? null : written }) } },
});

const TEXT = ':: scene One\nHello **there**\n\n```kotlin\nval x = 1\n```\n:: say\nSecret words\n:: beat\n:: dot jump\n```chart\ntype: number\nvalue: 42\n```\n:: scene Two\n:: dot none\nBye';

test('a picture in the notes is a picture in your window, and never its text', () => {
  const deck = parseDeck(':: scene A\nx\n:: say\nLook here\n![A cat](cat.png)\nand go on');
  const page = renderToStaticMarkup(<SkiProvider theme={plain}><TalkPresenter deck={deck} id="a" title="A" otherUrl="/" /></SkiProvider>);
  assert.match(page, /Look here\n<img [^>]*src="cat\.png" alt="A cat"[^>]*\/>and go on/);
  assert.doesNotMatch(page, /!\[/);
});

const draw = (theme: Theme, step = 0) => {
  const deck = parseDeck(TEXT, { cues: theme.cues });
  const steps = deckSteps(deck);
  const inside = (node: React.ReactNode) => renderToStaticMarkup(<SkiProvider theme={theme}>{node}</SkiProvider>);
  return {
    reader: inside(<PlayerFrame deck={deck} steps={steps} index={step} onGo={() => undefined} />),
    stage: inside(<Stage deck={deck} step={steps[step]} />),
    article: inside(<Article deck={deck} />),
  };
};

test('a plain theme with no character draws everything', () => {
  for (const [view, html] of Object.entries(draw(plain, 1))) {
    assert.match(html, /<strong>there<\/strong>/, view);
    assert.match(html, /42/, view);
    assert.doesNotMatch(html, /ski-character|Secret|--ski-accent/, view);
  }
});

test('Ski works without a provider at all', () => {
  assert.match(renderToStaticMarkup(<Article deck={parseDeck('Hello')} />), /Hello/);
});

test('a theme can add a character, and its word moves it', () => {
  assert.match(draw(dot, 0).stage, /data-dot="still" data-small="false"/);
  assert.match(draw(dot, 1).stage, /data-dot="jump"/);
  assert.match(draw(dot, 1).reader, /data-dot="jump" data-small="true"/);
  // Switched off for the whole scene: the stage gives the room back. The reader keeps the place.
  assert.doesNotMatch(draw(dot, 2).stage, /ski-canvas-character/);
  assert.match(draw(dot, 2).reader, /ski-character-side"><\/div>/);
});

test('scenes take turns with the accents, and parts are drawn', () => {
  assert.match(draw(dot, 0).stage, /--ski-accent:red/);
  assert.match(draw(dot, 2).stage, /--ski-accent:green/);
  assert.match(draw(dot, 0).reader, /data-frame/);
  assert.match(draw(dot, 1).stage, /data-line/);
});

test('scripts never reach a reader or the stage', () => {
  for (const theme of [plain, dot]) for (const html of Object.values(draw(theme, 1))) assert.doesNotMatch(html, /Secret/);
});

test('whatever a theme leaves out is plain', () => {
  const html = draw(defineTheme({ name: 'three lines', accents: ['teal'] }), 1);
  assert.match(html.stage, /--ski-accent:teal/);
  assert.match(html.stage, /ski-number-line"><\/div>/);
});

test('both windows of a talk work in every look, and only yours has the notes', () => {
  for (const theme of [plain, dot] as Theme[]) {
    const deck = parseDeck(`:: time 5\n${TEXT}`, { cues: theme.cues });
    const window_ = (Window: typeof TalkSlides) =>
      renderToStaticMarkup(<SkiProvider theme={theme}><Window deck={deck} id="a" title="A talk" otherUrl="/" /></SkiProvider>);
    const mine = window_(TalkPresenter);
    assert.match(mine, /Secret words/);
    assert.match(mine, /5:00/);
    assert.match(mine, /Start of deck/);
    assert.match(mine, /After: Two/);
    const theirs = window_(TalkSlides);
    assert.match(theirs, /<strong>there<\/strong>/);
    assert.doesNotMatch(theirs, /Secret|5:00|timer|Notes|Shortcuts|Contents/);
  }
});

test('your window starts dark and the slides light, in any theme with both looks', () => {
  for (const both of [{ name: 'a', dark: true }, { name: 'a', light: true }]) {
    assert.deepEqual(schemeOf(both, true), { can: true, dark: true });
    assert.deepEqual(schemeOf(both, false), { can: true, dark: false });
  }
  assert.deepEqual(schemeOf({ name: 'a' }, true), { can: false, dark: false });
  const tools = (theme: Theme) => {
    const html = renderToStaticMarkup(<SkiProvider theme={theme}><TalkPresenter deck={parseDeck('Hi')} id="a" title="A talk" otherUrl="/" /></SkiProvider>);
    return [html.match(/(?:Light|Dark) look/)?.[0], html.match(/Slides: (light|dark)/)?.[1]];
  };
  assert.deepEqual(tools(plain), ['Light look', 'light']);
  assert.deepEqual(tools({ name: 'night', light: true }), ['Light look', 'light']);
  assert.deepEqual(tools(dot), [undefined, undefined]);
});

test('a look that starts from another wears both, and leaves the other one alone', () => {
  const first: Theme = { name: 'First', id: 'first' };
  const mine: Theme = { ...first, name: 'Mine', id: 'mine', base: 'first' };
  assert.deepEqual(marksOf(first), { 'data-ski-theme': 'first' });
  assert.deepEqual(marksOf(mine), { 'data-ski-theme': 'first', 'data-ski-look': 'mine' });
  assert.deepEqual(marksOf(plain), {});
  const themes = [first, mine].map((theme) => ({ id: theme.id!, name: theme.name, theme }));
  const page = (id: string) => renderToStaticMarkup(<SkiProvider themes={themes}><Article deck={parseDeck(`:: theme ${id}\n:: scene A\nHi`, { themes })} /></SkiProvider>);
  assert.match(page('first'), /^<div class="ski-themed" data-ski-theme="first" style="display:contents">/);
  assert.match(page('mine'), /^<div class="ski-themed" data-ski-theme="first" data-ski-look="mine" style="display:contents">/);
});
