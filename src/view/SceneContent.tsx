import React, { lazy, Suspense, useContext } from 'react';
import type { Beat, Block, Scene } from '../format/types';
import { splitCode } from './CodeBlock';
import { Carried, Carry } from './Carried';
import { Markdown } from './Markdown';
import { useSki } from '../context';
import { Chart } from './Chart';
import { Safely } from './Safely';

// Draws the content of a scene. The reader view, the recording stage and the
// editor preview all use this, so they always match.

// Loaded only by decks that have one.
const QrCode = lazy(() => import('./QrCode'));

const NAMES = { chart: 'chart', demo: 'demo', qr: 'QR code' };

export const Missing: React.FC<{ what: keyof typeof NAMES; message?: string }> = ({ what, message }) => (
  <div className="ski-missing">
    This {NAMES[what]} can’t be shown.{message && <span> {message}</span>}
  </div>
);

export const Blocks: React.FC<{ blocks: Block[]; stage?: boolean; showProblems?: boolean; shown?: boolean; beat?: number }> = ({
  blocks, stage = false, showProblems = false, shown = true, beat = 0,
}) => {
  const { demos, theme } = useSki();
  const carried = useContext(Carried);
  const Box = theme.parts?.Box;
  return (
  <>
    {blocks.map((block, i) => {
      if (block.kind === 'markdown') return Box ? <React.Fragment key={i}>{splitCode(block.text, Box, stage)}</React.Fragment> : <Markdown key={i} content={block.text} />;
      if (block.kind === 'chart') return <Chart key={i} chart={block.chart} size={stage ? 'stage' : 'page'} />;
      if (block.kind === 'qr') {
        const code = <Suspense fallback={null}><QrCode text={block.text} /></Suspense>;
        return <Safely key={i} instead={<Missing what="qr" />}>{Box ? <Box kind="qr" label="" note="" stage={stage}>{code}</Box> : code}</Safely>;
      }
      if (block.kind === 'broken') return <Missing key={i} what={block.what} message={showProblems ? block.message : undefined} />;
      const Demo = Object.hasOwn(demos, block.name) ? demos[block.name] : undefined;
      if (!Demo) return <Missing key={i} what="demo" message={showProblems ? `There is no demo called “${block.name}”.` : undefined} />;
      const home = carried?.get(`${beat}-${i}`);
      if (home) return <div key={i} data-no-advance className="ski-demo" data-demo={block.name}><Carry home={home} /></div>;
      return (
        <Safely key={i} instead={<Missing what="demo" />}>
          <Suspense fallback={null}>
            <div data-no-advance className="ski-demo"><Demo stage={stage} show={block.show} frame={block.frame} shown={shown} /></div>
          </Suspense>
        </Safely>
      );
    })}
  </>
  );
};

interface SceneContentProps {
  scene: Scene;
  /** Index of the last beat on show. */
  beatIndex: number;
  stage?: boolean;
  showProblems?: boolean;
  /** Keep room for beats still to come, so nothing moves when they appear. */
  reserve?: boolean;
}

export const SceneContent: React.FC<SceneContentProps> = ({ scene, beatIndex, stage, showProblems, reserve }) => (
  <>
    {scene.title && <h2 className="ski-scene-title">{scene.title}</h2>}
    {scene.beats.map((beat: Beat, i) => {
      const shown = i <= beatIndex;
      if (!shown && !reserve) return null;
      return (
        <div
          key={i}
          className={`ski-beat ${shown ? 'ski-beat-in' : ''}`}
          style={shown ? undefined : { visibility: 'hidden' }}
          inert={!shown}
        >
          <Blocks blocks={beat.blocks} stage={stage} showProblems={showProblems} shown={shown} beat={i} />
        </div>
      );
    })}
  </>
);
