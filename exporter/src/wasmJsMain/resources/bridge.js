// Runs before the Compose build, inside the frame a slide puts it in. It tells
// the slide three things: the piece is ready, the piece has failed, or a key
// was pressed that belongs to the deck.
(() => {
  const tell = (message) => {
    if (window.parent !== window) window.parent.postMessage({ ski: 1, ...message }, location.origin);
  };
  let failed = false;
  const fail = (reason) => {
    if (failed) return;
    failed = true;
    tell({ type: 'failed', reason: String(reason).slice(0, 200) });
  };

  window.skiReady = () => tell({ type: 'ready' });
  // Capture, so a script or file that can't load counts too.
  window.addEventListener('error', (e) => fail(e.message || `could not load ${e.target?.src ?? 'a file'}`), true);
  window.addEventListener('unhandledrejection', (e) => fail(e.reason));

  // Most clickers send Page Up and Page Down, so those always move the deck.
  // Escape gives the keyboard back. Everything else belongs to the piece.
  const DECK_KEYS = ['Escape', 'PageUp', 'PageDown'];
  const onKey = (e) => {
    if (!DECK_KEYS.includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keydown' && !e.repeat) tell({ type: 'key', key: e.key });
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
})();
