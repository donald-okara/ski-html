// What ":: demo name live pixel-8" says. Plain JavaScript, so the commands can
// read it without a build.

/** The versions of a Compose piece. Other demos ignore this. */
export const DEMO_VERSIONS = /** @type {const} */ (['live', 'clip', 'still']);

/** The phones a slide can draw around a piece. */
export const PHONES = /** @type {const} */ ([
  { id: 'pixel-8', name: 'Pixel 8' },
  { id: 'galaxy-s26', name: 'Galaxy S26' },
  { id: 'iphone-17', name: 'iPhone 17' },
  { id: 'pixel-fold', name: 'Pixel Fold' },
]);
/** For a full screen without a phone around it. */
export const NO_FRAME = 'no-frame';

/** @typedef {typeof DEMO_VERSIONS[number]} DemoVersion */
/** @typedef {typeof PHONES[number]['id']} PhoneId */
/** @typedef {PhoneId | typeof NO_FRAME} DemoFrame */

/** @type {readonly string[]} */
const FRAMES = [...PHONES.map(({ id }) => id), NO_FRAME];

/**
 * The last words may choose a version and a frame, in any order. The first word is always the name,
 * so a demo may itself be called "clip".
 * @param {string} rest What comes after "demo".
 * @returns {{ name: string, show?: DemoVersion, frame?: DemoFrame }}
 */
export const readDemo = (rest) => {
  const words = rest.trim().toLowerCase().split(/\s+/);
  let show;
  let frame;
  const all = words.length;
  while (words.length > 1) {
    const last = words[words.length - 1];
    if (!show && DEMO_VERSIONS.some((one) => one === last)) show = /** @type {DemoVersion} */ (last);
    else if (!frame && FRAMES.includes(last)) frame = /** @type {DemoFrame} */ (last);
    else break;
    words.pop();
  }
  return { name: words.length === all ? rest.trim().toLowerCase() : words.join(' '), ...(show && { show }), ...(frame && { frame }) };
};

/** The shortest line that says it. @param {{ name: string, show?: string, frame?: string }} demo */
export const writeDemo = ({ name, show, frame }) => [':: demo', name, show === 'clip' ? '' : show, frame].filter(Boolean).join(' ');
