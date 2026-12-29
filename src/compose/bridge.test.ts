import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// The script that runs inside the frame, next to the Compose build.
const source = readFileSync(new URL('../../exporter/src/wasmJsMain/resources/bridge.js', import.meta.url), 'utf8');

const open = () => {
  const sent: Record<string, unknown>[] = [];
  const listeners: Record<string, (e: unknown) => void> = {};
  const window: Record<string, unknown> = {
    parent: { postMessage: (m: object) => sent.push(JSON.parse(JSON.stringify(m))) },
    addEventListener: (name: string, run: (e: unknown) => void, capture: boolean) => {
      if (name.startsWith('key')) assert.equal(capture, true, 'keys must be caught before Compose sees them');
      listeners[name] = run;
    },
  };
  runInNewContext(source, { window, location: { origin: 'http://x' } });
  const press = (key: string, more = {}) => {
    let kept = true;
    listeners.keydown({ type: 'keydown', key, preventDefault: () => (kept = false), stopImmediatePropagation: () => undefined, ...more });
    return kept;
  };
  return { sent, listeners, press, window: window as { skiReady: () => void } };
};

test('Escape and the clicker keys go to the deck, not the piece', () => {
  for (const key of ['Escape', 'PageUp', 'PageDown']) {
    const page = open();
    assert.equal(page.press(key), false);
    assert.deepEqual(page.sent, [{ ski: 1, type: 'key', key }]);
  }
});

test('arrows and typing stay in the piece', () => {
  const page = open();
  for (const key of ['ArrowRight', 'ArrowLeft', ' ', 'Enter', 'Backspace', 'a', 'Tab']) assert.equal(page.press(key), true);
  assert.deepEqual(page.sent, []);
});

test('holding a clicker key moves one step', () => {
  const page = open();
  page.press('PageDown');
  page.press('PageDown', { repeat: true });
  assert.equal(page.sent.length, 1);
});

test('says when it is ready', () => {
  const page = open();
  page.window.skiReady();
  assert.deepEqual(page.sent, [{ ski: 1, type: 'ready' }]);
});

test('an error, a rejected promise or a missing file is one failure', () => {
  const page = open();
  page.listeners.error({ message: 'boom' });
  page.listeners.unhandledrejection({ reason: new Error('again') });
  assert.deepEqual(page.sent, [{ ski: 1, type: 'failed', reason: 'boom' }]);
  const missing = open();
  missing.listeners.error({ target: { src: 'artifacts.js' } });
  assert.deepEqual(missing.sent, [{ ski: 1, type: 'failed', reason: 'could not load artifacts.js' }]);
});
