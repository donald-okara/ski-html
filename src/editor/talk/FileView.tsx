import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { ParsedDeck } from '../../format';
import { retype, splitLines } from '../text/lines';
import { firstChange } from './place';

interface Props {
  text: string;
  change: (text: string, key?: string) => void;
  deck: ParsedDeck;
  jump: number;
  /** The line to start on, from 0. */
  line: number;
  onLine: (line: number) => void;
}

/** The whole file, for people who would rather type. */
export const FileView: React.FC<Props> = ({ text, change, deck, jump, line, onLine }) => {
  const box = useRef<HTMLTextAreaElement>(null);
  const shown = useMemo(() => splitLines(text).lines.map((one) => one.text).join('\n'), [text]);
  const before = useRef(text);
  const go = (to: number) => {
    const el = box.current!;
    const lines = el.value.split('\n');
    const from = lines.slice(0, to).reduce((sum, one) => sum + one.length + 1, 0);
    el.focus();
    el.setSelectionRange(from, from);
    // The browser only scrolls to the pointer when something is typed.
    const { lineHeight, paddingTop } = getComputedStyle(el);
    el.scrollTop = Math.max(0, parseFloat(paddingTop) + to * parseFloat(lineHeight) - el.clientHeight / 3);
    onLine(to);
  };
  useEffect(() => go(line), []);
  useLayoutEffect(() => {
    if (jump && before.current !== text) go(firstChange(before.current, text));
  }, [jump]);
  useEffect(() => void (before.current = text));
  const follow = () => {
    const el = box.current!;
    const now = el.value.slice(0, el.selectionStart).split('\n').length - 1;
    if (now !== line) onLine(now);
  };
  return (
    <div className="ski-file">
      <textarea
        ref={box} aria-label="The talk’s file" spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" value={shown}
        onChange={(e) => { change(retype(text, e.target.value), 'file'); follow(); }} onSelect={follow}
      />
      <p className="ski-quiet">Line {line + 1}</p>
      {deck.problems.length > 0 && (
        <ul className="ski-problems" aria-label="To fix">
          {deck.problems.map((problem, i) => <li key={i}><button type="button" onClick={() => go(problem.line - 1)}>Line {problem.line}</button> {problem.message}</li>)}
        </ul>
      )}
    </div>
  );
};
