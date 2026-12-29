import React from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { SkiProvider } from '../context';
import { deckSteps } from '../deck/steps';
import { peopleIn, takeLanguages, withPieces, type TalkPage } from '../talk/page';
import type { ViewData } from '../talk/startView';
import { schemeOf, wearScheme } from '../talk/useScheme';
import { plain, wearTheme } from '../theme';
import { Stage } from '../view/Stage';

// The page that `ski pictures` photographs, one step at a time. Its deck comes from
// `audienceDeck`, so there are no notes in it to photograph.

/** How far the text and a mascot's line shrank to fit. 1 is full size. */
export interface Fits {
  text: number;
  line: number;
}
declare global {
  interface Window {
    /** Draws a step, and answers when everything on it is there. */
    skiPicture?: (step: number, dark: boolean) => Promise<Fits>;
  }
}

const frame = () => new Promise((done) => requestAnimationFrame(done));
/** Waits until nothing has changed for `quiet` milliseconds, and never longer than three seconds. */
const settled = async (box: Element, quiet: number) => {
  let seen = '';
  for (let [since, end] = [performance.now(), performance.now() + 3000]; performance.now() - since < quiet && performance.now() < end; await frame()) {
    if (box.innerHTML !== seen) [seen, since] = [box.innerHTML, performance.now()];
  }
};

export const startPictures = ({ theme = plain, demos, cast, characters }: TalkPage) => {
  const data = JSON.parse(document.getElementById('ski-talk')?.textContent || 'null') as ViewData;
  takeLanguages();
  wearTheme(theme);
  const steps = deckSteps(data.deck);
  let root: Root | undefined;
  window.skiPicture = async (step, dark) => {
    wearScheme(theme, schemeOf(theme, dark).dark);
    // QR codes and some demos are fetched, and React shows them up to 0.3 seconds later.
    const late = data.deck.scenes[steps[step].scene].beats.some(({ blocks }) => blocks.some(({ kind }) => kind === 'qr' || kind === 'demo'));
    const fits: Fits = { text: 1, line: 1 };
    const box = document.getElementById('ski')!;
    root ??= createRoot(box);
    root.render(
      <SkiProvider theme={theme} characters={peopleIn({ theme, cast, characters })} demos={withPieces(data.pieces, demos)} noun="talk" artifacts={data.artifacts}>
        <div key={step} style={{ position: 'fixed', inset: 0 }}>
          <Stage deck={data.deck} step={steps[step]} time={60} onFit={(zoom) => { fits.text = zoom; }} onLineFit={(zoom) => { fits.line = zoom; }} />
        </div>
      </SkiProvider>
    );
    await settled(box, late ? 600 : 100);
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    await settled(box, 60);
    return fits;
  };
};
