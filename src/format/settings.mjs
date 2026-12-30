// Settings for a whole deck, written above its first scene. Plain JavaScript, so
// the commands can read them without a build.

const LINE = /^ {0,3}::\s*([a-z]+)\b\s*(.*)$/i;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/** Every line of one setting, and what it says. @param {string[]} lines @param {string} setting @param {RegExp} end The words that end the settings. */
const find = (lines, setting, end) => {
  /** @type {{ at: number, id: string }[]} */
  const found = [];
  let fence = '';
  for (const [at, line] of lines.entries()) {
    const mark = line.match(FENCE)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length && line.trim() === mark) fence = '';
      continue;
    }
    if (mark) {
      fence = mark;
      continue;
    }
    const [, word, rest] = line.match(LINE) ?? [];
    if (!word) continue;
    if (end.test(word)) break;
    if (word.toLowerCase() === setting && rest.trim()) found.push({ at, id: rest.trim().toLowerCase() });
  }
  return found;
};
/** The first line that names a theme counts. @param {string[]} lines */
const themeLines = (lines) => find(lines, 'theme', /^(scene|beat|say)$/i);
const TOP = /^(scene|beat)$/i;
/** For the others, the last line counts. @param {string[]} lines */
const characterLines = (lines) => find(lines, 'character', TOP);
/** @param {string[]} lines */
const showLines = (lines) => find(lines, 'mascot', TOP).filter(({ id }) => id === 'on' || id === 'off');
/** @param {string[]} lines */
const hideLines = (lines) => find(lines, 'hide', TOP).filter(({ id }) => /^mascots?$/.test(id));

/** The last line that names one counts, known or not. @param {string[]} lines */
const transitionLines = (lines) => find(lines, 'transition', TOP);

const split = (/** @type {string} */ text) => (text ?? '').replace(/^\uFEFF/, '').split(/\r\n?|\n/);

/** What a talk without a name is called: its first scene. @param {string} text */
export const titleOf = (text) => text.match(/^ {0,3}::\s*scene\s+(.+)$/im)?.[1].trim() || 'Talk';

/**
 * The look a deck asks for with ":: theme name", or undefined.
 * @param {string} text
 * @returns {string | undefined}
 */
export const themeOf = (text) => themeLines(split(text))[0]?.id;

/**
 * What a deck says about its character: a name, "off", "on", or undefined.
 * @param {string} text
 * @returns {string | undefined}
 */
export const characterOf = (text) => characterLines(split(text)).at(-1)?.id;

/**
 * What ":: mascot on" or ":: mascot off" above the first slide says about every slide that
 * doesn't say it itself, or undefined. This is about talks and articles. A video shows
 * them whatever it says, so a view for videos must not ask here.
 * @param {string} text
 * @returns {boolean | undefined}
 */
export const showsOf = (text) => {
  const last = showLines(split(text)).at(-1);
  return last && last.id === 'on';
};

/** Are they hidden on every slide? ":: character off" is the older way to say so. @param {string} text */
export const hidesAll = (text) => hideLines(split(text)).length > 0 || characterOf(text) === 'off';

/** How one slide can change into the next. */
export const TRANSITIONS = /** @type {const} */ (['none', 'fade', 'slide', 'morph']);
/** @param {string} written @returns {(typeof TRANSITIONS)[number] | undefined} */
export const readTransition = (written) => TRANSITIONS.find((one) => one === (/^off$/i.test(written.trim()) ? 'none' : written.trim().toLowerCase()));

/**
 * What ":: transition name" above the first slide says, whether there is such a transition or not.
 * @param {string} text
 * @returns {string | undefined}
 */
export const transitionOf = (text) => transitionLines(split(text)).at(-1)?.id;

/**
 * Every character a deck names, on any slide.
 * @param {string} text
 * @returns {string[]}
 */
export const namesIn = (text) => [...new Set(find(split(text), 'character', /^$/).flatMap(({ id }) => id.split(',').map((one) => one.trim().split(/\s+/)[0])))]
  .filter((name) => name && name !== 'on' && name !== 'off');

/** Lines and what ends them, in turns. @param {string} text */
const partsOf = (text) => (text ?? '').split(/(\r\n?|\n)/);
/** @param {string[]} parts */
const linesOf = (parts) => parts.filter((_, i) => i % 2 === 0);

/** Takes one line out, with the gap below it if it was the first, or the line end above it if nothing follows. @param {string[]} parts @param {number} at */
const drop = (parts, at) => {
  if (at > 0 && parts[at * 2 + 1] === undefined) return parts.splice(at * 2 - 1, 2);
  return parts.splice(at * 2, linesOf(parts)[at + 1]?.trim() === '' && at === 0 ? 4 : 2);
};
/** From the bottom up, so the numbers stay right. Leaving one would make it count. @param {string[]} parts @param {{ at: number }[]} lines */
const dropAll = (parts, lines) => { for (const { at } of [...lines].reverse()) drop(parts, at); };
/** Puts a setting at the top. With other settings it joins them. Otherwise a gap keeps it apart from the text. @param {string} text @param {string} line */
const onTop = (text, line) => {
  const parts = partsOf(text);
  const end = parts[1] ?? '\n';
  return `${line}${end}${/^ {0,3}::(?!\s*(?:scene|beat|say)\b)/i.test(parts[0]) || !text?.trim() ? '' : end}${text ?? ''}`;
};

/**
 * The same text with another look. Only that one line changes. `null` takes it out.
 * @param {string} text @param {string | null} id
 * @returns {string}
 */
export const withTheme = (text, id) => {
  if (text?.startsWith('\uFEFF')) return `\uFEFF${withTheme(text.slice(1), id)}`;
  const parts = partsOf(text);
  const found = themeLines(linesOf(parts));
  if (!found.length) return id ? onTop(text, `:: theme ${id}`) : text;
  if (id) parts[found[0].at * 2] = `:: theme ${id}`;
  else dropAll(parts, found);
  return parts.join('');
};

/**
 * Writes one setting, or takes it out with `null`. A new one goes below the first of `after` that is there.
 * @param {string} text @param {(lines: string[]) => { at: number }[]} linesFor @param {string | null} line @param {((lines: string[]) => { at: number }[])[]} after
 * @returns {string}
 */
const put = (text, linesFor, line, after) => {
  if (text?.startsWith('\uFEFF')) return `\uFEFF${put(text.slice(1), linesFor, line, after)}`;
  const parts = partsOf(text);
  const lines = linesOf(parts);
  const found = linesFor(lines);
  if (line === null) {
    dropAll(parts, found);
    return found.length ? parts.join('') : text;
  }
  const last = found.at(-1);
  if (last) {
    parts[last.at * 2] = line;
    return parts.join('');
  }
  const above = after.map((one) => one(lines).at(one === themeLines ? 0 : -1)).find(Boolean);
  if (!above) return onTop(text, line);
  const end = parts[1] ?? '\n';
  if (parts[above.at * 2 + 1] === undefined) return `${text}${end}${line}`;
  parts.splice(above.at * 2 + 2, 0, line, end);
  return parts.join('');
};

/**
 * The same text with another character, or "off" for none. `null` leaves it to the theme.
 * @param {string} text @param {string | null} id
 * @returns {string}
 */
export const withCharacter = (text, id) => put(text, characterLines, id ? `:: character ${id}` : null, [themeLines]);

/**
 * The same text with mascots on or off for every slide that doesn't say it itself. `null` takes the line out.
 * @param {string} text @param {boolean | null} on
 * @returns {string}
 */
export const withShows = (text, on) => put(text, showLines, on === null ? null : `:: mascot ${on ? 'on' : 'off'}`, [characterLines, themeLines]);

/**
 * The same text with another transition for every slide that doesn't say it itself. `null` takes the line out.
 * @param {string} text @param {string | null} name
 * @returns {string}
 */
export const withTransition = (text, name) => put(text, transitionLines, name === null ? null : `:: transition ${name}`, [hideLines, showLines, characterLines, themeLines]);

/**
 * Hides them on every slide, or brings back what each slide says.
 * @param {string} text @param {boolean} hide
 * @returns {string}
 */
export const withHidden = (text, hide) => {
  if (hide) return hidesAll(text) ? text : put(text, hideLines, ':: hide mascots', [showLines, characterLines, themeLines]);
  const shown = put(text, hideLines, null, []);
  return characterOf(shown) === 'off' ? withCharacter(shown, null) : shown;
};
