import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withPage } from './browser.mjs';
import { ask } from './check.mjs';
import { demosIn, fillPage } from './page.mjs';
import { HOST, serve } from './serve.mjs';
import { Oops, pageFor } from './talk.mjs';
import { PLAIN } from './terminal.mjs';

const OURS = /^(all|slide-\d+(-step-\d+)?)\.png$/;
const COLUMNS = 3;
const [WIDE, HIGH] = [600, 338];

const escaped = (/** @type {string} */ text) => text.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`);
/** Every picture on one page, with its name under it. @param {{ name: string, data: Buffer }[]} shots */
const sheet = (shots) => `<!doctype html><meta charset="utf-8"><style>
body { margin: 0; padding: 20px; box-sizing: border-box; width: ${COLUMNS * (WIDE + 20) + 20}px; background: #777; display: grid; grid-template-columns: repeat(${COLUMNS}, ${WIDE}px); gap: 20px; font: 20px system-ui, sans-serif; color: #fff; }
figure { margin: 0; } img { display: block; width: ${WIDE}px; height: ${HIGH}px; } figcaption { height: 30px; line-height: 34px; }
</style>${shots.map(({ name }, i) => `<figure><img src="/shot/${i}" alt=""><figcaption>${escaped(name)}</figcaption></figure>`).join('')}`;

/**
 * Saves a picture of every step, and one of all of them together. The page it draws from has the slides only.
 * @param {import('./talk.mjs').Talk} talk @param {string} out @param {{ dark?: boolean, slide?: number }} [options] `slide` for only that one, counted from 1.
 */
export const pictures = async (talk, out, { dark = false, slide } = {}) => {
  // Pictures from last time can go. Anything else in there is somebody's work.
  if (existsSync(out) && readdirSync(out).some((name) => !OURS.test(name) && name !== '.DS_Store')) throw new Oops(`${out} has something else in it. Choose another folder with --out`);
  const { text, title } = talk.read();
  /** @type {import('../src/format').AudienceDeck} */
  const { deck, stop } = await ask(talk, 'check.slidesOnly(given, parts)', text);
  if (stop) throw new Oops(stop);
  const steps = deck.scenes.flatMap((scene, s) => scene.beats.map((_, b) => ({ slide: s + 1, name: `slide-${String(s + 1).padStart(2, '0')}${scene.beats.length > 1 ? `-step-${b + 1}` : ''}.png` })));
  const wanted = steps.map((step, index) => ({ ...step, index })).filter((step) => slide === undefined || step.slide === slide);
  if (!wanted.length) throw new Oops(`There is no slide ${slide}. This talk has ${deck.scenes.length}`);

  const used = demosIn(text);
  const page = fillPage(await pageFor(talk, text, true), /** @type {any} */ ({ id: talk.id, title, deck, artifacts: '/artifacts', pieces: talk.pieces().filter(({ name }) => used.includes(name)) }));
  /** @type {{ name: string, data: Buffer }[]} */
  const shots = [];
  // Only the page above, the pictures of the talk, and what is made here. Never the text file.
  const server = await serve(talk, '', 0, async (request, response, path) => {
    const shot = path.match(/^\/shot\/(\d+)$/);
    const body = path === '/' ? page : path === '/all' ? sheet(shots) : shot ? shots[Number(shot[1])]?.data : undefined;
    if (!body) return false;
    response.writeHead(200, { 'content-type': shot ? 'image/png' : 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(request.method === 'HEAD' ? undefined : body);
    return true;
  });
  try {
    const home = `http://${HOST}:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}`;
    /** @type {{ slide: number, text: number, line: number }[]} */
    const fits = [];
    const all = await withPage(home, async ({ run, picture, go }) => {
      for (const { index, name, slide: at } of wanted) {
        fits.push({ slide: at, ...(await run(`window.skiPicture(${index}, ${dark})`)) });
        shots.push({ name, data: await picture(1920, 1080) });
      }
      if (shots.length === 1) return undefined;
      await go(`${home}/all`);
      return picture(COLUMNS * (WIDE + 20) + 20, Math.ceil(shots.length / COLUMNS) * (HIGH + 50) + 20);
    });
    mkdirSync(out, { recursive: true });
    for (const name of readdirSync(out)) if (OURS.test(name)) rmSync(join(out, name));
    for (const { name, data } of [...shots, ...(all ? [{ name: 'all.png', data: all }] : [])]) writeFileSync(join(out, name), data);
    const small = [...new Set(wanted.map((one) => one.slide))].map((at) => ({ slide: at, text: Math.min(...fits.filter((one) => one.slide === at).map((one) => one.text)), line: Math.min(...fits.filter((one) => one.slide === at).map((one) => one.line)) }));
    // A demo has a size of its own, so its slide always shrinks.
    const demos = new Set(deck.scenes.flatMap((scene, s) => (scene.beats.some((beat) => beat.blocks.some(({ kind }) => kind === 'demo')) ? [s + 1] : [])));
    for (const one of small) if (demos.has(one.slide)) one.text = 1;
    return { title, names: [...(all ? ['all.png'] : []), ...shots.map(({ name }) => name)], small };
  } finally {
    server.close();
    server.closeAllConnections();
  }
};

const percent = (/** @type {number} */ zoom) => `${Math.round(zoom * 100)}%`;
/** The result in words. @param {Awaited<ReturnType<typeof pictures>>} result @param {string} out @param {import('./terminal.mjs').Paint} [paint] */
export const picturesText = ({ title, names, small }, out, paint = PLAIN) => {
  const notes = small.flatMap(({ slide, text, line }) => [
    ...(text < 1 ? [`  Slide ${slide}: the text shrank to ${percent(text)} to fit`] : []),
    ...(line === 0 ? [`  Slide ${slide}: what the character says is too long, and its end is cut off`] : line < 1 ? [`  Slide ${slide}: what the character says shrank to ${percent(line)}`] : []),
  ]);
  return [`${paint.good(paint.on ? '✓ ' : '')}${paint.title(`${title}: ${names.length === 1 ? 'the picture is' : 'the pictures are'} ready`)}`, `  ${paint.name(out)}`, '', ...(names[0] === 'all.png' ? ['  all.png shows every step on one page', `  ${names.length - 1} more, one for each step`] : [`  ${names[0]}`]), ...(notes.length ? ['', paint.head('Worth a look'), ...notes] : []), '', paint.soft('They show the slides only, never the notes.')].join('\n');
};
