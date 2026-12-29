import { useLayoutEffect, useState } from 'react';

// How much room there is, and how to share it. The page is always the same
// one: only where things stand changes, so nothing is lost on the way.

/**
 * "wide": slides, the slide and the whole talk beside each other.
 * "side": the slide, and one panel beside it. "tall": one panel under it.
 */
export type Layout = 'wide' | 'side' | 'tall';

export const layoutFor = ({ width, height, coarse }: { width: number; height: number; coarse: boolean }): Layout =>
  // Fingers need more room than a pointer, so a big tablet gets two parts too.
  width >= (coarse ? 1400 : 1100) ? 'wide' : width > height && width >= 640 ? 'side' : 'tall';

export interface Seen {
  /** Of the page. */
  width: number;
  height: number;
  /** The part of it that can be seen: how far down it starts, and how high it is. */
  top: number;
  visible: number;
  scale: number;
  /** Used with a finger more than with a mouse. */
  coarse: boolean;
  /** Someone is in a text box. */
  typing: boolean;
}
export interface Room {
  layout: Layout;
  /** Controls have to be big enough for a finger. */
  touch: boolean;
  /** A phone, either way up. */
  small: boolean;
  /** The one on the screen is open. */
  keyboard: boolean;
  width: number;
  top: number;
  height: number;
  /** The most there was at this width, so without a keyboard. */
  full: number;
}

/** More than an address bar that slides away. */
const KEYBOARD = 120;
/** How long a browser takes to scroll to a box that was tapped. */
const SETTLE = 900;

export const readRoom = (was: Room | null, now: Seen): Room => {
  if (was && now.scale > 1.05) return was;
  const turned = was?.width !== now.width;
  const full = turned ? now.height : Math.max(was.full, now.height);
  const missing = full - now.visible > KEYBOARD;
  // Leaving a box can come before the press that caused it, so only the keyboard going away counts.
  const keyboard = now.coarse && missing && (now.typing || (!turned && Boolean(was?.keyboard)));
  const height = keyboard ? full : now.height;
  const layout = layoutFor({ width: now.width, height, coarse: now.coarse });
  const next: Room = {
    layout, touch: layout !== 'wide' || now.coarse, small: layout !== 'wide' && Math.min(now.width, height) < 600,
    keyboard, width: now.width, top: now.top, height: now.visible, full,
  };
  return was && (Object.keys(next) as (keyof Room)[]).every((key) => was[key] === next[key]) ? was : next;
};

const BOX = 'textarea, input:not([type=checkbox], [type=file]), [contenteditable]';
const look = (): Seen => {
  const seen = window.visualViewport;
  return {
    width: window.innerWidth, height: window.innerHeight, top: seen?.offsetTop ?? 0, visible: Math.round(seen?.height ?? window.innerHeight), scale: seen?.scale ?? 1,
    coarse: window.matchMedia('(pointer: coarse)').matches, typing: Boolean(document.activeElement?.matches(BOX)),
  };
};

export const useRoom = (): Room => {
  const [room, setRoom] = useState(() => readRoom(null, look()));
  useLayoutEffect(() => {
    const read = () => setRoom((was) => readRoom(was, look()));
    const seen = window.visualViewport;
    window.addEventListener('resize', read);
    seen?.addEventListener('resize', read);
    seen?.addEventListener('scroll', read);
    document.addEventListener('focusin', read);
    return () => {
      window.removeEventListener('resize', read);
      seen?.removeEventListener('resize', read);
      seen?.removeEventListener('scroll', read);
      document.removeEventListener('focusin', read);
    };
  }, []);

  // With the keyboard open, what is being typed stays above it.
  useLayoutEffect(() => {
    if (!room.keyboard) return;
    const show = () => void (document.activeElement?.matches(BOX) && showPointer(document.activeElement as HTMLElement));
    // The browser may also be on its way there, to where the box was before the
    // keyboard took room. Once it arrives, look again. Scrolling by hand later is left alone.
    let until = 0;
    const again = () => void (performance.now() < until && show());
    const soon = () => {
      until = performance.now() + SETTLE;
      requestAnimationFrame(show);
    };
    show();
    soon();
    const late = setTimeout(again, SETTLE / 2);
    document.addEventListener('focusin', soon);
    document.addEventListener('scrollend', again, true);
    return () => {
      clearTimeout(late);
      document.removeEventListener('focusin', soon);
      document.removeEventListener('scrollend', again, true);
    };
  }, [room.keyboard, room.height, room.layout]);
  return room;
};

/** Where the line being typed starts inside a box, and how high it is. */
const typedLine = (box: HTMLTextAreaElement) => {
  const style = getComputedStyle(box);
  const copy = document.createElement('div');
  for (const name of ['font', 'letterSpacing', 'lineHeight', 'padding', 'whiteSpace', 'overflowWrap', 'tabSize'] as const) copy.style[name] = style[name];
  Object.assign(copy.style, { position: 'absolute', visibility: 'hidden', top: '0', left: '0', boxSizing: 'border-box', width: `${box.clientWidth}px` });
  copy.textContent = box.value.slice(0, box.selectionStart);
  const mark = document.createElement('span');
  mark.textContent = '\u200b';
  copy.append(mark);
  document.body.append(copy);
  const line = { top: mark.offsetTop, height: mark.offsetHeight };
  copy.remove();
  return line;
};

/** Scrolls as little as it takes to show the line being typed. */
export const showPointer = (box: HTMLElement) => {
  const area = box instanceof HTMLTextAreaElement;
  const line = area ? typedLine(box) : { top: 0, height: box.offsetHeight };
  const near = 12;
  if (area && box.scrollHeight > box.clientHeight + 1) {
    box.scrollTop = Math.max(Math.min(box.scrollTop, line.top - near), line.top + line.height + near - box.clientHeight);
  }
  let around = box.parentElement;
  while (around && !(around.scrollHeight > around.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(around).overflowY))) around = around.parentElement;
  if (!around) return;
  const from = box.getBoundingClientRect().top - around.getBoundingClientRect().top + line.top - box.scrollTop;
  // The name of the box, above it, comes along when there is room.
  const above = area ? near : 32;
  if (from + line.height + near > around.clientHeight) around.scrollTop += from + line.height + near - around.clientHeight;
  else if (from < above) around.scrollTop += from - above;
};
