import type { Cues } from '../../format';
import { SHORTCUTS, type TalkWindow } from '../../talk/keys';
import { LANGUAGES } from '../../format/code/languages.mjs';
import { CHARTS, FRAMES, TRANSITIONS, VERSIONS } from '../choices';
import { EDITOR_KEYS } from '../keys';

// The parts of the manual that come from the product itself, so a new key,
// chart or theme word shows up without anyone writing it down twice.

export interface Row {
  /** Key presses, or what to write. */
  keys?: string[];
  code?: string;
  name?: string;
  says: string;
}

/** What each `::` line does. Every one the parser knows must be here. */
export const COMMANDS: Record<string, { write: string; says: string }> = {
  scene: { write: ':: scene Title', says: 'Starts a slide' },
  beat: { write: ':: beat', says: 'Starts a step. What follows shows on the next press' },
  say: { write: ':: say', says: 'Starts your notes for this step' },
  demo: { write: ':: demo name', says: 'Shows a demo. Add live or still after the name for that version, and a phone such as iphone-17, or no-frame' },
  qr: { write: ':: qr address', says: 'Shows a QR code' },
  time: { write: ':: time 20', says: 'Above the first slide, how long the talk is. In a slide, how long that slide takes' },
  theme: { write: ':: theme name', says: 'Above the first slide, how every slide looks' },
  character: { write: ':: character sunguch', says: 'Above the first slide, who the mascot usually is. In a slide, who it is there. Add left or right for the side, and a comma between two names' },
  mascot: { write: ':: mascot off', says: 'In a slide, on or off for that slide. Above the first slide, what every other slide does' },
  hide: { write: ':: hide mascots', says: 'Above the first slide, hides them on every slide and keeps your choices' },
  transition: { write: ':: transition fade', says: 'How a slide comes in: none, fade, slide or morph. Above the first slide, for every slide. In a slide, for that one' },
  line: { write: ':: line Hello', says: 'What the mascot says in this step. With two, start with a name, like :: line sunguch: Hello' },
};

const NAMES: Record<string, string> = { ArrowDown: '↓', ArrowUp: '↑', PageDown: 'Page Down', PageUp: 'Page Up' };
/** "Mod Shift Z" as it is on this computer. */
const press = (written: string, mac: boolean) => written.split(' ').map((key) => (key === 'Mod' ? (mac ? 'Cmd' : 'Ctrl') : NAMES[key] ?? key)).join(' ');
const talkKeys = (window?: TalkWindow): Row[] => SHORTCUTS.filter((one) => one.window === window).map(({ keys, does, swipe }) => ({ keys, says: `${does}${swipe ? `. On a touch screen, swipe ${swipe}` : ''}` }));

/** The rows of a list the manual asks for, or undefined when there is no such list. */
export const listFor = (name: string, { cues = {}, mac = false }: { cues?: Cues; mac?: boolean } = {}): Row[] | undefined => {
  switch (name) {
    case 'commands': return Object.values(COMMANDS).map(({ write, says }) => ({ code: write, says }));
    case 'languages': return LANGUAGES.map(({ id, name, also }) => ({ name, code: id, says: also.length ? `Also ${also.join(', ')}` : '' }));
    case 'charts': return CHARTS.map(({ label, says }) => ({ name: label, says }));
    case 'demos': return VERSIONS.map(({ label, says }) => ({ name: label, says }));
    case 'transitions': return TRANSITIONS.map(({ label, says }) => ({ name: label, says }));
    case 'phones': return FRAMES.map(({ value, label }) => ({ name: label, code: value, says: '' }));
    case 'editor keys': return EDITOR_KEYS.map(({ keys, does, inList }) => ({ keys: keys.map((key) => press(key, mac)), says: `${does}${inList ? '. In the list of slides' : ''}` }));
    case 'talk keys': return talkKeys();
    case 'presenter keys': return talkKeys('presenter');
    case 'audience keys': return talkKeys('slides');
    case 'theme words': return Object.entries(cues).map(([word, { label, options, lasts }]) => ({
      name: label ?? word, code: `:: ${word} ${options?.[0]?.value ?? '…'}`,
      says: `${options ? `${options.map((option) => option.label).join(', ')}. ` : ''}${lasts === 'deck' ? 'It stays until you change it.' : 'It goes back to normal on the next slide.'}`,
    }));
  }
};
/** What to say when a list has nothing in it. */
export const EMPTY: Record<string, string> = { 'theme words': 'This theme adds none.' };
