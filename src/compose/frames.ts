// Lets another window of ours look at a running demo. It works from outside the
// demo's page, so an export made before this existed works too.
//
// Compose draws when the browser says it is time for a frame, and what it drew
// can only be copied in that same moment. So this stands between the two: the
// demo asks for a frame here, and after each one the picture goes to whoever is
// watching. Nobody watching costs nothing.

export interface Watcher {
  /** The window that is watching. */
  host: Window;
  draw: (canvas: HTMLCanvasElement) => void;
}

export interface Frames {
  /** Gives a way to stop. */
  watch: (watcher: Watcher) => () => void;
  /** Call when the page of the demo has loaded. */
  again: () => void;
  stop: () => void;
}

/** The first canvas in a page. Compose keeps its own in a shadow root. */
export const canvasIn = (root: ParentNode): HTMLCanvasElement | null => {
  for (const el of root.querySelectorAll('*')) {
    if (el.localName === 'canvas') return el as HTMLCanvasElement;
    const inside = el.shadowRoot && canvasIn(el.shadowRoot);
    if (inside) return inside;
  }
  return null;
};

const TRIES = 20;

export const framesOf = (window_: Window): Frames => {
  const page = window_ as Window & typeof globalThis;
  const watchers = new Set<Watcher>();
  const seen = new WeakSet<Watcher>();
  const waiting = new Map<number, FrameRequestCallback>();
  let theirs: Window['requestAnimationFrame'];
  let theirCancel: Window['cancelAnimationFrame'];
  let canvas: HTMLCanvasElement | null = null;
  let ticking = false;

  const show = () => {
    if (!watchers.size) return;
    if (!canvas?.isConnected) canvas = canvasIn(page.document);
    for (const watcher of watchers) {
      try {
        if (watcher.host.closed) watchers.delete(watcher);
        else if (canvas?.width && !watcher.host.document.hidden) {
          watcher.draw(canvas);
          seen.add(watcher);
        }
      } catch (error) {
        // The demo goes on, whatever happens to its picture.
        watchers.delete(watcher);
        console.warn('A picture of the demo stopped:', error);
      }
    }
  };
  const run = (id: number, now: number) => {
    const draw = waiting.get(id);
    if (!draw || !waiting.delete(id)) return;
    try {
      draw(now);
    } catch (error) {
      // Its own page has to hear of it, or the clip never takes over.
      page.reportError(error);
    }
    show();
  };
  /** A window that is covered gets no frames. Then the window that is watching sets the pace. */
  const tick = () => {
    const [watcher] = watchers;
    if (ticking || !watcher || watcher.host.closed || !page.document.hidden || !waiting.size) return;
    ticking = true;
    watcher.host.requestAnimationFrame(() => {
      ticking = false;
      if (page.document.hidden) for (const id of [...waiting.keys()]) run(id, page.performance.now());
      tick();
    });
  };
  const ask = (draw: FrameRequestCallback) => {
    const id = theirs.call(page, (now) => run(id, now));
    waiting.set(id, draw);
    tick();
    return id;
  };
  const cancel = (id: number) => {
    waiting.delete(id);
    theirCancel.call(page, id);
  };
  const again = () => {
    if (page.requestAnimationFrame === ask) return;
    theirs = page.requestAnimationFrame;
    theirCancel = page.cancelAnimationFrame;
    waiting.clear();
    canvas = null;
    page.requestAnimationFrame = ask;
    page.cancelAnimationFrame = cancel;
    page.document.addEventListener('visibilitychange', tick);
  };
  again();

  return {
    again,
    watch: (watcher) => {
      watchers.add(watcher);
      ticking = false;
      tick();
      // A demo that stands still draws nothing. This makes it draw once, as after a change of size.
      let tries = 0;
      const nudge = () => {
        if (!watchers.has(watcher) || seen.has(watcher) || tries++ > TRIES) return;
        if (canvasIn(page.document)) page.dispatchEvent(new page.Event('resize')); // One of ours is not an Event to its page, and older Kotlin stops there.
        setTimeout(nudge, 250);
      };
      nudge();
      return () => {
        watchers.delete(watcher);
      };
    },
    stop: () => watchers.clear(),
  };
};
