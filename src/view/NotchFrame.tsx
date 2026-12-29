import React, { useLayoutEffect, useRef, useState } from 'react';

type Size = [width: number, height: number];

/**
 * One line around a box. It steps in at the top left and the bottom right to
 * make room for a label and a note. A size of [0, 0] leaves that corner round.
 */
export const notchPath = ([w, h]: Size, [lw, lh]: Size, [nw, nh]: Size, radius: number): string => {
  const r = Math.max(0, Math.min(radius, w / 4, h / 4, lw && lh ? lh / 2 : radius, nw && nh ? nh / 2 : radius));
  const top = lw && lh
    ? `M${r} ${lh}Q0 ${lh} 0 ${lh + r}`
    : `M${r} 0Q0 0 0 ${r}`;
  const corner = nw && nh
    ? `H${w - nw - r}Q${w - nw} ${h} ${w - nw} ${h - r}V${h - nh + r}Q${w - nw} ${h - nh} ${w - nw + r} ${h - nh}H${w - r}Q${w} ${h - nh} ${w} ${h - nh - r}`
    : `H${w - r}Q${w} ${h} ${w} ${h - r}`;
  const back = lw && lh ? `H${lw + r}Q${lw} 0 ${lw} ${r}V${lh - r}Q${lw} ${lh} ${lw - r} ${lh}Z` : 'Z';
  return `${top}V${h - r}Q0 ${h} ${r} ${h}${corner}V${r}Q${w} 0 ${w - r} 0${back}`;
};

interface NotchFrameProps {
  label?: React.ReactNode;
  note?: React.ReactNode;
  children: React.ReactNode;
  /** True on the 1920x1080 stage. */
  stage?: boolean;
  /** An SVG drawing that runs ahead of the line while it is drawn. It points right, with its front at 0, 0. */
  head?: React.ReactNode;
}

const sizeOf = (el: HTMLElement | null): Size => (el ? [el.offsetWidth, el.offsetHeight] : [0, 0]);

/** A frame that draws itself when its step appears. */
export const NotchFrame: React.FC<NotchFrameProps> = ({ label, note, children, stage = false, head }) => {
  const box = useRef<HTMLDivElement>(null);
  const labelBox = useRef<HTMLDivElement>(null);
  const noteBox = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState('');
  useLayoutEffect(() => {
    const measure = () => {
      const size = sizeOf(box.current);
      if (size[0]) setPath(notchPath(size, sizeOf(labelBox.current), sizeOf(noteBox.current), stage ? 26 : 12));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [box.current, labelBox.current, noteBox.current]) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [stage, Boolean(label), Boolean(note)]);
  return (
    <div className="ski-notch" ref={box}>
      {path && (
        <svg width="1" height="1" aria-hidden="true">
          <path d={path} pathLength={1} className="ski-notch-line" strokeWidth={stage ? 5 : 2} />
          {head && <g className="ski-notch-head" style={{ offsetPath: `path("${path}")` }}>{head}</g>}
        </svg>
      )}
      {label && <div className="ski-notch-label" ref={labelBox}>{label}</div>}
      <div className="ski-notch-body">{children}</div>
      {note && <div className="ski-notch-note" ref={noteBox}>{note}</div>}
    </div>
  );
};
