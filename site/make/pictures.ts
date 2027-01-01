// Takes the two pictures that are Ski's own screen: the editor with the plant talk open, and the one that shows when
// somebody shares a link. Only needed when Ski looks different. It uses the Chrome, Edge, Brave or Chromium you have.
//   npx tsx site/make/build.tsx && npx tsx site/make/pictures.ts && npx tsx site/make/build.tsx
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { withPage } from '../../cli/browser.mjs';
import { ROOT } from './docs';

const PORT = 4787, [WIDE, HIGH] = [1600, 988];
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const out = (name: string) => join(ROOT, 'site/pictures', name);

/** The places the manual names in "Around the editor", and where the editor has them. */
const PLACES: [name: string, selector: string][] = [
  ['Left', '.ski-slides'], ['Middle, top', '.ski-work-stage'], ['Middle, below', '.ski-writing'], ['Right', '.ski-side'], ['Top', '.ski-edit-body'],
];

const editor = spawn(process.execPath, [join(ROOT, 'cli/ski.mjs'), 'edit', join(ROOT, 'site/talks/plants'), '--port', String(PORT), '--no-open'], { stdio: 'ignore' });
try {
  await wait(3000);
  await withPage(`http://127.0.0.1:${PORT}/edit`, async (page) => {
    await page.picture(WIDE, HIGH);
    await wait(1500);
    writeFileSync(out('editor.png'), await page.picture(WIDE, HIGH));
    const spots = [];
    for (const [name, selector] of PLACES) {
      const at = await page.run(`(() => { const one = document.querySelector('${selector}')?.getBoundingClientRect(); return one && [one.x, one.y, one.width, one.height]; })()`);
      if (!at) throw new Error(`The editor has no ${selector} any more. Look for "${name}" in it, and change PLACES.`);
      // The bar at the top is what is above the rest.
      const [x, y, wide, high] = name === 'Top' ? [0, 0, WIDE, at[1]] : at;
      spots.push({ name, box: [x / WIDE, y / HIGH, wide / WIDE, high / HIGH].map((part) => Math.round(part * 10000) / 100) });
    }
    writeFileSync(out('spots.json'), `${JSON.stringify(spots)}\n`);
  });
} finally {
  editor.kill();
}

await withPage(pathToFileURL(join(ROOT, 'site/public/index.html')).href, async (page) => {
  await page.run(`(() => {
    document.documentElement.classList.remove('ski-dark');
    const style = document.createElement('style');
    style.textContent = '.top,.rail,.strip,.hero .lead,.hero .do,main>section:not(.hero),.foot{display:none!important}.run main{padding:0}.hero .in{min-height:630px;max-width:none;padding:0 50px 0 70px;grid-template-columns:1fr 1.05fr}.hero h1{font-size:62px}.hero-words::before{content:"Ski";display:block;margin-bottom:26px;color:var(--ski-accent);font:850 46px/1 var(--ski-font-title);font-stretch:135%}';
    document.head.append(style);
  })()`);
  await page.picture(1200, 630);
  await wait(900);
  writeFileSync(out('share.png'), await page.picture(1200, 630));
});
console.log('site/pictures has the editor and the share picture. Look at both, and build the site again.');
