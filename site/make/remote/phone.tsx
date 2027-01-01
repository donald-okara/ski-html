import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PhoneFrame } from '../../../src/compose/PhoneFrame';
import { phoneOf } from '../../../src/compose/phones';
import { deckSteps } from '../../../src/deck/steps';
import type { ParsedDeck } from '../../../src/format/types';
import { Stage } from '../../../src/view/Stage';
import { Peak } from '../../../themes/alpenglow/Peak';

const TALK = `:: mascot on
:: transition slide

:: scene Stand where you like
:: pose hello
The slides stay over here

:: say
Walk to the window. Press Next from there.

:: scene Look at people, not at a screen
:: character sunguch left
:: pose point
- They look back

:: say
Find a friendly face in the back row.

:: scene Wait for it
:: pose think
- …

:: say
Count to three. Say nothing. It works every time.

:: scene Coming soon
:: character sunguch left
:: pose celebrate
- Take a bow

:: say
That was the whole trick. Put the phone away and smile.
`;

const SCREEN = { width: 412, height: 800, fullScreen: true, dark: true };

/** A phone beside a slide. A press or a swipe on the one moves the other. */
export const Remote: React.FC<{ read: (text: string) => ParsedDeck }> = ({ read }) => {
  const deck = useMemo(() => read(TALK), []);
  const steps = useMemo(() => deckSteps(deck), [deck]);
  const [at, setAt] = useState(0);
  const [pressed, setPressed] = useState(0);
  const [since, setSince] = useState(0);
  const [left, setLeft] = useState(300);
  const from = useRef<{ x: number; y: number } | null>(null);
  const [pull, setPull] = useState(0);
  useEffect(() => {
    if (!since) return;
    const tick = setInterval(() => setLeft(Math.max(0, 300 - Math.floor((Date.now() - since) / 1000))), 500);
    return () => clearInterval(tick);
  }, [since]);
  const last = steps.length - 1;
  const go = (by: number) => {
    setAt((now) => (now === last && by > 0 ? 0 : Math.max(0, Math.min(last, now + by))));
    setPressed((now) => now + 1);
    if (!since) setSince(Date.now());
  };
  const step = steps[at];
  const scene = deck.scenes[step.scene];
  const drop = (e: React.PointerEvent) => {
    const by = from.current ? e.clientX - from.current.x : 0;
    from.current = null;
    setPull(0);
    if (Math.abs(by) > 36) go(by < 0 ? 1 : -1);
  };
  const phone = phoneOf('pixel-8');
  return (
    <div className="remote-live" role="group" aria-label="The design of Ski Remote, beside a slide"
      onKeyDown={(e) => { const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (by) { e.preventDefault(); go(by); } }}>
      <div className="remote-slide"><div className="slide-box"><Stage deck={deck} step={step} audience /></div></div>
      <div className="remote-hand"><div key={pressed} className={pressed ? 'ski tapped' : 'ski'}>
        <PhoneFrame phone={phone} piece={SCREEN}>
          <div className="remote-screen ski-dark" data-ski-theme="ski"
            onPointerDown={(e) => { if (!(e.target as Element).closest('button')) { from.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); } }}
            onPointerMove={(e) => { if (from.current) setPull(Math.max(-40, Math.min(40, (e.clientX - from.current.x) / 2))); }}
            onPointerUp={drop} onPointerCancel={() => { from.current = null; setPull(0); }}>
            <div className="remote-peak" aria-hidden="true"><Peak /></div>
            <p className="remote-clock"><span className="unseen">Time left: </span>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
            <div className="remote-notes" style={{ transform: `translateX(${pull}px)` }}>
              <p className="remote-where"><b>{at + 1}</b><i>/{steps.length}</i> {scene.title}</p>
              <p className="remote-say" aria-live="polite">{scene.beats[step.beat].script}</p>
            </div>
            <div className="remote-keys">
              <button type="button" aria-disabled={at === 0} onClick={() => go(-1)}>Back</button>
              <button type="button" onClick={() => go(1)}>{at === last ? 'Again' : 'Next'}</button>
            </div>
          </div>
        </PhoneFrame>
      </div><p className="quiet">Press Next, or swipe.</p></div>
    </div>
  );
};
