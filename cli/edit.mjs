import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { versionRoutes } from './editVersions.mjs';
import { fillPage } from './page.mjs';
import { pack } from './pack.mjs';
import { serve } from './serve.mjs';
import { openStore } from './store.mjs';
import { Oops } from './talk.mjs';

// The editor's half of the server. Reading is for this page only, and changing
// anything also takes a token that only this page can read. The page never
// names a file: it can change the talk, add a picture, make an offline copy and
// ask for versions.

const LARGEST = 60 * 1024 * 1024;

class Refused extends Error {
  /** @param {number} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Marks the page's one real script, so no other can run. @param {string} html @param {string} nonce */
const withNonce = (html, nonce) => html.replace('<script id="ski-code"', (tag) => `${tag} nonce="${nonce}"`).replace('</script>\n<script>', `</script>\n<script nonce="${nonce}">`);

/** @param {import('node:http').IncomingMessage} request @returns {Promise<Buffer>} */
const bodyOf = async (request) => {
  if (Number(request.headers['content-length']) > LARGEST) throw new Refused(413, 'That is too big. 60 MB is the most');
  /** @type {Buffer[]} */
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > LARGEST) throw new Refused(413, 'That is too big. 60 MB is the most');
    parts.push(part);
  }
  return Buffer.concat(parts);
};
/** @param {import('node:http').IncomingMessage} request */
const jsonOf = async (request) => {
  const body = await bodyOf(request);
  try {
    return JSON.parse(body.toString('utf8')) ?? {};
  } catch {
    throw new Refused(400, 'That request is broken');
  }
};

/**
 * Serves the editor at /edit, and the talk's two windows at / for its Present button.
 * @param {import('./talk.mjs').Talk} talk @param {{ editor: string, talk: (text: string) => Promise<string> }} pages @param {number} port
 * @param {Parameters<typeof versionRoutes>[1]} [extras] Versions, for a talk in a git repository.
 */
export const serveEditor = async (talk, pages, port, extras) => {
  const store = openStore(talk);
  store.read();
  const token = randomBytes(24).toString('base64url');
  // Each press of Present gets its own place and clock, and none is the real talk's.
  const session = randomBytes(4).toString('hex');
  let run = 0;
  const runId = () => `${talk.id}-try-${session}-${run}`;

  const versions = extras && versionRoutes(talk, extras);
  /** A talk's page shares the editor's address, so a script hidden in a slide must not run in it. @param {import('node:http').ServerResponse} response @param {string} html */
  const showTalk = (response, html) => {
    const nonce = randomBytes(16).toString('base64');
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': `script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'` }).end(withNonce(html, nonce));
  };

  /** Did our own page ask? @param {import('node:http').IncomingMessage} request */
  const isOurs = ({ headers }) => {
    const site = headers['sec-fetch-site'];
    return (site === undefined || site === 'same-origin') && (headers.origin === undefined || headers.origin === `http://${headers.host}`);
  };
  /** The file may be gone for a while, and the editor still has to answer. */
  const state = () => {
    const now = store.read();
    return { ...now, title: now.version === null ? basename(talk.folder) : talk.read().title };
  };

  /** @type {import('./serve.mjs').Extra} */
  const extra = async (request, response, path, query) => {
    const json = (/** @type {number} */ code, /** @type {unknown} */ data) => response.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(data));
    const reading = request.method === 'GET' || request.method === 'HEAD';

    if (reading && path === '/') {
      const now = talk.data();
      showTalk(response, fillPage(await pages.talk(now.text), { ...now, id: runId() }));
      return true;
    }
    if (reading && versions && path.startsWith('/version/')) {
      const found = await versions.look(path, pages.talk);
      if (!found) return false;
      if (found.html !== undefined) showTalk(response, found.html);
      else response.writeHead(200, { ...found.headers, 'cache-control': 'no-store' }).end(found.bytes);
      return true;
    }
    if (reading && path === '/edit') {
      // What a browser keeps for a page depends on its name, so there is only one.
      if (request.headers.host?.startsWith('localhost')) {
        response.writeHead(302, { location: `http://${request.headers.host.replace('localhost', '127.0.0.1')}/edit` }).end();
        return true;
      }
      const nonce = randomBytes(16).toString('base64');
      const { text, version, title } = state();
      const data = { id: talk.id, title, text: text ?? '', artifacts: '/artifacts', pieces: talk.pieces(), version, token, file: basename(talk.file), folder: basename(talk.folder), versions: Boolean(versions) };
      const html = withNonce(fillPage(pages.editor, data), nonce);
      const policy = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src * data: blob:; media-src * data: blob:; font-src data:; connect-src 'self'; frame-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`;
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': policy }).end(html);
      return true;
    }
    if (!path.startsWith('/edit/')) return false;

    if (!isOurs(request)) throw new Refused(403, 'Only the editor’s own page may ask');
    if (reading) {
      if (path !== '/edit/state') {
        const reply = await versions?.ask(`GET ${path}`, async () => ({}));
        if (reply === undefined) return false;
        json(200, reply);
        return true;
      }
      const now = state();
      json(200, now.version !== null && query.get('version') === now.version ? { version: now.version, title: now.title, token, id: talk.id } : { ...now, token, id: talk.id });
      return true;
    }
    const { origin } = request.headers;
    if (!origin || request.headers['x-ski-token'] !== token) throw new Refused(403, 'Only the editor’s own page may ask');

    const what = `${request.method} ${path}`;
    if (what === 'PUT /edit/text') {
      const { text, base } = await jsonOf(request);
      if (typeof text !== 'string' || !(base === null || typeof base === 'string')) throw new Refused(400, 'That request is broken');
      const saved = store.write(text, base);
      json(saved.ok ? 200 : 409, saved.ok ? { version: saved.version, title: talk.read().title } : { text: saved.text, version: saved.version });
    } else if (what === 'POST /edit/picture') {
      const bytes = await bodyOf(request);
      json(200, { address: store.addPicture(query.get('name') ?? 'picture', bytes) });
    } else if (what === 'POST /edit/run') {
      run += 1;
      json(200, { id: runId() });
    } else if (what === 'POST /edit/pack') {
      const { text } = await jsonOf(request);
      if (typeof text !== 'string') throw new Refused(400, 'That request is broken');
      let name = 'offline-copy';
      for (let n = 2; existsSync(resolve(talk.folder, name)); n++) name = `offline-copy-${n}`;
      const missing = await pack(talk, await pages.talk(text), resolve(talk.folder, name), { text, online: false, notes: text === talk.read().text });
      json(200, { folder: name, missing });
    } else {
      const reply = await versions?.ask(what, () => jsonOf(request));
      if (reply === undefined) throw new Refused(405, 'That can’t be done here');
      json(200, reply);
    }
    return true;
  };

  return serve(talk, pages.talk, port, async (request, response, path, query) => {
    try {
      return await extra(request, response, path, query);
    } catch (error) {
      const code = error instanceof Refused ? error.code : error instanceof Oops ? 400 : 500;
      if (code === 500) console.error(error);
      if (response.headersSent) response.destroy();
      else response.writeHead(code, { 'content-type': 'application/json', ...(code === 413 && { connection: 'close' }) }).end(JSON.stringify({ problem: error instanceof Error ? error.message : String(error) }));
      return true;
    }
  });
};
