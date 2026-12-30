import React from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { transitionOf } from '../../format';
import { TRANSITIONS } from '../choices';
import { Choice } from '../controls';
import type { Slide } from '../text/outline';
import { chooseTalkTransition, slideTransition, talkTransition } from '../transition';

const nameOf = (value: string) => TRANSITIONS.find((one) => one.value === value)?.label ?? 'None';
/** A word nobody knows stays in the list until something else is chosen. */
const odd = (value: string) => (value === '?' ? [{ value: '?', label: 'Not known' }] : []);

/** How one slide comes in. Nothing comes before the first slide, so there it only shows if the text has it. */
export const SlideTransition: React.FC<{ text: string; slide: Slide; first: boolean; onChoose: (name: string) => void }> = ({ text, slide, first, onChoose }) => {
  const value = slideTransition(slide);
  if (first && !value) return null;
  const usual = nameOf(talkTransition(text));
  const says = TRANSITIONS.find((one) => one.value === (value || talkTransition(text)))?.says;
  return (
    <section className="ski-card-edit ski-coming" aria-label="Transition">
      <header>
        <ArrowRightLeft /><b>Transition</b><small>into this slide</small><span className="ski-space" />
        <Choice label="Transition into this slide" hideLabel value={value} options={[...odd(value), { value: '', label: `Same as talk (${usual.toLowerCase()})` }, ...TRANSITIONS]} onChoose={(name) => name !== '?' && onChoose(name)} />
      </header>
      {says && <small>{says}</small>}
    </section>
  );
};

/** The same for every slide that doesn't choose. */
export const TalkTransition: React.FC<{ text: string; change: (text: string) => void }> = ({ text, change }) => {
  const value = talkTransition(text);
  return (
    <>
      <Choice label="Transition" value={value} options={[...odd(value), ...TRANSITIONS]} onChoose={(name) => name !== '?' && change(chooseTalkTransition(text, name))} />
      {value === '?' && <small>“{transitionOf(text)}” isn’t a transition, so slides change at once.</small>}
    </>
  );
};
