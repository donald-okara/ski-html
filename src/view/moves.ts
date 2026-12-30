import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { pairUp, wayFrom, type Box, type Move } from '../deck/transitions';
import { put, type CarriedDemos } from './Carried';

// The transition from one slide to the next. The new slide is there at once, and all of this only moves it into sight:
// a copy of the old slide lies under it for a moment. So a key never waits, and stopping halfway leaves the new slide.

const TIME = { fade: 320, slide: 450, morph: 450 };
const CALM = 'cubic-bezier(0.35, 0, 0.15, 1)';
const WIDTH = 1920;

/** Calls `run` when `at` changes, while the page still has the slide before. */
export class Before extends React.Component<{ at: number; run: () => void }> {
  declare props: { at: number; run: () => void };
  getSnapshotBeforeUpdate({ at }: { at: number }) {
    if (at !== this.props.at) this.props.run();
    return null;
  }
  componentDidUpdate() { /* React asks for it beside the one above. */ }
  render() {
    return null;
  }
}

/** Something that can be the same on two slides. */
interface Thing {
  key: string;
  el: HTMLElement;
  words: boolean;
  /** What people see of it, and its whole box. */
  seen: Box;
  around: Box;
  /** Pixels on the screen for one of its own, and for the size of its letters. */
  unit: number;
  letters: number;
}
interface Someone {
  id: string;
  el: HTMLElement;
  body: Box;
}

const unitOf = (canvas: HTMLElement) => canvas.getBoundingClientRect().width / WIDTH;
const boxOf = (el: Element) => el.getBoundingClientRect();
/** Around the words, not the box they are in. */
const wordsOf = (el: Element) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
};

/** What is on a slide now: its title, its demos, and each picture, paragraph, list, chart and piece of code. */
const thingsOn = (canvas: HTMLElement): Thing[] => {
  const scene = canvas.querySelector<HTMLElement>('.ski-canvas-scene');
  if (!scene) return [];
  const unit = unitOf(canvas) * (Number(scene.style.zoom) || 1);
  const all = [...scene.querySelectorAll<HTMLElement>(':scope > .ski-scene-title, :scope > .ski-beat-in > *')].flatMap((el) => (el.matches('.ski-text') ? [...el.children] as HTMLElement[] : [el]));
  return all.flatMap((el): Thing[] => {
    const pictures = [...el.querySelectorAll('img')];
    const text = el.textContent?.trim() ?? '';
    const demo = el.dataset.demo;
    const picture = !text && pictures.length === 1 ? pictures[0] : el.matches('img') ? el : undefined;
    const words = !demo && !picture && el.matches('.ski-scene-title, .ski-text > :not(pre, table)');
    const from = demo ? el.querySelector('.ski-compose-size') ?? el.querySelector('div > div > *') ?? el : picture ?? el;
    const seen = words ? wordsOf(el) : boxOf(from);
    if (!seen.width || !seen.height) return [];
    const key = demo ? `demo ${demo}` : text || pictures.length ? `${el.matches('.ski-scene-title') ? 'title' : picture ? 'picture' : el.tagName} ${text} ${pictures.map(({ src }) => src).join(' ')}` : '';
    return [{ key, el, words, seen, around: boxOf(el), unit, letters: parseFloat(getComputedStyle(el.querySelector('li') ?? el).fontSize) * unit }];
  });
};
const peopleOn = (canvas: HTMLElement): Someone[] =>
  [...canvas.querySelectorAll<HTMLElement>('.ski-character')].flatMap((el) => (el.lastElementChild ? [{ id: el.dataset.character ?? '', el, body: boxOf(el.lastElementChild) }] : []));
const speechOn = (canvas: HTMLElement) => canvas.querySelector('.ski-bubble')?.textContent ?? '';

const asGhost = (el: HTMLElement) => {
  el.classList.add('ski-ghost');
  el.setAttribute('aria-hidden', 'true');
  el.inert = true;
  return el;
};
/** Only the board of a slide, with everything on it out of sight. What is there can still decide how a theme draws the board. */
const boardOf = (canvas: HTMLElement) => {
  const board = asGhost(canvas.cloneNode(false) as HTMLElement);
  for (const child of canvas.children) {
    const place = child.cloneNode(false) as HTMLElement;
    place.style.visibility = 'hidden';
    board.append(place);
  }
  return board;
};

/** A copy that stands still, and where each part of the slide is in it. */
const copyOf = (canvas: HTMLElement) => {
  const copy = canvas.cloneNode(true) as HTMLElement;
  const copies = copy.querySelectorAll<HTMLElement>('*');
  const twins = new Map<Element, HTMLElement>([...canvas.querySelectorAll('*')].map((el, i) => [el, copies[i]]));
  for (const [el, twin] of twins) {
    // Copies of buttons would take the choice away from the real ones.
    twin.removeAttribute('name');
    if (el instanceof HTMLIFrameElement || el instanceof HTMLAudioElement) twin.remove();
    else if (el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement) {
      const picture = document.createElement('canvas');
      picture.className = el.className;
      picture.style.cssText = el.style.cssText;
      [picture.width, picture.height] = el instanceof HTMLVideoElement ? [el.videoWidth, el.videoHeight] : [el.width, el.height];
      if (picture.width && picture.height && !(el instanceof HTMLVideoElement && el.readyState < 2)) picture.getContext('2d')?.drawImage(el, 0, 0);
      twin.replaceWith(picture);
      twins.set(el, picture);
    }
  }
  return { ghost: asGhost(copy), twins };
};

/** What a slide does when it is new, such as coming up or drawing a line, is over: the transition brings it in. Demos and people carry on. */
const settle = (el: Element | null) => {
  for (const one of el?.getAnimations({ subtree: true }) ?? []) {
    const target = (one.effect as KeyframeEffect | null)?.target;
    if (one instanceof CSSAnimation && !target?.parentElement?.closest('.ski-demo') && Number.isFinite(Number(one.effect!.getComputedTiming().endTime))) one.finish();
  }
};

interface Taken {
  move: Move;
  ghost: HTMLElement;
  board: HTMLElement;
  twins: Map<Element, HTMLElement>;
  things: Thing[];
  people: Someone[];
  speech: string;
}

/** Moves everything from how the old slide was to how the new one is. */
const play = (canvas: HTMLElement, { move: { kind, back }, ghost, board, twins, things, people, speech }: Taken) => {
  const content = canvas.querySelector<HTMLElement>('.ski-canvas-content');
  const title = canvas.querySelector<HTMLElement>('[data-layer=title]');
  settle(content);
  settle(title);
  settle(ghost);
  const all: Animation[] = [];
  const go = (el: Element | null | undefined, frames: Keyframe[], more: KeyframeAnimationOptions = {}) => {
    if (el) all.push(el.animate(frames, { duration: TIME[kind], easing: CALM, fill: 'both', ...more }));
  };
  const added = [ghost];
  const leave = (el: Element | null | undefined) => go(el, [{ opacity: 1 }, { opacity: 0 }], { duration: TIME[kind] * 0.45, easing: 'ease-out' });
  const enter = (el: Element | null | undefined) => go(el, [{ opacity: 0 }, { opacity: 1 }], { delay: TIME[kind] * 0.35, duration: TIME[kind] * 0.65, easing: 'ease-out' });

  if (kind === 'fade') go(canvas, [{ opacity: 0 }, { opacity: 1 }], { easing: 'ease-in-out' });
  else {
    const now = { things: kind === 'morph' ? thingsOn(canvas) : [], people: peopleOn(canvas), speech: speechOn(canvas) };
    // From the bottom: the old board, the new one over it, the old things, and the new slide with only its things.
    const next = boardOf(canvas);
    ghost.before(board, next);
    added.push(board, next);
    for (const one of [ghost, canvas]) one.setAttribute('data-ski-over', '');
    go(next, [{ opacity: 0 }, { opacity: 1 }], { easing: 'linear' });

    // The edge shows how far the talk is, so it is one thing on both slides.
    const edge = ghost.querySelector<HTMLElement>('[data-layer=edge]');
    if (edge && canvas.querySelector('[data-layer=edge]')) edge.style.visibility = 'hidden';
    else leave(edge);
    const oldTitle = ghost.querySelector<HTMLElement>('[data-layer=title]');
    if (oldTitle && title) oldTitle.style.visibility = 'hidden';
    else {
      leave(oldTitle);
      enter(title);
    }

    const away = (back ? 1 : -1) * WIDTH;
    const out = (el: Element | null | undefined) => (kind === 'slide' ? go(el, [{ translate: '0px' }, { translate: `${away}px` }]) : leave(el));
    const come = (el: Element | null | undefined) => (kind === 'slide' ? go(el, [{ translate: `${-away}px` }, { translate: '0px' }]) : enter(el));
    if (kind === 'slide') {
      out(ghost.querySelector('.ski-canvas-content'));
      come(content);
    }

    // Someone on both slides stays, or walks to their new place.
    const who = pairUp(people.map(({ id }) => id), now.people.map(({ id }) => id));
    now.people.forEach(({ el, body }, i) => {
      const old = who[i] === undefined ? undefined : people[who[i]];
      if (!old) return come(el);
      twins.get(old.el)!.style.visibility = 'hidden';
      const { x, y, scale } = wayFrom({ then: old.body, now: body, around: boxOf(el), unit: unitOf(canvas), by: 'middle' });
      if (Math.abs(x) + Math.abs(y) > 2 || Math.abs(scale - 1) > 0.01) go(el, [{ translate: `${x}px ${y}px`, scale }, { translate: '0px 0px', scale: 1 }]);
    });
    people.forEach(({ el }, i) => { if (!who.includes(i)) out(twins.get(el)); });
    const said = ghost.querySelector<HTMLElement>('.ski-bubble');
    if (said && speech === now.speech) said.style.visibility = 'hidden';
    else if (said) {
      said.style.visibility = 'visible';
      leave(said);
    }

    if (kind === 'morph') {
      const from = pairUp(things.map(({ key }, i) => key || `old ${i}`), now.things.map(({ key }, i) => key || `new ${i}`));
      now.things.forEach(({ el, words, seen, around, unit, letters }, i) => {
        const old = from[i] === undefined ? undefined : things[from[i]];
        if (!old) return enter(el);
        const by = words ? 'corner' : 'middle';
        const scale = words ? old.letters / letters : old.seen.width / seen.width;
        // The same shape, only bigger or smaller? Otherwise its lines break in other places, and one has to fade into the other.
        const alike = Math.abs(old.seen.width / scale - seen.width) < seen.width * 0.03 + 2 && Math.abs(old.seen.height / scale - seen.height) < seen.height * 0.03 + 2;
        const way = wayFrom({ then: old.seen, now: seen, around, unit, by, scale });
        const twin = twins.get(old.el)!;
        const isDemo = Boolean(el.dataset.demo);
        const fades = !alike && !isDemo;
        go(el, [{ translate: `${way.x}px ${way.y}px`, scale, ...(fades && { opacity: 0 }) }, { translate: '0px 0px', scale: 1, ...(fades && { opacity: 1 }) }]);
        if (alike && !isDemo) {
          twin.style.visibility = 'hidden';
          return;
        }
        // The copy of a demo stays right under it, for the moment a new one needs to show its picture.
        const on = wayFrom({ then: seen, now: old.seen, around: old.around, unit: old.unit, by, scale: 1 / scale });
        go(twin, [{ translate: '0px 0px', scale: 1, ...(fades && { opacity: 1 }) }, { translate: `${on.x}px ${on.y}px`, scale: 1 / scale, ...(fades && { opacity: 0 }) }]);
      });
      things.forEach(({ el }, i) => { if (!from.includes(i)) leave(twins.get(el)); });
    }
  }
  return {
    over: Promise.all(all.map(({ finished }) => finished)),
    stop: () => {
      for (const one of all) one.cancel();
      canvas.removeAttribute('data-ski-over');
      for (const one of added) one.remove();
    },
  };
};

/** Gives the stage its transitions. Nothing here decides what is on the slide. */
export const useMoves = ({ holder, canvas, scene, size, fit, carried }: {
  holder: React.RefObject<HTMLElement | null>;
  canvas: React.RefObject<HTMLElement | null>;
  scene: number;
  /** Changes when the slide gets another size, and then nothing measured before is right. */
  size: string;
  /** Makes the words fit again, now. */
  fit: React.RefObject<(() => void) | null>;
  carried: CarriedDemos | null;
}) => {
  const taken = useRef<Taken | null>(null);
  const parked = useRef<HTMLElement | null>(null);
  const running = useRef<(() => void) | null>(null);
  const drop = carried?.drop;

  /** Ends a transition. True if there was one. */
  const stop = useCallback(() => {
    const was = running.current;
    const waiting = taken.current;
    running.current = null;
    taken.current = null;
    was?.();
    waiting?.ghost.remove();
    return Boolean(was ?? waiting);
  }, []);

  const before = () => {
    const busy = stop();
    const [box, old] = [holder.current, canvas.current];
    if (!carried || !box || !old) return;
    const { move, pieces } = carried.held;
    if (!move) return;
    const along = pieces.filter(({ leaving, host }) => !leaving && host.isConnected);
    // Someone who is already pressing on wants the next slide, not a move.
    const quiet = busy || !boxOf(old).width || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quiet) {
      const { ghost, twins } = copyOf(old);
      taken.current = { move, ghost, twins, board: boardOf(old), things: move.kind === 'morph' ? thingsOn(old) : [], people: peopleOn(old), speech: speechOn(old) };
      old.before(ghost);
      for (const { host } of pieces.filter(({ leaving }) => leaving)) {
        const twin = twins.get(host);
        if (!twin?.parentElement) continue;
        put(twin.parentElement, host);
        twin.remove();
      }
      for (const { host } of along) twins.get(host)?.style.setProperty('visibility', 'hidden');
    }
    if (!along.length) return;
    // A place to wait while React changes the slide. It is part of the page, or a live app would stop.
    parked.current = document.createElement('div');
    parked.current.className = 'ski-parked';
    box.append(parked.current);
    for (const { host } of along) {
      const inside = document.activeElement;
      // As with any new slide, the keys are for the talk again.
      if (inside instanceof HTMLIFrameElement && host.contains(inside)) {
        inside.blur();
        window.focus();
      }
      put(parked.current, host);
    }
  };

  useLayoutEffect(() => {
    parked.current?.remove();
    parked.current = null;
    const now = taken.current;
    if (!now) return drop?.();
    // Charts and frames measure themselves and draw again right after this, so it starts when they have, still before anyone sees it.
    queueMicrotask(() => {
      if (taken.current !== now || !canvas.current) return;
      taken.current = null;
      fit.current?.();
      const { over, stop: end } = play(canvas.current, now);
      running.current = end;
      const done = () => { if (running.current === end) { stop(); drop?.(); } };
      // The clock of a window nobody sees can stand still.
      const late = setTimeout(done, 1500);
      over.then(done, () => undefined).finally(() => clearTimeout(late));
    });
  }, [scene]);
  useLayoutEffect(() => () => { if (stop()) drop?.(); }, [size]);

  return before;
};
