// What `ski check-theme` knows about stylesheets and colours. It reads variables as a
// browser would for the few places that matter, and says so when it can't.

/** @typedef {{ name: string, value: string, line: number }} Declaration */
/** @typedef {{ selectors: string[], declarations: Declaration[], inside: string[] }} Rule `inside`: the "@media" and "@layer" around it. */

/** Reads a stylesheet into rules, in order. @param {string} css @returns {Rule[]} */
export const rulesIn = (css) => {
  /** @type {Rule[]} */
  const rules = [];
  /** @type {string[]} */
  const inside = [];
  /** @type {(Rule | null)[]} */
  const open = [];
  let [part, line, from] = ['', 1, 1];
  const declare = () => {
    const rule = open.at(-1);
    const [, name, value] = part.match(/^\s*([\w-]+)\s*:\s*([\s\S]*?)\s*$/) ?? [];
    if (rule && name) rule.declarations.push({ name, value: value.replace(/\s*!important$/, ''), line: from });
  };
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      line += css.slice(i, end < 0 ? undefined : end).split('\n').length - 1;
      i = end < 0 ? css.length : end + 1;
      continue;
    }
    if (c === '"' || c === "'") {
      let end = i + 1;
      while (end < css.length && css[end] !== c) end += css[end] === '\\' ? 2 : 1;
      if (!part.trim()) from = line;
      part += css.slice(i, end + 1);
      line += css.slice(i, end + 1).split('\n').length - 1;
      i = end;
      continue;
    }
    if (c === '{') {
      const head = part.trim();
      if (head.startsWith('@') || (open.at(-1) === null && /^(from|to|[\d.]+%)/.test(head))) {
        inside.push(head);
        open.push(null);
      } else {
        const rule = { selectors: splitList(head), declarations: [], inside: [...inside] };
        rules.push(rule);
        open.push(rule);
      }
      part = '';
    } else if (c === '}') {
      declare();
      if (open.pop() === null) inside.pop();
      part = '';
    } else if (c === ';') {
      declare();
      part = '';
    } else {
      if (!part.trim() && !/\s/.test(c)) from = line;
      part += c;
    }
    if (c === '\n') line++;
  }
  return rules;
};

/** Splits at commas that aren't inside brackets. @param {string} text */
export const splitList = (text) => {
  const parts = [''];
  let deep = 0;
  for (const c of text) {
    if (c === '(' || c === '[') deep++;
    if (c === ')' || c === ']') deep--;
    if (c === ',' && !deep) parts.push('');
    else parts[parts.length - 1] += c;
  }
  return parts.map((one) => one.trim()).filter(Boolean);
};

/** An element, as far as a variable cares: its classes and attributes. @typedef {{ classes?: string[], attributes?: Record<string, string>, root?: boolean }} Element */

/** How much a simple selector weighs for an element, or null when it doesn't match or is more than this reads. @param {string} simple @param {Element} element */
const weigh = (simple, { classes = [], attributes = {}, root = false }) => {
  let [rest, weight] = [simple, 0];
  while (rest) {
    /** @type {RegExpMatchArray | null} */
    let found;
    if ((found = rest.match(/^:root/))) {
      if (!root) return null;
      weight++;
    } else if ((found = rest.match(/^(html|body)(?![\w-])/))) {
      if (!root) return null;
    } else if ((found = rest.match(/^\.([\w-]+)/))) {
      if (!classes.includes(found[1])) return null;
      weight++;
    } else if ((found = rest.match(/^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/))) {
      if (!Object.hasOwn(attributes, found[1]) || (found[2] !== undefined && attributes[found[1]] !== found[2])) return null;
      weight++;
    } else if ((found = rest.match(/^:(where|is)\(([^()]*)\)/))) {
      const all = splitList(found[2]).map((one) => weigh(one, { classes, attributes, root })).filter((one) => one !== null);
      if (!all.length) return null;
      if (found[1] === 'is') weight += Math.max(...all);
    } else return null;
    rest = rest.slice(found[0].length);
  }
  return weight;
};
/** The same for a whole selector and the last of a line of elements. @param {string} selector @param {Element[]} path */
const weighAll = (selector, path) => {
  const steps = selector.trim().split(/\s+(?![^([]*[)\]])/);
  let weight = weigh(steps[steps.length - 1], path[path.length - 1]);
  if (weight === null) return null;
  let at = path.length - 1;
  for (const step of steps.slice(0, -1).reverse()) {
    /** @type {number | null} */
    let one = null;
    while (one === null && --at >= 0) one = weigh(step, path[at]);
    if (one === null) return null;
    weight += one;
  }
  return weight;
};

/** Where a value was written. @typedef {{ value: string, rule: Rule, declaration: Declaration }} Written */

/** The variables of the last element, each with the place it comes from. @param {Rule[]} rules @param {Element[]} path @returns {Map<string, Written>} */
export const variablesFor = (rules, path) => {
  /** @type {Map<string, Written>} */
  const all = new Map();
  path.forEach((_, i) => {
    /** @type {Map<string, Written & { weight: number }>} */
    const own = new Map();
    for (const rule of rules) {
      if (rule.inside.some((one) => !one.startsWith('@layer'))) continue;
      const weights = rule.selectors.map((one) => weighAll(one, path.slice(0, i + 1))).filter((one) => one !== null);
      if (!weights.length) continue;
      const weight = Math.max(...weights) - (rule.inside.length ? 1000 : 0);
      for (const declaration of rule.declarations) {
        if (!declaration.name.startsWith('--') || (own.get(declaration.name)?.weight ?? -Infinity) > weight) continue;
        own.set(declaration.name, { value: declaration.value, rule, declaration, weight });
      }
    }
    for (const [name, written] of own) all.set(name, written);
  });
  return all;
};

const VAR = /var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\((?:[^()]|\([^()]*\))*\))*))?\)/;
/** Puts values where "var(--name)" is. Undefined if one is missing. @param {string} value @param {Map<string, { value: string }>} variables @returns {string | undefined} */
export const resolved = (value, variables) => {
  let text = value;
  for (let turns = 0; turns < 50; turns++) {
    const found = text.match(VAR);
    if (!found) return text.includes('var(') ? undefined : text.trim();
    const instead = variables.get(found[1])?.value ?? found[2]?.trim();
    if (instead === undefined) return undefined;
    text = text.replace(found[0], () => instead);
  }
  return undefined;
};

// ----------------------------------------------------------------- Colours

/** Red, green, blue and how solid it is, all from 0 to 1. @typedef {[number, number, number, number]} Colour */

/** The names esbuild leaves, because they are shorter than a code. It turns every other way to write a colour into one. */
const NAMES = /** @type {Record<string, string>} */ ({
  azure: 'f0ffff', beige: 'f5f5dc', bisque: 'ffe4c4', brown: 'a52a2a', coral: 'ff7f50', gold: 'ffd700', gray: '808080', green: '008000', grey: '808080', indigo: '4b0082', ivory: 'fffff0', khaki: 'f0e68c',
  linen: 'faf0e6', maroon: '800000', navy: '000080', olive: '808000', orange: 'ffa500', orchid: 'da70d6', peru: 'cd853f', pink: 'ffc0cb', plum: 'dda0dd', purple: '800080', red: 'ff0000', salmon: 'fa8072',
  sienna: 'a0522d', silver: 'c0c0c0', snow: 'fffafa', tan: 'd2b48c', teal: '008080', tomato: 'ff6347', violet: 'ee82ee', wheat: 'f5deb3',
});

/** @param {string} text As esbuild writes it. @returns {Colour | null} */
const read = (text) => {
  const code = text.match(/^#([0-9a-f]{3,8})$/i)?.[1] ?? (Object.hasOwn(NAMES, text.toLowerCase()) ? NAMES[text.toLowerCase()] : undefined);
  if (code) {
    const long = code.length <= 4 ? [...code].map((c) => c + c).join('') : code;
    if (long.length !== 6 && long.length !== 8) return null;
    const [r, g, b, a = 1] = (long.match(/../g) ?? []).map((two) => parseInt(two, 16) / 255);
    return [r, g, b, a];
  }
  return text === 'transparent' ? [0, 0, 0, 0] : null;
};
/** @param {string} value @returns {Promise<Colour | null>} */
const readOne = async (value) => {
  if (!value || /[{};]/.test(value)) return null;
  const mix = value.trim().match(/^color-mix\(\s*in srgb\s*,([\s\S]*)\)$/i);
  if (mix) return mixed(splitList(mix[1]));
  const { transform } = await import('esbuild');
  const { code } = await transform(`a{color:${value}}`, { loader: 'css', minify: true, target: 'chrome90', logLevel: 'silent' }).catch(() => ({ code: '' }));
  return read(code.trim().match(/^a\{color:(.*)\}$/)?.[1] ?? '');
};
/** @param {string[]} written @returns {Promise<Colour | null>} */
const mixed = async (written) => {
  const parts = await Promise.all(written.map(async (part) => {
    const share = part.match(/(?:^|\s)([\d.]+)%(?=\s|$)/);
    return { colour: await readOne(part.replace(share?.[0] ?? '', '').trim()), share: share ? Number(share[1]) / 100 : undefined };
  }));
  const [one, two] = parts;
  if (parts.length !== 2 || !one.colour || !two.colour) return null;
  const a = one.share ?? (two.share === undefined ? 0.5 : 1 - two.share);
  const b = two.share ?? 1 - a;
  if (!(a + b)) return null;
  const [first, second] = [one.colour, two.colour];
  const solid = (first[3] * a + second[3] * b) / (a + b);
  const at = (/** @type {0 | 1 | 2} */ i) => (solid ? (first[i] * first[3] * a + second[i] * second[3] * b) / (a + b) / solid : 0);
  return [at(0), at(1), at(2), solid * Math.min(1, a + b)];
};

/** Reads colours however they are written. null for one that can't be worked out here. @param {string[]} values */
export const readColours = (values) => Promise.all(values.map(readOne));

/** What you see when one lies on the other. @param {Colour} top @param {Colour} under @returns {Colour} */
export const over = ([r, g, b, a], [r2, g2, b2]) => [r * a + r2 * (1 - a), g * a + g2 * (1 - a), b * a + b2 * (1 - a), 1];

/** @param {Colour} colour */
export const hex = (colour) => `#${colour.slice(0, 3).map((part) => Math.round(part * 255).toString(16).padStart(2, '0')).join('')}`;

const linear = (/** @type {Colour} */ colour) => colour.slice(0, 3).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
const light = (/** @type {Colour} */ colour) => {
  const [r, g, b] = linear(colour);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** How far apart two colours are in light, from 1 to 21, as WCAG counts it. @param {Colour} a @param {Colour} b */
export const contrast = (a, b) => {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

// How red-green colour blindness changes what someone sees, for linear light.
// Machado, Oliveira and Fernandes, 2009, at full strength.
const BLIND = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
/** Björn Ottosson's Oklab, where distance is close to how different two colours look. @param {number[]} rgb */
const oklab = ([r, g, b]) => {
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
/** How different two colours look to someone who mixes up red and green: the smaller of the two kinds. 0 is the same, and 1 is black and white. @param {Colour} a @param {Colour} b */
export const apart = (a, b) => Math.min(...Object.values(BLIND).map((rows) => {
  const [one, two] = [a, b].map((colour) => {
    const rgb = linear(colour);
    return oklab(rows.map((row) => Math.min(1, Math.max(0, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))));
  });
  return Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]);
}));
/** The same for everybody else. @param {Colour} a @param {Colour} b */
export const different = (a, b) => {
  const [one, two] = [a, b].map((colour) => oklab(linear(colour)));
  return Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]);
};
