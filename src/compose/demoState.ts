import type { DemoVersion } from '../format/types';

// Which version of a Compose piece is on show, and what happens when one
// breaks. Always in this order: live, then the clip, then the still.

/** `preview` is a thumbnail, such as the presenter window's. */
export type DemoPlace = 'reader' | 'stage' | 'preview';

interface Setting {
  place: DemoPlace;
  /** What the writer put after the name, if anything. */
  show?: DemoVersion;
  small: boolean;
  /** The live build is too big for git, so a site may not have it. */
  liveBuilt: boolean;
}

/** What shows first, and what a reader can press for. */
export const demoStart = ({ place, show, small, liveBuilt }: Setting): { start: DemoVersion; offers: DemoVersion[] } => {
  if (place === 'preview') return { start: 'still', offers: [] };
  if (place === 'stage') return { start: show ?? 'clip', offers: [] };
  if (show === 'still') return { start: 'still', offers: [] };
  return { start: 'still', offers: show === 'clip' || small || !liveBuilt ? ['clip'] : ['live', 'clip'] };
};

export interface DemoState {
  showing: DemoVersion;
  /** Live has been asked for and has not said it is ready. */
  waiting: boolean;
  broken: DemoVersion[];
}

export type DemoEvent =
  | { type: 'ask'; version: DemoVersion }
  | { type: 'ready' }
  | { type: 'failed'; version: 'live' | 'clip' };

const ORDER: DemoVersion[] = ['live', 'clip', 'still'];

const best = (from: DemoVersion, broken: DemoVersion[]) =>
  ORDER.slice(ORDER.indexOf(from)).find((version) => !broken.includes(version)) ?? 'still';

export const demoReducer = (state: DemoState, event: DemoEvent): DemoState => {
  if (event.type === 'ask') {
    const version = best(event.version, state.broken);
    // Live waits behind whatever is on show now.
    return version === 'live' ? { ...state, waiting: state.showing !== 'live' } : { ...state, showing: version, waiting: false };
  }
  if (event.type === 'ready') return state.waiting ? { ...state, showing: 'live', waiting: false } : state;

  const broken = state.broken.includes(event.version) ? state.broken : [...state.broken, event.version];
  const inUse = state.showing === event.version || (event.version === 'live' && state.waiting);
  return inUse ? { showing: best(event.version, broken), waiting: false, broken } : { ...state, broken };
};

export type DemoMessage = { type: 'ready' } | { type: 'failed'; reason: string } | { type: 'key'; key: 'Escape' | 'PageUp' | 'PageDown' };

/** Reads a message from the live page (the exporter's bridge.js). null for anything else. */
export const readMessage = (data: unknown): DemoMessage | null => {
  if (typeof data !== 'object' || data === null || (data as { ski?: unknown }).ski !== 1) return null;
  const { type, key, reason } = data as Record<string, unknown>;
  if (type === 'ready') return { type };
  if (type === 'failed') return { type, reason: String(reason ?? '') };
  if (type === 'key' && (key === 'Escape' || key === 'PageUp' || key === 'PageDown')) return { type, key };
  return null;
};
