import type { TalkData } from '../talk/start';
import { Unreachable, type Disk, type SaveApi } from './saving';

/** What `ski edit` writes into the page. */
export interface EditorData extends TalkData {
  version: string | null;
  token: string;
  /** The names of the file and its folder, to show. */
  file: string;
  folder: string;
  /** The talk is in a git repository. */
  versions?: boolean;
}

/** The talk's versions in git. */
export interface VersionList {
  branch: string | null;
  /** Why a version can't be saved now. */
  stop?: string;
  /** Newest first. */
  versions: { id: string; when: string; message: string }[];
  /** What changed since the last one. */
  files: { path: string; how: 'new' | 'changed' | 'gone' }[];
  /** What the project adds is called this. */
  host: string | null;
}
/** What a project adds, in its own words. See editVersions.mjs beside the commands. */
export interface HostPanel {
  says: string[];
  warning?: string;
  links?: { name: string; href: string }[];
  actions: HostAction[];
}
export interface HostAction {
  id: string;
  name: string;
  main?: boolean;
  title: string;
  says: string[];
  list?: string[];
  after?: string[];
  field?: { label: string; hint?: string; value: string };
  yes: string;
  seal: string;
}

export interface EditorApi extends SaveApi {
  addPicture: (file: File) => Promise<string>;
  /** Starts a rehearsal. The id is what its two windows share. */
  newRun: () => Promise<string>;
  offlineCopy: (text: string) => Promise<{ folder: string; missing: string[] }>;
  versions: () => Promise<VersionList>;
  saveVersion: (message: string) => Promise<{ saved: { files: number; note?: string } | null }>;
  bringBack: (id: string) => Promise<{ kept: boolean; changed: boolean; note?: string }>;
  host: () => Promise<HostPanel>;
  runHost: (id: string, answer: { seal: string; field: string }) => Promise<{ says: string }>;
  /** Saves while the page closes, if it can. */
  lastSave: (text: string, base: string | null) => void;
}

export const makeApi = ({ token: first, id }: EditorData): EditorApi => {
  let token = first;
  const ask = async (path: string, init: RequestInit = {}) => {
    try {
      return await fetch(path, { ...init, headers: { ...init.headers, 'x-ski-token': token } });
    } catch {
      throw new Unreachable('Ski has stopped.');
    }
  };
  const read: SaveApi['read'] = async (version) => {
    const reply = await ask(`/edit/state${version ? `?version=${version}` : ''}`);
    const now = await reply.json();
    if (!reply.ok) throw new Error(now.problem);
    if (now.id !== id) throw new Error('Another talk is open at this address now. Your words are safe in this browser. Run ski edit on this talk again.');
    token = now.token;
    return { version: now.version, ...(now.text !== undefined && { text: now.text }) };
  };
  /** Ski may have been started again since the page opened, with a new token. */
  const change = async (path: string, init: RequestInit) => {
    let reply = await ask(path, init);
    if (reply.status === 403) {
      await read(null);
      reply = await ask(path, init);
    }
    if (!reply.ok && reply.status !== 409) throw new Error((await reply.json().catch(() => ({}))).problem ?? 'That didn’t work.');
    return reply;
  };
  const look = async (path: string) => {
    const reply = await ask(path);
    const now = await reply.json();
    if (!reply.ok) throw new Error(now.problem);
    return now;
  };
  const json = (data: unknown): RequestInit => ({ headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });

  return {
    read,
    save: async (text, base) => {
      const reply = await change('/edit/text', { method: 'PUT', ...json({ text, base }) });
      const now = await reply.json();
      return reply.ok ? { ok: true, version: now.version } : { ok: false, ...(now as Disk) };
    },
    addPicture: async (file) => (await (await change(`/edit/picture?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file })).json()).address,
    newRun: async () => (await (await change('/edit/run', { method: 'POST' })).json()).id,
    offlineCopy: async (text) => (await change('/edit/pack', { method: 'POST', ...json({ text }) })).json(),
    versions: () => look('/edit/versions'),
    saveVersion: async (message) => (await change('/edit/versions/save', { method: 'POST', ...json({ message }) })).json(),
    bringBack: async (id) => (await change('/edit/versions/back', { method: 'POST', ...json({ id }) })).json(),
    host: () => look('/edit/host'),
    runHost: async (id, answer) => (await change('/edit/host', { method: 'POST', ...json({ id, ...answer }) })).json(),
    lastSave: (text, base) => void ask('/edit/text', { method: 'PUT', ...json({ text, base }), keepalive: true }).catch(() => undefined),
  };
};
