import { manualText, partsCode } from './bundle.mjs';
import { runLocked } from './run.mjs';

/** One page of the manual, a list of them, or what a search found. @param {string} wanted @returns {Promise<{ text: string, found: boolean }>} */
export const manual = async (wanted) => runLocked(await partsCode('manualPage([given.manual], given.wanted, parts)'), { manual: manualText(), wanted });
