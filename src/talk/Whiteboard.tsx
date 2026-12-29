import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Moon, Sun, Type, Undo2, X } from 'lucide-react';
import { BOARD, clearBoard, isBlank, PENS, undo, type Change, type Stroke, type TalkState } from './talkState';

const PEN_NAMES = ['Black or white', 'Red', 'Blue', 'Green'];
const MARKS = /(\*\*[^*\n]+\*\*|~~[^~\n]+~~|_[^_\n]+_|https?:\S+)/;

/** The marks stay on show, so the styled text and the text being typed line up. */
const styled = (line: string) =>
  line.split(MARKS).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith('**')) return <b key={i}>{part}</b>;
    if (part.startsWith('~~')) return <s key={i}>{part}</s>;
    if (part.startsWith('_')) return <i key={i}>{part}</i>;
    return <u key={i}>{part}</u>;
  });

const path = ({ points }: Stroke) => {
  const [x, y] = points;
  if (points.length < 4) return `M${x} ${y}h0.01`;
  let d = `M${x} ${y}`;
  // Curves through the middle of each pair of points, which hides the corners.
  for (let i = 2; i < points.length - 2; i += 2) {
    d += `Q${points[i]} ${points[i + 1]} ${(points[i] + points[i + 2]) / 2} ${(points[i + 1] + points[i + 3]) / 2}`;
  }
  return `${d}L${points[points.length - 2]} ${points[points.length - 1]}`;
};

const Line = React.memo<{ stroke: Stroke }>(({ stroke }) => <path d={path(stroke)} className={`ski-pen-${stroke.pen}`} />);

/** One board on both windows. Whatever is drawn or typed in one shows in the other. */
export const Whiteboard: React.FC<{ state: TalkState; change: (what: Change) => void; windowDark: boolean }> = ({ state, change, windowDark }) => {
  const { board } = state;
  const dark = board.dark ?? windowDark;
  const [writing, setWriting] = useState(false);
  const [pen, setPen] = useState(0);
  const [scale, setScale] = useState(0);
  const room = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const written = useRef<HTMLDivElement>(null);
  const drawing = useRef<{ pointer: number; id: string; waiting: number[]; frame: number } | null>(null);

  useLayoutEffect(() => {
    const el = room.current;
    if (!el) return;
    const measure = () => setScale(Math.min(el.clientWidth / BOARD.width, el.clientHeight / BOARD.height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (writing) text.current?.focus();
  }, [writing]);

  const send = () => {
    const line = drawing.current;
    if (!line) return;
    line.frame = 0;
    if (line.waiting.length) change({ ink: { id: line.id, pen, points: line.waiting } });
    line.waiting = [];
  };
  const add = (e: React.PointerEvent) => {
    const line = drawing.current;
    const box = paper.current?.getBoundingClientRect();
    if (!line || !box) return;
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const point of all.length ? all : [e.nativeEvent]) {
      line.waiting.push(Math.round(((point.clientX - box.left) / box.width) * BOARD.width), Math.round(((point.clientY - box.top) / box.height) * BOARD.height));
    }
    line.frame ||= requestAnimationFrame(send);
  };
  const lift = (e: React.PointerEvent) => {
    if (drawing.current?.pointer !== e.pointerId) return;
    cancelAnimationFrame(drawing.current.frame);
    send();
    drawing.current = null;
  };

  const lines = useMemo(() => board.text.split('\n').map((line, i) => <div key={i}>{line ? styled(line) : '\u200b'}</div>), [board.text]);
  const canUndo = board.strokes.length > 0 || (isBlank(board) && board.cleared !== null);
  return (
    <section className={`ski-whiteboard ${dark ? 'ski-whiteboard-dark' : ''}`} aria-label="Whiteboard" data-no-advance>
      <header>
        <h2>Whiteboard</h2>
        <div role="group" aria-label="Pens">
          {Array.from({ length: PENS }, (_, i) => (
            <button key={i} type="button" className={`ski-pen ski-pen-${i}`} aria-label={`${PEN_NAMES[i]} pen`} aria-pressed={!writing && pen === i} onClick={() => { setPen(i); setWriting(false); }}>
              <i />
            </button>
          ))}
          <button type="button" aria-pressed={writing} onClick={() => setWriting(!writing)}><Type />Type</button>
        </div>
        <label>
          <span>Text size</span>
          <input type="range" min={0.75} max={1.75} step={0.05} value={board.size} onChange={(e) => change({ board: { size: Number(e.target.value) } })} />
        </label>
        <div>
          <button type="button" disabled={!canUndo} onClick={() => change(undo(state))}><Undo2 />Undo</button>
          <button type="button" disabled={isBlank(board)} onClick={() => change(clearBoard(state))}><Eraser />Clear</button>
          <button type="button" aria-label={dark ? 'Light board' : 'Dark board'} onClick={() => change({ board: { dark: !dark === windowDark ? null : !dark } })}>{dark ? <Sun /> : <Moon />}</button>
          <button type="button" aria-label="Close the whiteboard" onClick={() => change({ board: { open: false } })}><X /></button>
        </div>
      </header>
      <div ref={room} className="ski-whiteboard-room">
        <div
          ref={paper}
          className={`ski-paper ${writing ? '' : 'ski-paper-draw'}`}
          style={{ width: BOARD.width, height: BOARD.height, transform: `translate(-50%, -50%) scale(${scale})`, '--size': board.size } as React.CSSProperties}
          onPointerDown={(e) => {
            if (writing || drawing.current || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = { pointer: e.pointerId, id: crypto.randomUUID?.() ?? String(Math.random()), waiting: [], frame: 0 };
            add(e);
          }}
          onPointerMove={(e) => drawing.current?.pointer === e.pointerId && add(e)}
          onPointerUp={lift}
          onPointerCancel={lift}
        >
          <div ref={written} className="ski-paper-text" aria-hidden="true">{lines}</div>
          <textarea
            ref={text} aria-label="Whiteboard text" value={board.text} readOnly={!writing} tabIndex={writing ? 0 : -1} spellCheck={false}
            placeholder={board.strokes.length ? '' : writing ? 'Start writing...' : 'Draw here, or press Type to write'}
            onChange={(e) => change({ board: { text: e.target.value } })}
            onScroll={(e) => { if (written.current) written.current.scrollTop = e.currentTarget.scrollTop; }}
          />
          <svg viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} aria-hidden="true">{board.strokes.map((stroke) => <Line key={stroke.id} stroke={stroke} />)}</svg>
        </div>
      </div>
      <p>Clear wipes the board, and Undo brings it back. Esc puts the board away with everything still on it.</p>
    </section>
  );
};
