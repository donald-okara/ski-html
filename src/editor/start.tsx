import React from 'react';
import { createRoot } from 'react-dom/client';
import { ComposeDemo } from '../compose/ComposeDemo';
import { SkiProvider, type DemoProps, type DemoRegistry } from '../context';
import { everyLanguage } from '../format/code/all';
import { setEngine } from '../format/code/colours';
import { plain, wearTheme, type Character, type CharacterChoice, type Theme, type ThemeChoice } from '../theme';
import type { EditorData } from './api';
import { Editor } from './Editor';
import { readManual } from './manual/read';

interface EditorPage {
  /** For a talk that doesn't ask for one. */
  theme?: Theme;
  /** What ":: theme" can choose, each with its part of the manual. */
  themes?: { id: string; theme: Theme; manual: string }[];
  /** What ":: character" can choose, in the same way. */
  characters?: { id: string; character: Character; manual: string }[];
  demos?: DemoRegistry;
  /** The text of MANUAL.md, and of the usual theme's manual.md. */
  manual?: string;
  themeManual?: string;
}

/** Starts the page `ski edit` serves. */
export const startEditor = ({ theme = plain, themes = [], characters = [], demos, manual = '', themeManual = '' }: EditorPage) => {
  setEngine(everyLanguage());
  const data = JSON.parse(document.getElementById('ski-talk')?.textContent || 'null') as EditorData;
  const all: DemoRegistry = {
    ...Object.fromEntries(data.pieces.map((piece) => [piece.name, (props: DemoProps) => <ComposeDemo {...props} piece={piece} />])),
    ...demos,
  };
  const parts = readManual(manual);
  const about = (look?: string, who?: string) => [...parts, ...[themes.find(({ id }) => id === look)?.manual ?? themeManual, characters.find(({ id }) => id === who)?.manual ?? ''].flatMap(readManual)];
  // Themes share this page, so all but one have to keep their stylesheet to themselves with an id.
  // The one that doesn't dresses the editor too, whichever theme the slides have.
  // A look that starts from another leaves the editor to that one: its rules must not reach the other's slides.
  const looks = [theme, ...themes.map((one) => one.theme)];
  const around = looks.find((one) => !one.id) ?? looks.find((one) => theme.base && one.id === theme.base) ?? theme;
  const choices: ThemeChoice[] = themes.filter((one) => one.theme.id || one.theme === around).map(({ id, theme: look }) => ({ id, name: look.name, cues: look.cues, character: look.character?.id, theme: look }));
  const people: CharacterChoice[] = characters.map(({ id, character }) => ({ id, name: character.name ?? id, cues: character.cues, character }));
  wearTheme(around);
  // The code is in the page's head, so the page may not be there yet.
  const start = () => createRoot(document.getElementById('ski')!).render(
    <SkiProvider theme={theme} themes={choices} characters={people} demos={all} noun="talk" artifacts={data.artifacts}>
      <Editor data={data} demos={all} manual={about} />
    </SkiProvider>
  );
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
};
