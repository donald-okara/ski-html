// Using a live demo from somewhere else, such as the presenter window. Whoever
// has the demo's picture sends this one message for everything a person does,
// with `window.postMessage`, to the window where the demo runs.
//
//   { ski: 1, type: 'use', demo: 'order-screen', nth: 0, what: 'down', id: 1, by: 'touch', x: 0.5, y: 0.2 }
//
// `demo` and `nth` say which demo on the slide: its name, and 0 for the first
// one with that name. A place is a part of the demo's own picture, without the
// phone around it: 0, 0 is the top left corner and 1, 1 the bottom right. So it
// doesn't matter how big either window is.

export type Pointer = 'mouse' | 'touch' | 'pen';
/** The keys that count as held. */
export interface Held {
  shift?: boolean;
  ctrl?: boolean;
  alt?: boolean;
  meta?: boolean;
}

export type Doing =
  /** `hover` is a mouse that moves without pressing. `cancel` ends a press that should do nothing. */
  | { what: 'down' | 'move' | 'up' | 'cancel' | 'hover' | 'out'; id: number; by: Pointer; x: number; y: number }
  /** How far a wheel turned, in pixels. */
  | { what: 'wheel'; x: number; y: number; right: number; down: number }
  /** Written words, however they were typed. A key that writes something sends both: the key, then the words. */
  | { what: 'text'; text: string }
  | ({ what: 'keydown' | 'keyup'; key: string; code: string } & Held)
  /** The person has stopped using it. Lifts every finger, and gives the keyboard back. */
  | { what: 'leave' };

export type Use = { ski: 1; type: 'use'; demo: string; nth: number } & Doing;

const POINTERS = ['down', 'move', 'up', 'cancel', 'hover', 'out'];
const part = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : null);
const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

/** Reads a message, or gives null for anything else. */
export const readUse = (data: unknown): Use | null => {
  if (typeof data !== 'object' || data === null) return null;
  const { ski, type, demo, nth, what, id, by, x: left, y: top, right, down, text, key, code, shift, ctrl, alt, meta } = data as Record<string, unknown>;
  if (ski !== 1 || type !== 'use' || typeof demo !== 'string' || !Number.isInteger(nth)) return null;
  const to = { ski, type, demo, nth: nth as number } as const;
  const [x, y] = [part(left), part(top)];
  if (what === 'leave') return { ...to, what };
  if (what === 'text') return typeof text === 'string' && text ? { ...to, what, text: text.slice(0, 10_000) } : null;
  if (what === 'keydown' || what === 'keyup') {
    return typeof key === 'string' && key ? { ...to, what, key, code: typeof code === 'string' ? code : '', shift: shift === true, ctrl: ctrl === true, alt: alt === true, meta: meta === true } : null;
  }
  if (x === null || y === null) return null;
  if (what === 'wheel') return { ...to, what, x, y, right: number(right), down: number(down) };
  if (!POINTERS.includes(what as string) || !Number.isInteger(id) || (by !== 'mouse' && by !== 'touch' && by !== 'pen')) return null;
  return { ...to, what: what as 'down', id: id as number, by, x, y };
};

/** Which demo on its slide this is, of those with the same name. A slide on its way out doesn't count. */
export const nthOf = (figure: Element): number =>
  [...(figure.closest('.ski-stage')?.querySelectorAll('.ski-compose') ?? [])]
    .filter((one) => (one as HTMLElement).dataset.piece === (figure as HTMLElement).dataset.piece && !one.closest('.ski-ghost')).indexOf(figure);
