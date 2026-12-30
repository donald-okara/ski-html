// Runs before the Compose build, inside the frame a slide puts it in. It tells
// the slide three things: the demo is ready, the demo has failed, or a key was
// pressed that belongs to the deck. It also makes the page behave like the
// phone of the video: its theme, its fonts and its size.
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
  // Capture, so a script or file that can't load counts too.
  window.addEventListener('error', (e) => fail(e.message || `could not load ${e.target?.src ?? 'a file'}`), true);
  window.addEventListener('unhandledrejection', (e) => fail(e.reason));

  const name = new URLSearchParams(location.search).get('demo') || '';
  // Compose makes the address of a picture from the address of the page, and "index.html" would end up in the middle.
  history.replaceState(null, '', new URL(`./${location.search}`, location.href));

  // Pictures, fonts and words arrive after the first frame. The demo stays hidden until they are all here.
  let loading = 0;
  let quietSince = performance.now();
  const realFetch = window.fetch.bind(window);
  window.fetch = async (what, how) => {
    const url = new URL(typeof what === 'string' || what instanceof URL ? what : what.url, location.href);
    // Letters the demo's own fonts don't have, such as emoji. A slide has to work without internet.
    if (url.hostname === 'fonts.gstatic.com') what = new URL(`fonts/${url.pathname.replace(/^\/s\//, '')}`, location.href);
    loading++;
    try {
      return await realFetch(what, how);
    } finally {
      loading--;
      quietSince = performance.now();
    }
  };
  // The demo calls this when it has drawn its first frames.
  window.skiReady = () => {
    const asked = performance.now();
    const look = () => {
      const now = performance.now();
      if ((loading === 0 && now - quietSince > 150) || now - asked > 4000) tell({ type: 'ready' });
      else setTimeout(look, 30);
    };
    look();
  };

  let dark = false;
  const realMatch = window.matchMedia.bind(window);
  window.matchMedia = (query) => {
    const real = realMatch(query);
    if (!/prefers-color-scheme/.test(query)) return real;
    return new Proxy(real, {
      get: (it, key) => {
        if (key === 'matches') return /dark/.test(query) === dark;
        const value = it[key];
        return typeof value === 'function' ? value.bind(it) : value;
      },
    });
  };

  // In a small frame the browser would round the width of every letter up, and words that fit in the video would be cut.
  // So the demo is always drawn at twice its size or more, and then made smaller as a picture.
  const fit = (width) => {
    const piece = document.getElementById('piece');
    const scale = Math.min(1, window.innerWidth / (width * 2));
    piece.style.width = `${window.innerWidth / scale}px`;
    piece.style.height = `${window.innerHeight / scale}px`;
    piece.style.transform = `scale(${scale})`;
  };

  window.skiStart = async (script) => {
    const demos = await (await realFetch('demos.json')).json();
    const demo = demos[name];
    if (!demo) return fail(`There is no Compose demo called "${name}" in this build.`);
    dark = demo.dark;
    window.skiName = name;
    window.skiWidth = demo.width;
    window.skiFullScreen = demo.fullScreen;
    fit(demo.width);
    window.addEventListener('resize', () => fit(demo.width));
    document.body.style.background = dark ? '#000' : '#fff';
    const tag = document.createElement('script');
    tag.src = script;
    document.body.append(tag);
  };

  // Most clickers send Page Up and Page Down, so those always move the deck.
  // Escape gives the keyboard back. Everything else belongs to the demo.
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
