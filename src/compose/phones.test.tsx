import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PHONES } from '../format/demoLine.mjs';
import { PhoneFrame } from './PhoneFrame';
import { outerSize, phoneFor, phoneOf, SCREEN } from './phones';

test('a full screen gets a phone unless the writer says no, and a component only when asked', () => {
  assert.equal(phoneFor({ fullScreen: true })?.id, 'pixel-8');
  assert.equal(phoneFor({ fullScreen: true }, 'iphone-17')?.id, 'iphone-17');
  assert.equal(phoneFor({ fullScreen: true }, 'no-frame'), undefined);
  assert.equal(phoneFor({}), undefined);
  assert.equal(phoneFor({}, 'galaxy-s26')?.id, 'galaxy-s26');
});

test('the camera of every phone fits in the room the export leaves at the top', () => {
  for (const { id } of PHONES) {
    const { camera } = phoneOf(id);
    assert.ok(camera.top + camera.height <= 52, id);
  }
});

test('a phone is bigger than its screen by its edge, and draws what is on it', () => {
  const piece = { ...SCREEN, fullScreen: true };
  const phone = phoneOf('iphone-17');
  assert.deepEqual(outerSize(piece, phone), { width: 412 + 24, height: 915 + 24 });
  assert.deepEqual(outerSize(piece), SCREEN);
  const drawn = renderToStaticMarkup(<PhoneFrame phone={phone} piece={{ ...piece, statusBar: 'light' }}><b>app</b></PhoneFrame>);
  assert.match(drawn, /<b>app<\/b>/);
  assert.match(drawn, /fill="#fff"/);
  assert.doesNotMatch(drawn, /NaN|undefined/);
});
