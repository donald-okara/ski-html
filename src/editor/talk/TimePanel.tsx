import React, { useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Field, IconButton } from '../controls';
import { clock, typedTime, type TimePlan } from './time';

const TimeBox: React.FC<{ label: string; value: number | undefined; placeholder: string; by: number; from: number; tick: number; write: (seconds: number | null, key?: string) => void }> = ({ label, value, placeholder, by, from, tick, write }) => {
  const start = value ?? from;
  return (
    <div className="ski-time-box" role="group" aria-label={label}>
      <Field
        label={label} hint="min:sec" value={value === undefined ? '' : clock(value)} placeholder={placeholder} tick={tick}
        write={(words) => {
          const seconds = typedTime(words);
          if (seconds !== undefined) write(seconds, label);
        }}
      />
      <IconButton name={`${label}: less`} title={`${clock(by)} less`} disabled={start <= by} onClick={() => write(Math.max(by, (Math.ceil(start / by) - 1) * by))}><Minus /></IconButton>
      <IconButton name={`${label}: more`} title={`${clock(by)} more`} onClick={() => write((Math.floor(start / by) + 1) * by)}><Plus /></IconButton>
    </div>
  );
};

interface Props {
  plan: TimePlan;
  total: number | undefined;
  own: number | undefined;
  at: number;
  tick: number;
  setTotal: (seconds: number | null, key?: string) => void;
  setOwn: (seconds: number | null, key?: string) => void;
  onGo: (slide: number) => void;
}

/** The time for each slide, against the time there is. */
export const TimePanel: React.FC<Props> = ({ plan, total, own, at, tick, setTotal, setOwn, onGo }) => {
  const { named, sharing, over } = plan;
  const longest = Math.max(1, ...plan.slides.map((seconds) => seconds ?? 0));
  const share = plan.slides[at];
  const bars = useRef<HTMLOListElement>(null);
  useEffect(() => {
    // Only this list moves, never the panel around it.
    const [box, bar] = [bars.current, bars.current?.children[at] as HTMLElement | undefined];
    if (box && bar) box.scrollTop = bar.offsetTop - box.offsetTop - box.clientHeight / 2 + bar.clientHeight / 2;
  }, [at, plan.slides.length]);
  return (
    <section className="ski-time" aria-label="Time">
      <h2>Time</h2>
      <TimeBox label="Whole talk" value={total} placeholder="not set" by={60} from={600} tick={tick} write={setTotal} />
      <p role="status" className={over !== null && over > 0 ? 'ski-warning' : 'ski-quiet'}>
        {over === null ? (named ? `The slides add up to ${clock(named)}.` : 'Set a length and Ski shares it between the slides.')
          : over > 0 ? `${clock(over)} over. Trim a slide or make the talk longer.`
            : sharing ? `${sharing === 1 ? 'One slide has' : `${sharing} slides share`} the ${clock(-over)} that is left.`
              : over < 0 ? `${clock(-over)} to spare.` : 'Exactly on time.'}
      </p>
      <TimeBox label="This slide" value={own} placeholder={share === null ? 'not set' : `${clock(share)} shared`} by={15} from={share ?? 60} tick={tick} write={setOwn} />
      {/* The list of slides says the same to a screen reader, with a button each. */}
      <ol ref={bars} className="ski-time-bars" aria-hidden="true">
        {plan.slides.map((seconds, i) => (
          <li key={i} data-current={i === at || undefined} onClick={() => onGo(i)}>
            <span>{i + 1}</span><i><b style={{ width: `${((seconds ?? 0) / longest) * 100}%` }} /></i><small>{seconds === null ? '–' : clock(seconds)}</small>
          </li>
        ))}
      </ol>
    </section>
  );
};
