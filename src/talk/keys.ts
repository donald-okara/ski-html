// Keys during a talk. A clicker has to work before anything else, so the keys
// clickers send (page, arrow, full stop, B, F5 and Esc) are never used for more.

export type TalkWindow = 'presenter' | 'slides';
export type Action =
  | 'next' | 'previous' | 'first' | 'last' | 'blank' | 'dismiss' | 'fullscreen' | 'openPresenter' | 'theme' | 'toolbar'
  | 'contents' | 'shortcuts' | 'previews' | 'notes' | 'flashcards' | 'board' | 'undo' | 'swapDemo'
  | 'timer' | 'longer' | 'shorter' | 'zoomIn' | 'zoomOut' | 'zoomReset';

export type Press = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

const ALWAYS: Record<string, Action> = { pagedown: 'next', pageup: 'previous', escape: 'dismiss', f5: 'fullscreen' };
const BOTH: Record<string, Action> = {
  arrowright: 'next', arrowdown: 'next', ' ': 'next', enter: 'next',
  arrowleft: 'previous', arrowup: 'previous', backspace: 'previous',
  home: 'first', end: 'last', '.': 'blank', b: 'blank', w: 'board', d: 'theme', l: 'swapDemo', ']': 'longer', '[': 'shorter',
};
const ONLY: Record<TalkWindow, Record<string, Action>> = {
  presenter: { t: 'contents', c: 'shortcuts', h: 'previews', n: 'notes', f: 'flashcards', s: 'timer' },
  slides: { f: 'fullscreen', m: 'toolbar', p: 'openPresenter' },
};
const ZOOM: Record<string, Action> = { '=': 'zoomIn', '+': 'zoomIn', '-': 'zoomOut', _: 'zoomOut', '0': 'zoomReset' };

/** What a key does in this window, or null to leave it alone. */
export const talkKey = (e: Press, window: TalkWindow, typing = false): Action | null => {
  const key = e.key.toLowerCase();
  // Some keyboards need Ctrl and Alt to write a bracket.
  const bracket = (key === '[' || key === ']') && e.altKey;
  if ((e.metaKey || e.ctrlKey) && !bracket) {
    if (e.altKey) return null;
    return ZOOM[key] ?? (key === 'z' && !typing ? 'undo' : null);
  }
  if (e.altKey && !bracket) return null;
  if (Object.hasOwn(ALWAYS, key)) return ALWAYS[key];
  if (typing) return null;
  return BOTH[key] ?? ONLY[window][key] ?? null;
};

export interface Shortcut {
  keys: string[];
  does: string;
  swipe?: string;
  /** Only in that window. Both, when left out. */
  window?: TalkWindow;
  actions: Action[];
}

/** The guide on C, in the order it shows. */
export const SHORTCUTS: Shortcut[] = [
  { keys: ['→', '↓', 'Space', 'Enter', 'Page Down'], does: 'Next', swipe: '←', actions: ['next'] },
  { keys: ['←', '↑', 'Backspace', 'Page Up'], does: 'Back', swipe: '→', actions: ['previous'] },
  { keys: ['Home', 'End'], does: 'First or last step', actions: ['first', 'last'] },
  { keys: ['T'], does: 'Contents', window: 'presenter', actions: ['contents'] },
  { keys: ['N'], does: 'Notes', window: 'presenter', actions: ['notes'] },
  { keys: ['F'], does: 'Flashcards', window: 'presenter', actions: ['flashcards'] },
  { keys: ['H'], does: 'Slides before and after', swipe: '↑', window: 'presenter', actions: ['previews'] },
  { keys: ['C'], does: 'This guide', window: 'presenter', actions: ['shortcuts'] },
  { keys: ['S'], does: 'Start or pause the timer', window: 'presenter', actions: ['timer'] },
  { keys: [']', '['], does: 'One minute more or less', actions: ['longer', 'shorter'] },
  { keys: ['W'], does: 'Whiteboard, on both windows', actions: ['board', 'undo'] },
  { keys: ['B', '.'], does: 'Blank screen for the audience', actions: ['blank'] },
  { keys: ['Ctrl or Cmd with +', '−', '0'], does: 'Bigger, smaller or normal text on the slides', actions: ['zoomIn', 'zoomOut', 'zoomReset'] },
  { keys: ['L'], does: 'Swap a demo between live and clip', actions: ['swapDemo'] },
  { keys: ['D'], does: 'Light or dark, for the window you press it in. Yours starts dark and the slides light', actions: ['theme'] },
  { keys: ['Esc'], does: 'Close what is open. Leave a live demo', actions: ['dismiss'] },
  { keys: ['F', 'F5'], does: 'Full screen', window: 'slides', actions: ['fullscreen'] },
  { keys: ['M'], does: 'Toolbar', swipe: '↓', window: 'slides', actions: ['toolbar'] },
  { keys: ['P'], does: 'Open this window again', window: 'slides', actions: ['openPresenter'] },
];
