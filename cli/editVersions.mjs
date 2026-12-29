import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fillPage } from './page.mjs';
import { headersFor } from './serve.mjs';
import { Oops } from './talk.mjs';
import { openVersions } from './versions.mjs';

// What the editor's Versions box asks for: the versions in git, and whatever a
// project adds under them, such as copying the talk to a shared folder.

/**
 * What a project can add, as the default export of the file in "ski": { "editor": "./file.mjs" } in its package.json.
 * It gets the talk and its versions. The same file can export `author` and `leave` for the versions.
 * @typedef {{ says: string[], warning?: string, links?: { name: string, href: string }[], actions: Action[] }} Panel What is true now, and what can be done.
 * @typedef {{ id: string, name: string, main?: boolean, title: string, says: string[], list?: string[], after?: string[], field?: { label: string, hint?: string, value: string }, yes: string, seal: string }} Action
 * Every action is asked about first, in these words. `seal` comes back with the answer, so a project can tell if something changed since.
 * @typedef {{ title: string, state: () => Promise<Panel>, run: (id: string, answer: { seal: string, field: string }) => Promise<{ says: string }> }} Host
 */

/** @param {import('./talk.mjs').Talk} talk @returns {Promise<{ versions: import('./versions.mjs').Versions, host: Host | null } | null>} */
export const versionsFor = async (talk) => {
  // If this file is broken, so is what it says about names and addresses. Then nothing is better than a guess.
  const extra = talk.editor ? await import(pathToFileURL(talk.editor).href) : {};
  const versions = await openVersions(talk, { author: extra.author, leave: extra.leave });
  return versions && { versions, host: extra.default ? await extra.default(talk, versions) : null };
};

/** @param {import('./talk.mjs').Talk} talk @param {NonNullable<Awaited<ReturnType<typeof versionsFor>>>} parts */
export const versionRoutes = (talk, { versions, host }) => ({
  /** An earlier version: your window by itself, so notes can be read too. @param {string} path @param {(text: string) => Promise<string>} pageOf */
  look: async (path, pageOf) => {
    const [, id, file] = path.match(/^\/version\/([0-9a-f]{40,64})\/(.*)$/) ?? [];
    if (!id) return null;
    if (!file) {
      const { text, when } = await versions.look(id);
      const day = new Date(when).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      return { html: fillPage(await pageOf(text), { ...talk.data(), id: `${talk.id}-${id.slice(0, 12)}`, text, title: `${talk.read().title}, ${day}` }) };
    }
    const headers = headersFor(extname(file));
    const bytes = headers && (await versions.fileAt(id, file));
    return bytes ? { bytes, headers } : null;
  },
  /** @param {string} what @param {() => Promise<any>} body @returns {Promise<unknown>} undefined for something else */
  ask: async (what, body) => {
    const words = async (/** @type {string[]} */ ...names) => {
      const given = await body();
      if (names.some((name) => typeof given[name] !== 'string')) throw new Oops('That request is broken');
      return given;
    };
    switch (what) {
      case 'GET /edit/versions': return { ...(await versions.state()), host: host?.title ?? null };
      case 'POST /edit/versions/save': return { saved: await versions.save((await words('message')).message) };
      case 'POST /edit/versions/back': return versions.bringBack((await words('id')).id);
    }
    if (!host) return undefined;
    if (what === 'GET /edit/host') return host.state();
    if (what === 'POST /edit/host') {
      const { id, seal, field } = await words('id', 'seal', 'field');
      return host.run(id, { seal, field });
    }
    return undefined;
  },
});
