import React from 'react';
import type { ComposePiece } from '../compose/ComposeDemo';
import { SkiProvider } from '../context';
import { parseDeck } from '../format';
import { plain, wearTheme, wordsFor } from '../theme';
import { draw, peopleIn, takeLanguages, withPieces, type TalkPage } from './page';
import { TalkPresenter } from './TalkPresenter';
import { TalkSlides } from './TalkSlides';
import { schemeOf, wearScheme } from './useScheme';
import { savedTalk } from './useTalk';

/** What `ski present` and `ski pack` write into the page. */
export interface TalkData {
  id: string;
  title: string;
  text: string;
  /** Where the Compose pieces are. */
  artifacts: string;
  /** The Compose pieces found there. */
  pieces: ComposePiece[];
}

/** Starts the page: your window at "/", and the audience's at "/?slides". "/?notes" is your window by itself. */
export const startTalk = ({ theme = plain, demos, look, themes = [], cast = [], characters = [] }: TalkPage) => {
  takeLanguages();
  const data = JSON.parse(document.getElementById('ski-talk')?.textContent || 'null') as TalkData | null;
  const all = withPieces(data?.pieces, demos);
  const people = peopleIn({ theme, cast, characters });
  const words = wordsFor({ theme, characters: people });
  const deck = parseDeck(data?.text ?? '', { ...words, demos: Object.keys(all), themes: themes.map((one) => (one.id === look ? { ...one, cues: theme.cues, character: words.character } : one)) });
  if (deck.theme && deck.theme !== look) deck.problems.unshift({ line: 1, message: `This page was made with another theme. Run "ski pack" again for ":: theme ${deck.theme}".` });
  const missing = [...(deck.character ? [deck.character] : []), ...(deck.people ?? [])].find((id) => !people.some((one) => one.id === id && one.character));
  if (missing) deck.problems.unshift({ line: 1, message: `This page was made with another character. Run "ski pack" again for ":: character ${missing}".` });
  wearTheme(theme);
  if (!data || deck.scenes.length === 0) return draw(<p style={{ padding: '2rem' }}>This talk has no slides yet. Start one with a line like “:: scene Hello”.</p>);

  const asked = new URLSearchParams(window.location.search);
  const audience = asked.has('slides');
  document.title = audience ? data.title : `Presenter: ${data.title}`;
  // Before the first paint, so a window never flashes the other look.
  wearScheme(theme, schemeOf(theme, savedTalk(data.id, 1).dark[audience ? 'slides' : 'presenter']).dark);
  const page = window.location.pathname;
  const Window = audience ? TalkSlides : TalkPresenter;
  draw(
    <SkiProvider theme={theme} characters={people} demos={all} noun="talk" artifacts={data.artifacts}>
      <Window deck={deck} id={data.id} title={data.title} otherUrl={audience ? page : `${page}?slides`} alone={asked.has('notes')} />
    </SkiProvider>
  );
};
