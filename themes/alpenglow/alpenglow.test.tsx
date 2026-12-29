import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Article, deckSteps, parseDeck, PlayerFrame, plain, SkiProvider, Stage } from '../../src/index';
import { alpenglow, cues, POSES, rigAt, SunguchArt, type Pose } from './index';
import { progress } from './Edge';
import { nextChange, SETTLED, still } from './sunguch/rig';

const file = (name: string) => new URL(`./${name}`, import.meta.url);
const css = readFileSync(file('theme.css'), 'utf8');

const draw = (text: string, step = 0, time?: number) => {
  const deck = parseDeck(text, { cues });
  const steps = deckSteps(deck);
  const at = steps.at(step)!;
  const inside = (node: React.ReactNode) => renderToStaticMarkup(<SkiProvider theme={alpenglow}>{node}</SkiProvider>);
  return { stage: inside(<Stage deck={deck} step={at} time={time} />), reader: inside(<PlayerFrame deck={deck} steps={steps} index={steps.indexOf(at)} onGo={() => undefined} />), article: inside(<Article deck={deck} />) };
};

test('the title gets the peak, code gets the frame, and every slide gets the edge', () => {
  const text = ':: scene Hello\nSome words\n:: scene Code\n```ts a.ts "A note" {1}\nconst a = 1;\n```';
  assert.match(draw(text).stage, /ski-canvas-title.*alpenglow-peak.*alp-count/s);
  const code = draw(text, -1).stage;
  assert.doesNotMatch(code, /alpenglow-peak/);
  assert.match(code, /ski-notch-label">a\.ts<.*ski-code-here.*ski-notch-note">A note</s);
  assert.match(code, />2<tspan>\/2</);
});

test('its views say which look they are, and a plain one adds nothing', () => {
  for (const html of Object.values(draw('Hi'))) assert.match(html, /^<div class="ski-themed" data-ski-theme="ski" style="display:contents">/);
  assert.match(renderToStaticMarkup(<SkiProvider theme={plain}><Article deck={parseDeck('Hi')} /></SkiProvider>), /^<div class="ski ski-article">/);
});

test('Sunguch can be left out of one scene, or of all of them', () => {
  const text = ':: scene A\nHi\n:: scene B\n:: pose none\nBye';
  assert.match(draw(text).stage, /class="sunguch"/);
  assert.doesNotMatch(draw(text, -1).stage, /sunguch/);
  for (const step of [0, 1]) for (const html of Object.values(draw(`:: character off\n${text}`, step))) assert.doesNotMatch(html, /class="sunguch"|ski-character/);
});

test('every pose has its word, and a wrong one is explained', () => {
  for (const pose of POSES) assert.deepEqual(cues.pose.read(pose), { value: pose });
  assert.deepEqual(cues.pose.read('Wave'), { value: 'hello' });
  assert.deepEqual(cues.pose.read('None'), { value: null });
  assert.match(cues.pose.read('dance').problem!, /"dance" is not a pose\. Choose rest, hello/);
});

const numbers = (rig: object): number[] => Object.entries(rig).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, value]) => value).flat(3) as number[];
const picture = (pose: Pose, seconds: number) => renderToStaticMarkup(<SunguchArt pose={pose} seconds={seconds} />);

test('any second can be drawn from the time alone, in any order', () => {
  for (const pose of POSES) {
    const forwards = [0, 0.2, 0.7, 1.4, 4.25, 60].map((at) => picture(pose, at));
    const backwards = [60, 4.25, 1.4, 0.7, 0.2, 0].map((at) => picture(pose, at)).reverse();
    assert.deepEqual(forwards, backwards, pose);
    assert.ok(forwards.every((svg) => !/NaN|undefined|Infinity/.test(svg)), pose);
  }
});

test('a move starts where the last one ended, never jumps, and stops', () => {
  for (const from of POSES) {
    for (const to of POSES) {
      const start = rigAt(from, SETTLED);
      let last = numbers(rigAt(to, 0, start));
      numbers(start).forEach((value, i) => assert.ok(Math.abs(value - last[i]) < 0.1, `${from} to ${to} begins with a jump`));
      for (let t = 1 / 60; t < 40.2; t += 1 / 60) {
        const now = numbers(rigAt(to, t, start));
        // The longest swing covers about 400 units in a fifth of a second.
        now.forEach((value, i) => assert.ok(Math.abs(value - last[i]) < 75, `${from} to ${to} jumps at ${t.toFixed(2)}`));
        last = now;
      }
      assert.deepEqual(last, numbers(rigAt(to, 999)), `${from} to ${to}`);
    }
  }
  assert.equal(nextChange(60), Infinity);
  assert.ok(nextChange(5) > 5);
});

test('with less motion each pose is one still picture', () => {
  for (const pose of POSES) assert.deepEqual(rigAt(pose, Infinity), still(pose));
  assert.equal(still('celebrate').hop, 58);
});

test('the skis go from the first gate to the last', () => {
  assert.equal(progress({ scene: 0, scenes: 5, beat: 0, beats: 3 }), 0);
  assert.equal(progress({ scene: 4, scenes: 5, beat: 1, beats: 2 }), 1);
  assert.equal(progress({ scene: 0, scenes: 1, beat: 0, beats: 1 }), 1);
  for (const scenes of [1, 2, 60]) assert.doesNotMatch(draw(Array.from({ length: scenes }, (_, i) => `:: scene S${i}\nHi`).join('\n'), -1).stage, /NaN|Infinity/);
});

test('every rule stays inside this look, so it can share a page', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;/g, '').replace(/@keyframes[^{]+\{[^}]*\}\s*\}/g, '').replace(/@(media|container)[^{]+\{/g, '');
  const selectors = [...rules.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((match) => match[1].trim());
  assert.ok(selectors.length > 40);
  for (const selector of selectors) assert.match(selector, /^(\.ski-dark ?)?\[data-ski-theme="ski"\]/, selector);
});

test('light and dusk set the same colours', () => {
  const [light, dusk] = css.split('.ski-dark[data-ski-theme="ski"]').slice(0, 2).map((part) => [...part.split('}')[0].matchAll(/(--[\w-]+): #/g)].map((match) => match[1]).sort());
  assert.ok(light.length > 40);
  assert.deepEqual(light, dusk);
});

test('every font is here with its licence', () => {
  const fonts = readFileSync(file('fonts/fonts.css'), 'utf8');
  for (const [, name] of fonts.matchAll(/url\(\.\/([^)]+)\)/g)) assert.ok(existsSync(file(`fonts/${name}`)), name);
  for (const name of ['anybody', 'onest', 'martian-mono']) assert.match(readFileSync(file(`fonts/${name}-OFL.txt`), 'utf8'), /SIL OPEN FONT LICENSE/i);
});
