// Keeps the file on the disk the same as the text on the screen, and never
// writes over a version it has not seen.

export interface Disk {
  /** null when the file is gone. */
  text: string | null;
  version: string | null;
}
export interface Draft {
  text: string;
  /** The version on the disk that it started from. */
  base: string | null;
}

/** The server didn't answer. */
export class Unreachable extends Error {}

export interface SaveApi {
  /** Leaves the text out when the version is still the one given. */
  read: (version: string | null) => Promise<Partial<Disk> & { version: string | null }>;
  save: (text: string, base: string | null) => Promise<{ ok: true; version: string } | ({ ok: false } & Disk)>;
}

export type Status = 'saved' | 'saving' | 'offline' | 'conflict' | 'gone' | 'problem';
export interface SaverState {
  status: Status;
  /** The other version, in a conflict. */
  theirs?: string;
  problem?: string;
}

interface Options {
  disk: Disk;
  api: SaveApi;
  /** Where unsaved words survive a crash. */
  drafts: { put: (draft: Draft) => void; clear: () => void };
  onState: (state: SaverState) => void;
  /** The file changed on the disk, and its text should be shown. */
  onText: (text: string) => void;
  /** How long to wait for more typing. */
  wait?: number;
}

export const makeSaver = ({ disk, api, drafts, onState, onText, wait = 500 }: Options) => {
  let saved: Disk = disk;
  let text = disk.text ?? '';
  let state: SaverState = { status: 'saved' };
  /** The disk's version while someone has to choose. */
  let other: Disk | null = null;
  let sent: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy: Promise<boolean> | null = null;

  const tell = (next: SaverState) => {
    if (next.status === state.status && next.theirs === state.theirs && next.problem === state.problem) return;
    state = next;
    onState(next);
  };
  const isSaved = () => text === saved.text;
  const settle = () => {
    if (!isSaved()) return;
    drafts.clear();
    tell({ status: 'saved' });
  };
  /** The disk has something this text didn't start from. */
  const meet = (now: Disk) => {
    if (now.text === text || (now.text !== null && now.text === sent)) {
      saved = now;
      other = null;
      return settle();
    }
    if (now.text !== null && isSaved()) {
      saved = now;
      other = null;
      text = now.text;
      onText(text);
      return settle();
    }
    other = now;
    tell(now.text === null ? { status: 'gone' } : { status: 'conflict', theirs: now.text });
  };
  const failed = (error: unknown) => tell(error instanceof Unreachable ? { status: 'offline' } : { status: 'problem', problem: error instanceof Error ? error.message : String(error) });

  const saveAll = async () => {
    try {
      while (!isSaved() && !other) {
        const sending = text;
        sent = sending;
        const reply = await api.save(sending, saved.version);
        if (reply.ok === true) {
          saved = { text: sending, version: reply.version };
          sent = null;
        }
        else meet({ text: reply.text, version: reply.version });
      }
      settle();
    } catch (error) {
      failed(error);
    }
    return isSaved() && !other;
  };
  /** Saves now. True when the disk has everything. */
  const flush = async (): Promise<boolean> => {
    clearTimeout(timer);
    timer = undefined;
    if (busy) await busy;
    busy = saveAll();
    try {
      return await busy;
    } finally {
      busy = null;
    }
  };

  return {
    set: (next: string) => {
      text = next;
      if (isSaved() && !other) return settle();
      drafts.put({ text, base: other ? null : saved.version });
      if (other) return;
      if (state.status === 'saved') tell({ status: 'saving' });
      // Long typing is saved on the way, not only at the end.
      timer ??= setTimeout(() => void flush(), wait);
    },
    flush,
    /** Looks at the disk. Run every so often. */
    check: async () => {
      if (busy) return;
      const version = other ? other.version : saved.version;
      try {
        const now = await api.read(version);
        if (busy) return;
        if (now.version !== version) meet({ text: now.text ?? null, version: now.version });
        else if ((state.status === 'offline' || state.status === 'problem') && !other) tell({ status: isSaved() ? 'saved' : 'saving' });
      } catch (error) {
        return failed(error);
      }
      if (!isSaved() && !other && !timer) await flush();
    },
    /** Ends a conflict. Both texts stay in undo, which the page looks after. */
    choose: async (which: 'mine' | 'theirs') => {
      if (!other) return;
      saved = other;
      other = null;
      if (which === 'theirs' && saved.text !== null) {
        text = saved.text;
        onText(text);
        return settle();
      }
      await flush();
    },
    /** Words that came back after a crash, when the file has moved on too. */
    startConflict: (mine: string) => {
      text = mine;
      other = saved;
      drafts.put({ text, base: null });
      tell({ status: 'conflict', theirs: saved.text ?? '' });
    },
    /** What to send if the page is closing with something unsaved. */
    unsaved: (): Draft | null => (isSaved() || other ? null : { text, base: saved.version }),
  };
};
export type Saver = ReturnType<typeof makeSaver>;

/** What to do with words left behind by a tab that is gone. */
export const recover = (left: (Draft & { at: number })[], disk: Disk): { text: string; conflict: boolean } | null => {
  const latest = left.filter((draft) => draft.text !== disk.text).sort((a, b) => b.at - a.at)[0];
  return latest ? { text: latest.text, conflict: latest.base !== disk.version } : null;
};
