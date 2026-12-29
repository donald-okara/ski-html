import React from 'react';
import type { Cues } from '../../format';
import { Choice, Field } from '../controls';

// One word that a theme or a character adds, as a list or a box.

/** The choice that means the same as what was written, however it was written. */
const matching = (cues: Cues, word: string, written: string | undefined) => {
  if (written === undefined) return undefined;
  const cue = cues[word];
  const { value, problem } = cue.read(written);
  return problem ? undefined : cue.options?.find((option) => cue.read(option.value).value === value)?.value;
};
export const CueChoice: React.FC<{ cues: Cues; word: string; label: string; written: string | undefined; usual: string; onChoose: (value: string | null) => void }> = ({ cues, word, label, written, usual, onChoose }) => {
  const { options } = cues[word];
  if (!options) return <Field label={label} className="ski-short" value={written ?? ''} placeholder={usual} tick={0} write={(words) => onChoose(words.trim() || null)} />;
  const value = matching(cues, word, written);
  const odd = written !== undefined && value === undefined;
  return (
    <Choice
      label={label} value={odd ? '?' : value ?? ''} onChoose={(next) => next !== '?' && onChoose(next || null)}
      options={[{ value: '', label: usual }, ...(odd ? [{ value: '?', label: `${written || '(nothing)'} (not known)` }] : []), ...options]}
    />
  );
};
/** What a value is called in the list. */
export const nameFor = (cues: Cues, word: string, value: string | null | undefined) =>
  value === undefined ? '' : cues[word].options?.find((option) => cues[word].read(option.value).value === value)?.label ?? value ?? 'none';
/** The first choice for a step: leave it as it was. */
export const asBefore = (cues: Cues, word: string, written: string | undefined, value: string | null | undefined) => (written === undefined ? `As before: ${nameFor(cues, word, value)}` : 'As before');
