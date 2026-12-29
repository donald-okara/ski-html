import type React from 'react';
import type { DemoRegistry } from '../context';
import type { EditorApi, EditorData } from './api';
import type { Room } from './layout';
import type { Look } from './look';
import { TalkView } from './talk/TalkView';

/** What the editor gives to whichever view is open. The text is the only thing being edited. */
export interface ViewProps {
  text: string;
  /** Changes with the same `key`, close together, are undone as one. Leave it out for a change that stands alone. */
  change: (text: string, key?: string) => void;
  /** Goes up when the text changed in another way than typing, so boxes show it again. */
  tick: number;
  /** Goes up after undo and redo, so the view can go to what changed. */
  jump: number;
  /** Saves now. False when it couldn't. */
  flush: () => Promise<boolean>;
  /** The view puts a way to add an example from the manual here. It answers with what it did. */
  adds: React.RefObject<((example: string, where: 'slide' | 'things') => string) | null>;
  look: Look;
  /** How much room there is. The same view has to work in all of it. */
  room: Room;
  /** A place at the top for the view's own buttons, when there is no room for them beside the work. */
  corner: HTMLElement | null;
  onHelp: () => void;
  data: EditorData;
  api: EditorApi;
  demos: DemoRegistry;
}

/**
 * One file, several ways to work on it. A view for videos would be added here,
 * in a folder beside `talk/`. The editor shows a switch once there are two.
 */
export const VIEWS: { id: string; name: string; View: React.FC<ViewProps> }[] = [{ id: 'talk', name: 'Talk', View: TalkView }];
