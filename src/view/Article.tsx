import React from 'react';
import { accent, useSki, themed } from '../context';
import type { ParsedDeck } from '../format/types';
import { speechIn, usePlaced } from './CharacterSpot';
import { Blocks } from './SceneContent';

/** Everything on one page: plain Markdown, and "Read as one page". */
export const Article: React.FC<{ deck: ParsedDeck; showProblems?: boolean }> = themed(({ deck, showProblems }) => {
  const { theme } = useSki();
  const placedOn = usePlaced();
  return (
    <div className="ski ski-article">
      {deck.scenes.map((scene, i) => {
        const tone = deck.isPresentation ? accent(theme, i) : undefined;
        return (
          <section key={scene.slug} className={`ski-article-scene ${tone?.className ?? ''}`} style={tone?.style}>
            {scene.title && <h2 className="ski-scene-title">{scene.title}</h2>}
            {scene.beats.map((beat, j) => {
              const speech = beat.says && speechIn(placedOn(scene), beat);
              return (
                <React.Fragment key={j}>
                  <Blocks blocks={beat.blocks} showProblems={showProblems} />
                  {speech && <p className="ski-said">{speech.name && <b>{speech.name}: </b>}{speech.text}</p>}
                </React.Fragment>
              );
            })}
          </section>
        );
      })}
    </div>
  );
});
