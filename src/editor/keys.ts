import type { Shortcut } from '../talk/keys';

// Every key in the editor. The manual lists them from here.

export type EditorAction = 'undo' | 'redo' | 'save' | 'present' | 'nextSlide' | 'previousSlide' | 'help' | 'moveUp' | 'moveDown' | 'removeSlide' | 'editTitle';

export interface EditorKey extends Pick<Shortcut, 'does'> {
  actions: EditorAction[];
  /** One entry for each way to press it. "Mod" is Cmd on a Mac and Ctrl elsewhere. */
  keys: string[];
  /** Only when the list of slides has the keyboard. */
  inList?: boolean;
}

export const EDITOR_KEYS: EditorKey[] = [
  { actions: ['undo'], keys: ['Mod Z'], does: 'Undo' },
  { actions: ['redo'], keys: ['Mod Shift Z', 'Mod Y'], does: 'Redo' },
  { actions: ['save'], keys: ['Mod S'], does: 'Save now. Ski also saves by itself' },
  { actions: ['present'], keys: ['Mod Enter'], does: 'Present from this slide' },
  { actions: ['nextSlide', 'previousSlide'], keys: ['PageDown', 'PageUp'], does: 'Next slide, slide before' },
  { actions: ['help'], keys: ['?'], does: 'Open or close the manual, when you aren’t typing' },
  { actions: ['nextSlide', 'previousSlide'], keys: ['ArrowDown', 'ArrowUp'], does: 'Next slide, slide before', inList: true },
  { actions: ['moveDown', 'moveUp'], keys: ['Alt ArrowDown', 'Alt ArrowUp'], does: 'Move the slide down or up', inList: true },
  { actions: ['editTitle'], keys: ['Enter'], does: 'Write in the slide', inList: true },
  { actions: ['removeSlide'], keys: ['Delete', 'Backspace'], does: 'Delete the slide. Undo brings it back', inList: true },
];

interface Press {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** What a key press asks for, or null. */
export const actionFor = (press: Press, where: { typing: boolean; inList: boolean }): EditorAction | null => {
  const mod = press.metaKey || press.ctrlKey;
  for (const { keys, actions, inList = false } of EDITOR_KEYS) {
    if (inList && !where.inList) continue;
    for (const [i, written] of keys.entries()) {
      const parts = written.split(' ');
      const key = parts.at(-1)!;
      if (key.length === 1 && !parts.includes('Mod') && where.typing) continue;
      if (press.key.toLowerCase() !== key.toLowerCase()) continue;
      if (parts.includes('Mod') !== mod || parts.includes('Alt') !== press.altKey) continue;
      // "?" needs Shift on most keyboards, so only letters and named keys care.
      if (key !== '?' && parts.includes('Shift') !== press.shiftKey) continue;
      return actions[Math.min(i, actions.length - 1)];
    }
  }
  return null;
};
