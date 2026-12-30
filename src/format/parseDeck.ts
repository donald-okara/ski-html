import { castOf, either, readCast, swapWords, type Words } from './characters';
import { commandsWith, FENCE, fenceEnd, knownCommand, plainNote, readTime, UNKNOWN } from './lineRules';
import { parseChart } from './parseChart';
import { hidesAll, readTransition, showsOf, TRANSITIONS, transitionOf } from './settings.mjs';
import { readDemo } from './demoLine.mjs';
import { type Beat, type Block, type Cues, type CueValues, type ParsedDeck, type Problem, type Scene, type Standing } from './types';

// Turns the text of a deck into scenes and beats. The format is Markdown
// plus lines that start with "::" (see REFERENCE.md). A theme can add words of
// its own, called cues.
//
// Two rules matter most here: it never throws, and when in doubt it keeps the
// speaker script out of what readers see.

const editDistance = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
};

const closest = (word: string, commands: string[]): string | undefined =>
  commands.map((c) => ({ c, d: editDistance(word.toLowerCase(), c) }))
    .filter(({ d }) => d <= 2)
    .sort((a, b) => a.d - b.d)[0]?.c;

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** `cues` are the words the theme adds. Without them, a line like ":: pose wave" is explained and skipped. */
export interface ParseOptions extends Words {
  /** Names of the demos that exist, so the editor can flag a wrong one. */
  demos?: string[];
}

export const parseDeck = (source: string, options: ParseOptions = {}): ParsedDeck => {
  const { themes = [], characters = [] } = options;
  const { asked, theme, cues, chosen, usual, people: talkCast } = castOf(source, options);
  const commands = commandsWith(cues);
  // Words that only another look or character knows stay in the text, ready for a switch back.
  const elsewhere = [...themes, ...characters].flatMap((other) => [...Object.keys(other.cues ?? {}), ...(other.words ?? [])]).filter((word) => !commands.includes(word));
  const KNOWN = knownCommand([...commands, ...elsewhere]);

  const lines = (source ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const problems: Problem[] = [];
  const scenes: Scene[] = [];
  let isPresentation = false;
  let time: { seconds: number; line: number } | undefined;
  let character: string | false | undefined;

  // -------------------------------------------------- Who stands where

  const shows = showsOf(source);
  const hidden = hidesAll(source);
  const usually = readTransition(transitionOf(source) ?? '');
  const ids = characters.map(({ id }) => id);
  const wordsOf = (id?: string): Cues => characters.find((one) => one.id === id)?.cues ?? {};
  const main = chosen?.id ?? usual;
  /** Only a side or a second person is news. A name alone is `character`. */
  const talkStanding = talkCast.length > 1 || talkCast[0]?.side === 'left' ? talkCast : undefined;
  const people = new Set(talkStanding?.slice(1).map(({ id }) => id));

  /** The `:: character`, `:: mascot` and `:: transition` lines of the scene that starts at `from`. They count for all of it. */
  const slideSettings = (from: number) => {
    let cast: Standing[] | undefined;
    let on: boolean | undefined;
    let comes: string | undefined;
    for (let i = from; i < lines.length; i++) {
      const fence = lines[i].match(FENCE);
      if (fence) {
        i = fenceEnd(lines, i, fence[1]);
        continue;
      }
      const [, word, rest = ''] = lines[i].match(KNOWN) ?? [];
      const command = word?.toLowerCase();
      const says = rest.trim().toLowerCase();
      if (command === 'scene' || command === 'beat') break;
      if (command === 'mascot' && (says === 'on' || says === 'off')) on = says === 'on';
      if (command === 'transition' && says) comes = says;
      if (command === 'character') {
        const read = readCast(says, ids).people;
        if (read.length) cast = read;
      }
    }
    return { cast, on, comes };
  };

  /** The ids of whoever is on this slide, or would be if they showed. The first one's words need no name. */
  let here: (string | undefined)[] = [];
  /** The words that work on this slide without a name. */
  let words = cues;
  /** What each word says now, for the theme (under "") and for every character. */
  const values: Record<string, CueValues> = {};
  const own = (who: string | undefined): Cues => {
    if (who === '') return Object.fromEntries(Object.entries(cues).filter(([word]) => !Object.hasOwn(wordsOf(main), word)));
    return who === main && who !== undefined ? Object.fromEntries(Object.keys(wordsOf(main)).filter((word) => Object.hasOwn(cues, word)).map((word) => [word, cues[word]])) : wordsOf(who);
  };
  const everyone = ['', ...ids];
  for (const who of everyone) values[who] = Object.fromEntries(Object.entries(own(who)).map(([word, cue]) => [word, cue.start]));

  const arrive = (target: Scene, from: number | null) => {
    const { cast, on, comes } = from === null ? { cast: undefined, on: undefined, comes: undefined } : slideSettings(from);
    const standing = cast ?? talkStanding;
    here = standing ? standing.map(({ id }) => id) : [main];
    words = here[0] === main ? cues : swapWords(cues, wordsOf(main), wordsOf(here[0]));
    for (const { id } of cast ?? []) people.add(id);
    if (hidden || !(on ?? shows ?? true)) target.standing = [];
    else if (standing) target.standing = standing;
    // A word nobody knows is no transition, not the one of the talk.
    const transition = comes === undefined ? usually : readTransition(comes);
    if (transition && transition !== 'none') target.transition = transition;
  };
  /** Gives a beat the values as they are now. */
  const dress = (target: Beat) => {
    const now = { ...values[''], ...(here[0] !== undefined && values[here[0]]) };
    target.cues = Object.fromEntries(Object.keys(words).map((word) => [word, now[word]]));
    if (scene.standing?.length) target.each = Object.fromEntries(scene.standing.map(({ id }) => [id, { ...values[id] }]));
    return target;
  };
  const newBeat = (line: number, newScene: boolean): Beat => {
    if (newScene) for (const who of everyone) for (const [word, cue] of Object.entries(own(who))) if (cue.lasts === 'scene') values[who][word] = cue.start;
    return dress({ cues: {}, blocks: [], script: '', line });
  };

  let scene: Scene = { title: '', slug: '', beats: [], line: 1 };
  arrive(scene, null);
  let beat = newBeat(1, false);
  let prose: string[] = [];
  let script: string[] | null = null;
  let explicitScene = false;
  let cueChanged = false;
  /** The beat that has its line, shown or not. */
  let said: Beat | undefined;

  const report = (index: number, message: string) => problems.push({ line: index + 1, message });

  const flushProse = () => {
    const text = prose.join('\n').replace(/^(\s*\n)+/, '').trimEnd();
    if (text) beat.blocks.push({ kind: 'markdown', text });
    prose = [];
  };

  const endBeat = () => {
    flushProse();
    if (script) beat.script = script.join('\n').trim();
    script = null;
    const isEmpty = beat.blocks.length === 0 && !beat.script && !cueChanged;
    const isTitleCard = scene.beats.length === 0 && Boolean(scene.title);
    if (!isEmpty || isTitleCard) scene.beats.push(beat);
    else if (explicitScene) report(beat.line - 1, 'This step is empty, so it is skipped. Add something to show, or remove the line.');
    cueChanged = false;
  };

  const endScene = () => {
    endBeat();
    if (scene.beats.length > 0) scenes.push(scene);
  };

  const addBlock = (block: Block) => {
    flushProse();
    beat.blocks.push(block);
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const fence = line.match(FENCE);
    if (fence) {
      const [, marker, info] = fence;
      const end = fenceEnd(lines, i, marker);
      if (end === lines.length) {
        report(i, `This code block is never closed. Add a line with ${marker} after it.`);
      }
      const isChart = info.trim().toLowerCase() === 'chart';
      if (isChart && script) {
        report(i, 'This chart is inside the speaker script, so readers will not see it. Move it above ":: say".');
      } else if (isChart) {
        const result = parseChart(lines.slice(i + 1, end).join('\n'));
        if ('chart' in result) {
          addBlock({ kind: 'chart', chart: result.chart });
          if (result.warning) report(i + 1 + result.warning.offset, `Chart: ${result.warning.problem}`);
        } else {
          report(i + 1 + result.offset, `Chart: ${result.problem}`);
          addBlock({ kind: 'broken', what: 'chart', message: result.problem });
        }
      } else {
        (script ?? prose).push(...lines.slice(i, end + 1));
      }
      i = end;
      continue;
    }

    const known = line.match(KNOWN);
    if (!known) {
      const unknown = line.match(UNKNOWN);
      if (unknown) {
        const guess = closest(unknown[1], commands);
        report(
          i,
          `":: ${unknown[1]}" is not a command.${guess ? ` Did you mean ":: ${guess}"?` : ''} You can use ${commands.map((c) => `:: ${c}`).join(', ')}.`
        );
        continue;
      }
      if (script) script.push(plainNote(line));
      else prose.push(line);
      continue;
    }

    const command = known[1].toLowerCase();
    const rest = known[2].trim();

    if (command === 'scene') {
      endScene();
      isPresentation = true;
      explicitScene = true;
      scene = { title: rest, slug: '', beats: [], line: i + 1 };
      arrive(scene, i + 1);
      beat = newBeat(i + 1, true);
    } else if (command === 'beat') {
      endBeat();
      isPresentation = true;
      explicitScene = true;
      beat = newBeat(i + 1, false);
      if (rest) {
        const word = Object.keys(words).find((name) => {
          const { value, problem } = words[name].read(rest);
          return value && !problem;
        });
        report(i, word ? `Put the ${word} on its own line: ":: ${word} ${rest}".` : `"${rest}" is ignored here. Put it on the next line.`);
      }
    } else if (command === 'say') {
      flushProse();
      script ??= [];
      if (rest) script.push(rest);
    } else if (command === 'time') {
      const seconds = readTime(rest);
      if (!seconds) report(i, 'Write the time in minutes, like ":: time 20" or ":: time 2:30".');
      else if (explicitScene) scene.time = seconds;
      else time = { seconds, line: i };
    } else if (command === 'theme') {
      if (explicitScene) report(i, 'One look covers every slide, so put this line above the first scene.');
      else if (!rest) report(i, `Say which theme.${themes.length ? ` Choose ${themes.map(({ id }) => id).join(' or ')}.` : ''}`);
      else if (rest.toLowerCase() !== asked) report(i, 'There is already a theme above, so this one is skipped.');
      else if (!theme) report(i, `There is no theme called "${rest}", so the usual one is used.${themes.length ? ` Choose ${themes.map(({ id }) => id).join(' or ')}.` : ''}`);
    } else if (command === 'character') {
      const who = rest.toLowerCase();
      if (explicitScene) {
        if (scene.beats.length || beat.line !== scene.line) report(i, 'Who stands here is for the whole slide, so put this line above its first ":: beat".');
        else if (who === 'off') report(i, 'To leave the mascot out of this slide, write ":: mascot off". For every slide, put ":: hide mascots" above the first scene.');
        else {
          const { problem } = readCast(who, ids);
          if (!who || problem) report(i, problem ?? `Say who stands on this slide${ids.length ? `: ${either(ids)}` : ''}.`);
        }
      } else if (!rest) report(i, `Write ":: character off" to leave the character out of every slide${ids.length ? `, or choose ${either(ids)}` : ''}.`);
      else {
        const { people: named, problem } = readCast(who, ids);
        character = who === 'off' ? false : named[0]?.id;
        if (who === 'on' || who === 'off') continue;
        if (character === undefined) {
          report(i, ids.length
            ? `There is no character called "${rest}", so the usual one is used. Choose ${either([...ids, 'off'])}.`
            : 'Write ":: character off" to leave the character out of every slide.');
        } else if (problem) report(i, problem);
      }
    } else if (command === 'mascot') {
      const says = rest.toLowerCase();
      if (explicitScene && (scene.beats.length || beat.line !== scene.line)) report(i, 'This is for the whole slide, so put it above its first ":: beat". To hide the mascot from here on, use ":: pose none".');
      else if (says !== 'on' && says !== 'off') report(i, `Write ":: mascot on" or ":: mascot off".${readCast(says, ids).people.length ? ` To say who it is, write ":: character ${rest}".` : ''}`);
    } else if (command === 'hide') {
      if (!/^mascots?$/i.test(rest)) report(i, 'Write ":: hide mascots", above the first scene, to hide them on every slide.');
      else if (explicitScene) report(i, 'This hides them on every slide, so put it above the first scene. For this slide only, write ":: mascot off".');
    } else if (command === 'transition') {
      const says = rest.toLowerCase();
      if (explicitScene && (scene.beats.length || beat.line !== scene.line)) report(i, 'How a slide comes in is for the whole slide, so put this line above its first ":: beat".');
      else if (!rest) report(i, `Say which transition. Choose ${either([...TRANSITIONS])}.`);
      else if (!readTransition(says)) {
        const guess = closest(says, [...TRANSITIONS]);
        report(i, `There is no transition called "${rest}", so ${explicitScene ? 'this slide' : 'the talk'} has none.${guess ? ` Did you mean "${guess}"?` : ''} Choose ${either([...TRANSITIONS])}.`);
      }
    } else if (command === 'line') {
      // Any known name, so a name that isn't on this slide never ends up among the words.
      const [, name, after] = rest.match(/^([^\s:]+)\s*:\s*(.*)$/) ?? [];
      const named = ids.find((id) => id === name?.toLowerCase());
      const text = named ? after : rest;
      const who = named ?? here[0];
      if (!text) report(i, 'Write what they say, like ":: line Hello".');
      else if (said === beat) report(i, 'One line for each step. Start a new step with ":: beat", so this one shows after it.');
      else if (named && !here.includes(named)) report(i, `"${named}" isn't on this slide, so nobody says this. Add them with ":: character", or take the name out.`);
      else {
        cueChanged = true;
        said = beat;
        if (scene.standing?.length !== 0) beat.says = { ...(who !== undefined && { who }), text };
      }
    } else if (elsewhere.includes(command) && !characters.some((one) => Object.hasOwn(one.cues ?? {}, command))) {
      continue;
    } else if (command === 'qr') {
      if (script) {
        report(i, 'This QR code is inside the speaker script, so nobody will see it. Move it above ":: say".');
      } else if (!rest) {
        report(i, 'Add the address the QR code opens, like ":: qr example.com".');
        addBlock({ kind: 'broken', what: 'qr', message: 'This QR code has no address.' });
      } else {
        addBlock({ kind: 'qr', text: rest });
      }
    } else if (command !== 'demo') {
      // A word of the theme, or of a character: ":: pose fox run" says whose, and without a name it is the first one's.
      const [name, ...more] = rest.split(/\s+/);
      const named = more.length ? ids.find((id) => id === name.toLowerCase() && Object.hasOwn(own(id), command)) : undefined;
      const who = named ?? here.find((id) => Object.hasOwn(own(id), command)) ?? (Object.hasOwn(own(''), command) ? '' : ids.find((id) => Object.hasOwn(own(id), command)));
      if (who === undefined) continue;
      const cue = own(who)[command];
      const present = who === '' || here.includes(who);
      // For someone who isn't here it waits in the text, unless it lasts.
      if (!present && cue.lasts === 'scene') continue;
      const { value, problem } = cue.read(named ? more.join(' ') : rest);
      if (problem && present) report(i, problem);
      if (value === undefined) continue;
      values[who][command] = value;
      if (!present) continue;
      dress(beat);
      // Above the first scene, a cue for the whole deck is a setting, not a step.
      if (explicitScene || cue.lasts === 'scene') cueChanged = true;
    } else {
      const demo = readDemo(rest);
      const { name } = demo;
      if (script) {
        report(i, 'This demo is inside the speaker script, so readers will not see it. Move it above ":: say".');
      } else if (!name) {
        report(i, 'Add the name of the demo, like ":: demo counter".');
        addBlock({ kind: 'broken', what: 'demo', message: 'This demo has no name.' });
      } else {
        if (options.demos && !options.demos.includes(name)) {
          report(
            i,
            `There is no demo called "${name}". ${options.demos.length ? `Available: ${options.demos.join(', ')}.` : 'None are registered yet; ask for one to be built.'}`
          );
        }
        addBlock({ kind: 'demo', ...demo });
      }
    }
  }
  endScene();

  const used = new Set<string>();
  scenes.forEach((s, index) => {
    const base = slugify(s.title) || `scene-${index + 1}`;
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.add(slug);
    s.slug = slug;
  });

  const planned = scenes.reduce((sum, s) => sum + (s.time ?? 0), 0);
  if (time && planned > time.seconds) report(time.line, `The scenes add up to ${clock(planned)}, but the talk is ${clock(time.seconds)}.`);

  problems.sort((a, b) => a.line - b.line);
  return { isPresentation, scenes, ...(time && { time: time.seconds }), ...(theme && { theme: theme.id }), ...(character !== undefined && { character }), ...(shows !== undefined && { shows }), ...(hidden && { hidden }), ...(people.size && { people: [...people] }), problems };
};
