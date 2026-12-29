import { printManual } from '../editor/manual/print';
import { readManual } from '../editor/manual/read';
import type { Theme } from '../theme';

/** What `ski manual` prints. It runs in Node: see cli/run.mjs. */
export const manualPage = (sources: string[], wanted: string, { theme }: { theme?: Theme } = {}) => printManual(sources.flatMap((one) => readManual(one)), wanted, theme?.cues);
