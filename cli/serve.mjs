import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { fillPage } from './page.mjs';

/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.xml': 'application/xml', '.cvr': 'application/octet-stream',
};
export const HOST = '127.0.0.1';

/** What goes with a picture, clip or font, or null for a file no slide could show. @param {string} ending */
export const headersFor = (ending) => {
  const type = TYPES[ending.toLowerCase()];
  if (!/^(image|video|font)/.test(type ?? '')) return null;
  return { 'content-type': type, 'cross-origin-resource-policy': 'same-origin', ...(type === TYPES['.svg'] && { 'content-security-policy': DRAWING }) };
};
/** A drawing opened on its own is a page, and could hold a script. */
const DRAWING = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox";

/** The real file at `path` inside `folder`, or null for one outside it, hidden or missing. @param {string} folder @param {string} path */
export const fileIn = (folder, path) => {
  if (path.split(/[/\\]/).some((part) => part.startsWith('.')) || path.includes('\0')) return null;
  const file = resolve(folder, `./${path}`);
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return realpathSync(file).startsWith(realpathSync(folder) + sep) ? file : null;
};

/**
 * Answers what the talk alone can't. Gives back false to leave a request to the talk.
 * @typedef {(request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse, path: string, query: URLSearchParams) => Promise<boolean>} Extra
 */

/**
 * Serves one talk to this computer only.
 * @param {import('./talk.mjs').Talk} talk @param {string | ((text: string) => Promise<string>)} page One page, or a way to get the one a text needs. @param {number} port @param {Extra} [extra]
 * @returns {Promise<import('node:http').Server>}
 */
export const serve = (talk, page, port, extra) => {
  const server = createServer(async (request, response) => {
    /** @param {number} code @param {string} text */
    const say = (code, text) => response.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }).end(text);
    // Another site could point its own name at this computer. Only these names are ours.
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(request.headers.host ?? '')) return say(403, 'Not here');
    let path, query;
    try {
      const url = new URL(request.url ?? '/', `http://${HOST}`);
      path = decodeURIComponent(url.pathname);
      query = url.searchParams;
    } catch {
      return say(400, 'That address is broken');
    }
    if (await extra?.(request, response, path, query)) return;
    if (request.method !== 'GET' && request.method !== 'HEAD') return say(405, 'Only reading works here');
    if (path === '/') {
      try {
        const data = talk.data();
        const html = fillPage(typeof page === 'string' ? page : await page(data.text), data);
        return response.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }).end(request.method === 'HEAD' ? undefined : html);
      } catch (error) {
        return say(500, `The talk can't be read: ${error instanceof Error ? error.message : error}`);
      }
    }
    const inArtifacts = path.startsWith('/artifacts/');
    const places = inArtifacts ? talk.artifacts.map((dir) => fileIn(dir, path.slice('/artifacts/'.length))) : [fileIn(talk.folder, path.slice(1))];
    const file = places.find((place) => place !== null);
    const type = file && TYPES[extname(file).toLowerCase()];
    // Only files a slide could show. The rest of the folder is nobody's business.
    if (!file || !(inArtifacts || /^(image|video|font)/.test(type ?? ''))) return say(404, 'Not found');

    const { size } = statSync(file);
    /** @type {Record<string, string | number>} */
    const headers = { 'content-type': type || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'cross-origin-resource-policy': 'same-origin' };
    if (type === TYPES['.svg']) headers['content-security-policy'] = DRAWING;
    // Players ask for a video in pieces.
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
    let [start, end] = [0, size - 1];
    if (range && (range[1] || range[2])) {
      if (range[1]) [start, end] = [Number(range[1]), range[2] ? Math.min(Number(range[2]), size - 1) : size - 1];
      else start = Math.max(0, size - Number(range[2]));
      if (start > end) return response.writeHead(416, { 'content-range': `bytes */${size}` }).end();
      headers['content-range'] = `bytes ${start}-${end}/${size}`;
    }
    response.writeHead(headers['content-range'] ? 206 : 200, { ...headers, 'content-length': size ? end - start + 1 : 0 });
    if (request.method === 'HEAD' || size === 0) return response.end();
    pipeline(createReadStream(file, { start, end }), response, () => undefined);
  });
  return new Promise((done, failed) => {
    server.once('error', failed);
    server.listen(port, HOST, () => done(server));
  });
};
