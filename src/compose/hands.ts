import { canvasIn } from './frames';
import type { Doing, Pointer } from './use';

// Turns what somebody does in another window into the events a demo's page
// would have got from a hand on it. A browser sends each thing twice: as a
// pointer, which newer Compose listens for, and as a mouse or a touch, which is
// all that Compose 1.10 knows.

type Page = Window & typeof globalThis;

/** What has the keyboard in a page, also inside a shadow root. */
const focused = (page: Page): Element => {
  let at = page.document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at && at !== page.document.body ? at : canvasIn(page.document) ?? page.document.body;
};

/** Where on the demo, in the size it is drawn at. bridge.js shows it smaller, and Compose doesn't know that. */
const drawnAt = (canvas: HTMLCanvasElement, x: number, y: number) => {
  const box = canvas.getBoundingClientRect();
  const [left, top] = [x * canvas.offsetWidth, y * canvas.offsetHeight];
  // For a mouse Compose reads the first two, and for a finger the last two.
  return { offsetX: left, offsetY: top, clientX: box.x + left, clientY: box.y + top };
};
const place = (event: Event, canvas: HTMLCanvasElement, x: number, y: number) => {
  for (const [name, value] of Object.entries(drawnAt(canvas, x, y))) Object.defineProperty(event, name, { value });
  return event;
};

/** Compose puts a real finger in the wrong place too when the demo is shown smaller. This corrects it. */
export const correctFingers = (page: Window) => {
  const fix = (event: Event) => {
    const { isTrusted, pointerType } = event as PointerEvent;
    const canvas = isTrusted && pointerType !== 'mouse' ? canvasIn(page.document) : null;
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const all = [event as PointerEvent, ...((event as PointerEvent).getCoalescedEvents?.() ?? [])];
    for (const one of all) {
      const { clientX, clientY } = one;
      place(one, canvas, (clientX - box.x) / box.width, (clientY - box.y) / box.height);
    }
  };
  for (const name of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) page.addEventListener(name, fix, true);
  const fixTouches = (event: Event) => {
    const canvas = event.isTrusted ? canvasIn(page.document) : null;
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const { targetTouches, changedTouches } = event as TouchEvent;
    // One finger can be in both lists.
    for (const touch of new Set([...targetTouches, ...changedTouches])) {
      const at = drawnAt(canvas, (touch.clientX - box.x) / box.width, (touch.clientY - box.y) / box.height);
      for (const name of ['clientX', 'clientY'] as const) Object.defineProperty(touch, name, { value: at[name] });
    }
  };
  for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) page.addEventListener(name, fixTouches, true);
};

const AS_MOUSE = { pointerdown: 'mousedown', pointermove: 'mousemove', pointerup: 'mouseup', pointercancel: 'mouseup', pointerleave: 'mouseleave' };
const AS_TOUCH = { pointerdown: 'touchstart', pointermove: 'touchmove', pointerup: 'touchend', pointercancel: 'touchcancel', pointerleave: undefined };
type PointerName = keyof typeof AS_MOUSE;
/** Off the demo, in parts of its size. */
const AWAY = -9;

export interface Hands {
  /** False when it did nothing. */
  use: (doing: Doing) => boolean;
  /** Lifts every finger, without pressing anything. */
  lift: () => void;
}

export const handsOn = (window_: Window): Hands => {
  const page = window_ as Page;
  /** Fingers that are down now, and where. */
  const down = new Map<number, { by: Pointer; x: number; y: number }>();

  const olderEvent = (canvas: HTMLCanvasElement, name: PointerName, id: number, by: Pointer, x: number, y: number, pressed: boolean) => {
    const more = { bubbles: true, cancelable: true, composed: true, view: page };
    // Not every browser on a computer can make a touch.
    if (by === 'mouse' || !page.Touch) {
      canvas.dispatchEvent(place(new page.MouseEvent(AS_MOUSE[name], { ...more, button: 0, buttons: pressed ? 1 : 0 }), canvas, x, y));
      return;
    }
    const kind = AS_TOUCH[name];
    if (!kind) return;
    const touchOf = (id: number, x: number, y: number) => {
      const { clientX, clientY } = drawnAt(canvas, x, y);
      return new page.Touch({ identifier: 1000 + id, target: canvas, clientX, clientY, force: 0.5 });
    };
    const own = touchOf(id, x, y);
    const targetTouches = [...[...down].filter(([other]) => other !== id).map(([other, at]) => touchOf(other, at.x, at.y)), ...(pressed ? [own] : [])];
    canvas.dispatchEvent(new page.TouchEvent(kind, { ...more, touches: targetTouches, targetTouches, changedTouches: [own] }));
  };
  const point = (name: PointerName, id: number, by: Pointer, x: number, y: number, pressed: boolean) => {
    const canvas = canvasIn(page.document);
    if (!canvas) return false;
    canvas.dispatchEvent(place(new page.PointerEvent(name, {
      bubbles: true, cancelable: true, composed: true, view: page,
      // Never the number of a real finger.
      pointerId: 1000 + id, pointerType: by, isPrimary: true,
      button: name === 'pointerdown' || name === 'pointerup' ? 0 : -1, buttons: pressed ? 1 : 0, pressure: pressed ? 0.5 : 0,
    }), canvas, x, y));
    if (name !== 'pointercancel') olderEvent(canvas, name, id, by, x, y, pressed);
    else {
      // To Compose 1.10 this is a release, and that would press the thing under it. Far away it presses nothing.
      olderEvent(canvas, 'pointermove', id, by, AWAY, AWAY, true);
      olderEvent(canvas, name, id, by, AWAY, AWAY, false);
    }
    return true;
  };
  const cancel = (id: number) => {
    const finger = down.get(id);
    if (!finger || !down.delete(id)) return false;
    return point('pointercancel', id, finger.by, finger.x, finger.y, false);
  };
  const lift = () => {
    for (const id of [...down.keys()]) cancel(id);
  };

  const press = ({ what, key, code, shift, ctrl, alt, meta }: Extract<Doing, { what: 'keydown' | 'keyup' }>) => {
    const at = focused(page);
    const more = { bubbles: true, composed: true, cancelable: true };
    const free = at.dispatchEvent(new page.KeyboardEvent(what, { ...more, key, code, shiftKey: shift, ctrlKey: ctrl, altKey: alt, metaKey: meta }));
    // What a browser does next by itself for a real key.
    if (free && what === 'keydown' && key === 'Enter') at.dispatchEvent(new page.InputEvent('beforeinput', { ...more, inputType: 'insertLineBreak' }));
  };

  return {
    lift,
    use: (doing) => {
      switch (doing.what) {
        case 'down':
          if (!point('pointerdown', doing.id, doing.by, doing.x, doing.y, true)) return false;
          down.set(doing.id, doing);
          return true;
        case 'move':
          if (!down.has(doing.id)) return false;
          down.set(doing.id, doing);
          return point('pointermove', doing.id, doing.by, doing.x, doing.y, true);
        case 'up': return down.delete(doing.id) && point('pointerup', doing.id, doing.by, doing.x, doing.y, false);
        case 'cancel': return cancel(doing.id);
        case 'hover': return point('pointermove', doing.id, doing.by, doing.x, doing.y, false);
        case 'out': return point('pointerleave', doing.id, doing.by, doing.x, doing.y, false);
        case 'wheel': {
          const canvas = canvasIn(page.document);
          return Boolean(canvas?.dispatchEvent(place(new page.WheelEvent('wheel', { bubbles: true, cancelable: true, composed: true, deltaX: doing.right, deltaY: doing.down }), canvas, doing.x, doing.y)));
        }
        case 'text':
          for (const text of doing.text.split(/(\n)/).filter(Boolean)) {
            focused(page).dispatchEvent(new page.InputEvent('beforeinput', { bubbles: true, cancelable: true, composed: true, ...(text === '\n' ? { inputType: 'insertLineBreak' } : { inputType: 'insertText', data: text }) }));
          }
          return true;
        case 'keydown':
        case 'keyup':
          press(doing);
          return true;
        case 'leave':
          lift();
          return true;
      }
    },
  };
};
