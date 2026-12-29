import React, { useLayoutEffect, useRef } from 'react';
import type { Speech } from './CharacterSpot';

const LINES = 3;
const SMALLEST = 0.5;

/**
 * What a character says to the audience. It wraps up to three lines, then its
 * letters get smaller, so it never grows over a character or the slide's words.
 * The box around it stays, so a screen reader hears each new line.
 */
export const Bubble: React.FC<{
  speech?: Speech;
  stage?: boolean;
  /** How far the letters shrank. 1 is full size, and 0 means that the end is cut off. */
  onFit?: (zoom: number) => void;
}> = ({ speech, stage = false, onFit }) => {
  const words = useRef<HTMLParagraphElement>(null);
  const report = useRef(onFit);
  report.current = onFit;
  const text = speech?.text;

  useLayoutEffect(() => {
    const el = words.current;
    if (!el || !text) return report.current?.(1);
    const fit = () => {
      let zoom = 1;
      const tooMuch = () => {
        const height = parseFloat(getComputedStyle(el).lineHeight) * LINES;
        return el.scrollHeight > height + parseFloat(getComputedStyle(el).fontSize) * 0.3 || el.scrollWidth > el.clientWidth + 1;
      };
      el.style.setProperty('--ski-say-zoom', '1');
      while (zoom > SMALLEST && tooMuch()) {
        zoom = Math.round((zoom - 0.05) * 100) / 100;
        el.style.setProperty('--ski-say-zoom', String(zoom));
      }
      // Some letters reach out of their own line, so what counts is the height the box may have.
      const style = getComputedStyle(el);
      report.current?.(el.scrollHeight > parseFloat(style.maxHeight) + parseFloat(style.fontSize) * 0.3 ? 0 : zoom);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement!);
    void document.fonts?.ready.then(() => el.isConnected && fit());
    return () => observer.disconnect();
  }, [text, stage]);

  return (
    <div className="ski-say" aria-live="polite">
      {speech && (
        <div key={text} className="ski-bubble" data-from={speech.side} data-speaker={speech.who}>
          <p ref={words}>{speech.name && <span className="ski-hidden">{speech.name} says: </span>}{speech.text}</p>
        </div>
      )}
    </div>
  );
};
