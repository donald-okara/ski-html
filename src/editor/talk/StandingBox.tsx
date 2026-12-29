import React, { useEffect, useState } from 'react';
import { PersonStanding, Trash2, UserPlus } from 'lucide-react';
import { hidesAll, showsOf, withHidden, withShows, type Beat, type Standing, type Words } from '../../format';
import type { CharacterChoice } from '../../theme';
import { characterChoice, chooseCharacter } from '../character';
import { Choice, Field, IconButton, Pick } from '../controls';
import { lineOf, placePeople, standingOn, wordOf, writeLine } from '../standing';
import type { Edits } from '../text/edits';
import type { Slide } from '../text/outline';
import type { Cast } from '../../format';
import { asBefore, CueChoice } from './CueChoice';

const other = (side: Standing['side']): Standing['side'] => (side === 'left' ? 'right' : 'left');
const SIDES = [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }];

interface BoxProps {
  text: string;
  change: (text: string, key?: string) => void;
  edit: Edits;
  words: Words;
  people: CharacterChoice[];
  slide: Slide;
  at: { slide: number; step: number };
  /** The step as the parser made it. */
  beat?: Beat;
  /** Does anyone really show on this slide? */
  seen: boolean;
  /** How far the letters of the line shrank. 0 when its end is cut off. */
  lineFit: number;
  tick: number;
}

/** Who stands on this slide, what they do in this step, and what they say. */
export const StandingBox: React.FC<BoxProps> = ({ text, change, edit, words, people, slide, at, beat, seen, lineFit, tick }) => {
  const { asks, talk, hidden, on, people: here } = standingOn(text, slide, words);
  const line = lineOf(slide, at.step, here, words);
  /** Who will speak, chosen before there are any words. */
  const [chosen, choose] = useState<string>();
  const place = `${at.slide}-${at.step}`;
  useEffect(() => choose(undefined), [place]);
  const who = line.text ? line.who : here.find(({ id }) => id === chosen)?.id ?? line.who;
  const step = slide.steps[at.step];
  const nameOf = (id: string) => people.find((one) => one.id === id)?.name ?? id;
  const put = (next: Standing[]) => change(placePeople(edit, text, at.slide, next, words));
  const free = people.filter((one) => !here.some(({ id }) => id === one.id));
  const say = (next: { who?: string; text: string }) => change(writeLine(edit, text, at.slide, at.step, next, here, words), `line-${place}`);
  return (
    <section className="ski-card-edit ski-standing" aria-label="Mascot">
      <header>
        <PersonStanding /><b>Mascot</b><small>this slide</small><span className="ski-space" />
        <Pick
          label="Mascot on this slide" value={asks ?? ''}
          options={[{ value: '', label: `Same as talk (${talk ? 'on' : 'off'})` }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
          onChoose={(next) => change(edit.setSlideCue(text, at.slide, 'mascot', next || null))}
        />
      </header>
      {hidden && (
        <p className="ski-standing-hidden" role="status">
          All mascots are hidden, so none shows here. <button type="button" onClick={() => change(withHidden(text, false))}>Show them again</button>
        </p>
      )}
      {on && !hidden && (
        <>
          {here.map((one, i) => (
            <div className="ski-standing-one" key={one.id}>
              {people.length > 1 ? (
                <Choice
                  label={here.length > 1 ? `Mascot ${i + 1}` : 'Who'} hideLabel value={one.id} options={[...(here.length > 1 ? [one, ...free] : people)].map(({ id }) => ({ value: id, label: nameOf(id) }))}
                  onChoose={(id) => put(here.map((was) => (was === one ? { ...was, id } : was)))}
                />
              ) : <b>{nameOf(one.id)}</b>}
              <Pick
                label={`Side for ${nameOf(one.id)}`} value={one.side} options={SIDES}
                onChoose={(side) => side !== one.side && put(here.map((was) => ({ ...was, side: other(was.side) })))}
              />
              <span className="ski-space" />
              {here.length > 1 && <IconButton name={`Take ${nameOf(one.id)} off this slide`} onClick={() => put(here.filter((was) => was !== one).map((was) => ({ ...was, side: 'right' })))}><Trash2 /></IconButton>}
            </div>
          ))}
          {here.length < 2 && free.length > 0 && (
            <div>
              <button type="button" className="ski-button" onClick={() => put(here.length ? [...here, { id: free[0].id, side: other(here[0].side) }] : [{ id: free[0].id, side: 'right' }])}>
                <UserPlus />{here.length ? 'Second mascot' : 'Choose a mascot'}
              </button>
            </div>
          )}
          {here.length > 0 && (
            <div className="ski-standing-step" role="group" aria-label={`Step ${at.step + 1}`}>
              <h3>Step {at.step + 1}</h3>
              {here.map(({ id }) => {
                const cues = words.characters?.find((one) => one.id === id)?.cues ?? {};
                const now = beat?.each?.[id] ?? (beat && here[0].id === id ? beat.cues : undefined);
                return Object.keys(cues).length > 0 && (
                  <div className="ski-standing-words" key={id} role="group" aria-label={nameOf(id)}>
                    {here.length > 1 && <b>{nameOf(id)}</b>}
                    {Object.entries(cues).map(([word, cue]) => {
                      const own = wordOf(word, id, here, words);
                      const written = own.read(step);
                      return (
                        <CueChoice
                          key={word} cues={cues} word={word} label={`${cue.label ?? word}${cue.lasts === 'deck' ? ' from here' : ''}`} written={written} usual={asBefore(cues, word, written, now?.[word])}
                          onChoose={(value) => change(own.write(edit, text, at.slide, at.step, value))}
                        />
                      );
                    })}
                  </div>
                );
              })}
              <div className="ski-standing-line">
                {here.length > 1 && (
                  <Choice
                    label="Speaking" value={who ?? ''} options={here.map(({ id }) => ({ value: id, label: nameOf(id) }))}
                    onChoose={(id) => (line.text ? say({ who: id, text: line.text }) : choose(id))}
                  />
                )}
                <Field key={place} label="Line" hint="the audience sees it in a speech bubble" placeholder="Nobody speaks" value={line.text} tick={tick} write={(next) => say({ who, text: next })} />
              </div>
              {line.text !== '' && lineFit < 0.75 && (
                <p className="ski-warning" role="status">
                  {lineFit === 0 ? 'This line is too long, so its end is cut off. Make it shorter, or carry on in a new step.' : `This line is long, so its letters shrank to ${Math.round(lineFit * 100)}%. Two steps may read better.`}
                </p>
              )}
              {!seen && beat && <p className="ski-warning">The pose is Hidden, so nobody shows.</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
};

/** The same for the whole talk: who it usually is, and whether they show. */
export const TalkStanding: React.FC<{ text: string; change: (text: string) => void; words: Words; people: CharacterChoice[]; cast: Cast }> = ({ text, change, words, people, cast }) => (
  <section className="ski-talk-words-panel">
    <h2>Mascots <small>the whole talk</small></h2>
    {(people.length > 1 || (cast.id === undefined && people.length > 0)) && <Choice label="Usually" {...characterChoice(cast, people)} onChoose={(who) => { if (who !== '?') change(chooseCharacter(text, who, words)); }} />}
    <div className="ski-choice">
      <span aria-hidden="true"><b>Show on slides</b></span>
      <Pick label="Show on slides" value={showsOf(text) ?? true ? 'on' : 'off'} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} onChoose={(on) => change(withShows(text, on === 'on'))} />
    </div>
    <small>Slides you set by hand keep their own choice.</small>
    <label className="ski-check"><input type="checkbox" checked={hidesAll(text)} onChange={(e) => change(withHidden(text, e.target.checked))} />Hide all mascots</label>
    {hidesAll(text) && <small>Hidden on every slide. Your choices are kept.</small>}
  </section>
);
