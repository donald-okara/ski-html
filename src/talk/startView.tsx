import { SkiProvider } from '../context';
import type { ComposePiece } from '../compose/ComposeDemo';
import type { ParsedDeck } from '../format';
import { plain, wearTheme } from '../theme';
import { draw, peopleIn, takeLanguages, withPieces, type TalkPage } from './page';
import { firstLook, TalkView, type BackLink } from './TalkView';
import { wearScheme } from './useScheme';

/** What a site writes into a page that only shows a talk. The deck comes from `audienceDeck`, so it has no notes. */
export interface ViewData {
  id: string;
  title: string;
  deck: ParsedDeck;
  artifacts: string;
  pieces: ComposePiece[];
  back?: BackLink;
}

/** Starts a page for people who only watch. */
export const startView = ({ theme = plain, demos, cast, characters }: TalkPage) => {
  takeLanguages();
  const data = JSON.parse(document.getElementById('ski-talk')?.textContent || 'null') as ViewData | null;
  wearTheme(theme);
  if (!data) return;
  document.title ||= data.title;
  const dark = firstLook(theme);
  wearScheme(theme, dark);
  draw(
    <SkiProvider theme={theme} characters={peopleIn({ theme, cast, characters })} demos={withPieces(data.pieces, demos)} noun="talk" artifacts={data.artifacts}>
      <TalkView deck={data.deck} title={data.title} back={data.back} startsDark={dark} />
    </SkiProvider>
  );
};
