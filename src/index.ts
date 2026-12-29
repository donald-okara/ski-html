import { setLoader } from './format/code/colours';

export * from './format';
export * from './theme';
export { SkiProvider, themed, type DemoProps, type DemoRegistry } from './context';
export { deckSteps, type Step } from './deck/steps';
export { Article } from './view/Article';
export { Player } from './view/Player';
export { PlayerFrame } from './view/PlayerFrame';
export { Stage } from './view/Stage';
export { usePrefersReducedMotion } from './view/usePrefersReducedMotion';
export { AudienceWindow } from './windows/AudienceWindow';
export { PresenterWindow } from './windows/PresenterWindow';
export { ComposeDemo, type ComposePiece } from './compose/ComposeDemo';
export { NotchFrame } from './view/NotchFrame';
export { useSeconds } from './view/useSeconds';

// A site gets the rules of a language the first time a slide needs them.
// The pages of a talk carry their own instead: see cli/bundle.mjs.
setLoader(async (ids) => (await import('./format/code/load')).fetchLanguages(ids));
