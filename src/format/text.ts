import { parseDeck, type ParseOptions } from './parseDeck';

/** What readers can see, as text. For search and previews, so never the script. */
export const deckPlainText = (source: string, options?: ParseOptions): string =>
  parseDeck(source, options)
    .scenes.map((scene) =>
      [
        scene.title,
        ...scene.beats.flatMap((beat) => [
          ...beat.blocks.map((block) =>
            block.kind === 'markdown' ? block.text : block.kind === 'chart' ? block.chart.title : ''
          ),
          beat.says?.text ?? '',
        ]),
      ]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n');

/** "6 scenes" for a presentation, "4 min read" for an article. */
export const deckLength = (source: string, options?: ParseOptions): string => {
  const deck = parseDeck(source, options);
  if (deck.isPresentation) {
    return `${deck.scenes.length} ${deck.scenes.length === 1 ? 'scene' : 'scenes'}`;
  }
  const words = deckPlainText(source, options).split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 220))} min read`;
};
