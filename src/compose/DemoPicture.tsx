import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Running } from './together';
import { findIn, Together } from './together';
import { nthOf, type Doing, type Pointer } from './use';

/** How often it looks if the demo has started, stopped, or is another one after a reload. */
const LOOK = 250;
/** Long enough for two windows to find each other. */
const FIND = 1500;
/** These always belong to the talk. A clicker sends the last two. */
const TALK_KEYS = ['Escape', 'PageUp', 'PageDown'];

const steps: HTMLCanvasElement[] = [];
/** Never makes it smaller than half in one go, as that skips dots and leaves ragged letters. */
const drawSmaller = (pen: CanvasRenderingContext2D, from: HTMLCanvasElement, width: number, height: number) => {
  let now = from;
  for (let i = 0; now.width > width * 2; i++) {
    const half = (steps[i] ??= document.createElement('canvas'));
    const size = [Math.ceil(now.width / 2), Math.ceil(now.height / 2)];
    const by = half.getContext('2d');
    if (!by) break;
    if (half.width !== size[0] || half.height !== size[1]) [half.width, half.height] = size;
    else by.clearRect(0, 0, size[0], size[1]);
    by.drawImage(now, 0, 0, size[0], size[1]);
    now = half;
  }
  pen.drawImage(now, 0, 0, width, height);
};

interface DemoPictureProps {
  name: string;
  title: string;
  /** The writer asked for the live demo, so a picture that stands still needs a word. */
  live: boolean;
}

/** In the presenter window: a moving picture of the demo that runs on the slides. What someone does on it happens there. */
export const DemoPicture: React.FC<DemoPictureProps> = ({ name, title, live }) => {
  const { other, onStill, onKeys } = useContext(Together)!;
  const canvas = useRef<HTMLCanvasElement>(null);
  const keys = useRef<HTMLTextAreaElement>(null);
  const [moving, setMoving] = useState(false);
  const [broken, setBroken] = useState(false);
  const which = useCallback(() => ({ demo: name, nth: nthOf(canvas.current!.closest('.ski-compose')!) }), [name]);

  // ------------------------------------------------------------ The picture
  useEffect(() => {
    setMoving(false);
    if (!other) return;
    let found: Running | undefined;
    let ready = false;
    let stop: (() => void) | undefined;
    const letGo = () => {
      stop?.();
      stop = found = undefined;
      ready = false;
    };
    const watch = () => found?.frames.watch({
      host: window,
      draw: (from) => {
        const to = canvas.current;
        const pen = to?.getContext('2d');
        if (!to || !pen) return;
        try {
          // As many dots as this window shows, as a picture made smaller afterwards has ragged letters.
          const part = Math.min(1, (to.getBoundingClientRect().width * window.devicePixelRatio) / from.width) || 1;
          const [width, height] = [Math.round(from.width * part), Math.round(from.height * part)];
          if (to.width !== width || to.height !== height) [to.width, to.height] = [width, height];
          else pen.clearRect(0, 0, width, height);
          drawSmaller(pen, from, width, height);
        } catch (error) {
          setBroken(true);
          throw error;
        }
        setMoving(true);
      },
    });
    const look = () => {
      if (!canvas.current) return;
      const { demo, nth } = which();
      const now = other.closed ? undefined : findIn(other, demo, nth);
      if (now === found && Boolean(now?.ready) === ready) return;
      letGo();
      setMoving(false);
      if (!now) return;
      [found, ready] = [now, now.ready];
      // While it loads, watching it keeps it going when its window is covered.
      stop = ready ? watch() : now.frames.watch({ host: window, draw: () => undefined });
    };
    /** A window that comes back missed what happened. */
    const back = () => {
      if (document.hidden || !ready) return;
      stop?.();
      stop = watch();
    };
    look();
    const looking = setInterval(look, LOOK);
    document.addEventListener('visibilitychange', back);
    // A demo that stands still has to be drawn again in the new size.
    const sized = new ResizeObserver(back);
    if (canvas.current) sized.observe(canvas.current);
    // React doesn't clean up when a window closes or loads again.
    window.addEventListener('pagehide', letGo);
    return () => {
      clearInterval(looking);
      document.removeEventListener('visibilitychange', back);
      sized.disconnect();
      window.removeEventListener('pagehide', letGo);
      letGo();
    };
  }, [other, which]);

  const still = live && !moving && (broken || !other);
  useEffect(() => {
    if (!still) return;
    let said = false;
    const say = setTimeout(() => {
      said = true;
      onStill?.(true);
    }, FIND);
    return () => {
      clearTimeout(say);
      if (said) onStill?.(false);
    };
  }, [still, onStill]);

  // --------------------------------------------------------------- The hand
  const send = useCallback((doing: Doing) => {
    if (canvas.current) other?.postMessage({ ski: 1, type: 'use', ...which(), ...doing }, window.location.origin);
  }, [other, which]);
  const usable = moving && Boolean(other);
  const down = useRef(new Set<number>());
  useEffect(() => {
    if (!usable) return;
    const to = which();
    const leave = () => {
      down.current.clear();
      other!.postMessage({ ski: 1, type: 'use', ...to, what: 'leave' }, window.location.origin);
    };
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, [usable, other, which]);

  // React's own wheel events can't stop the page from moving too.
  useEffect(() => {
    const el = canvas.current;
    if (!usable || !el) return;
    const onWheel = (e: WheelEvent) => {
      // Ctrl and the wheel is how a trackpad zooms.
      if (e.ctrlKey) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? el.clientHeight : 1;
      send({ what: 'wheel', ...placeOf(e), right: e.deltaX * unit, down: e.deltaY * unit });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [usable, send]);

  const placeOf = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const box = canvas.current!.getBoundingClientRect();
    return { x: (clientX - box.left) / box.width, y: (clientY - box.top) / box.height };
  };
  const point = (what: 'down' | 'move' | 'up' | 'cancel' | 'hover' | 'out', e: React.PointerEvent) => send({ what, id: e.pointerId, by: e.pointerType === 'touch' || e.pointerType === 'pen' ? e.pointerType as Pointer : 'mouse', ...placeOf(e) });
  const end = (what: 'up' | 'cancel') => (e: React.PointerEvent) => {
    if (down.current.delete(e.pointerId)) point(what, e);
  };

  // ----------------------------------------------------------- The keyboard
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    onKeys?.(true);
    return () => onKeys?.(false);
  }, [held, onKeys]);
  const onKey = (what: 'keydown' | 'keyup') => (e: React.KeyboardEvent) => {
    if (TALK_KEYS.includes(e.key)) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (what === 'keydown') keys.current?.blur();
      return;
    }
    e.stopPropagation();
    // The words arrive when they are whole: é from two keys, or a word from another alphabet.
    if (e.nativeEvent.isComposing || e.key === 'Dead' || e.key === 'Process') return;
    // What is pasted arrives as words. The demo can't reach the clipboard from behind.
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') return;
    if (e.key.length > 1) e.preventDefault();
    send({ what, key: e.key, code: e.code, shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey });
  };
  const write = (box: HTMLTextAreaElement) => {
    if (box.value) send({ what: 'text', text: box.value });
    box.value = '';
  };

  return (
    <>
      <canvas
        ref={canvas} className="ski-demo-picture" role="img" aria-label={`${title}, as it runs on the slides`} data-moving={usable || undefined}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // Keeps the click from taking the keyboard away again.
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          down.current.add(e.pointerId);
          point('down', e);
          keys.current?.focus({ preventScroll: true });
        }}
        onPointerMove={(e) => { if (down.current.has(e.pointerId)) point('move', e); else if (e.pointerType === 'mouse') point('hover', e); }}
        onPointerUp={end('up')} onPointerCancel={end('cancel')} onLostPointerCapture={end('cancel')}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !down.current.has(e.pointerId)) point('out', e); }}
        onMouseDown={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}
      />
      {usable && (
        <textarea
          ref={keys} className="ski-demo-keys" aria-label={`Keyboard for ${title}`} tabIndex={-1} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          onFocus={() => setHeld(true)}
          onBlur={() => {
            setHeld(false);
            send({ what: 'leave' });
          }}
          onKeyDown={onKey('keydown')} onKeyUp={onKey('keyup')}
          onInput={(e) => { if (!(e.nativeEvent as InputEvent).isComposing) write(e.currentTarget); }}
          onCompositionEnd={(e) => write(e.currentTarget)}
        />
      )}
    </>
  );
};
