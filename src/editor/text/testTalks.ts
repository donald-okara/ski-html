import type { Cues } from '../../format';
import type { Theme, ThemeChoice } from '../../theme';

// Made-up words and random talks, for tests only.

export const cues: Cues = {
  mood: {
    start: 'calm', lasts: 'scene', label: 'Mood', options: [{ value: 'calm', label: 'Calm' }, { value: 'loud', label: 'Loud' }, { value: 'none', label: 'Hidden' }],
    read: (written) => (written === 'none' ? { value: null } : ['calm', 'loud'].includes(written) ? { value: written } : { problem: `No mood "${written}".` }),
  },
  hat: { start: 'cap', lasts: 'deck', read: (written) => (written ? { value: written } : { value: 'cap', problem: 'Which hat?' }) },
};

const look = (name: string, words: Cues): Theme => ({ name, id: name.toLowerCase(), cues: words });
/** Two plain themes that know different words. A talk without ":: theme" gets the first. */
export const day = look('Day', cues);
export const night = look('Night', { moon: { start: 'full', lasts: 'scene', read: (written) => ({ value: written }) } });
export const themes: ThemeChoice[] = [day, night].map((theme) => ({ id: theme.id!, name: theme.name, cues: theme.cues, theme }));

/** The same numbers every time, so a failure can be found again. */
const random = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

const LINES = [
  ':: scene One', '::scene Two', ':: scene', '   :: scene   Three  ', ':: beat', ':: beat', ':: beat extra', ':: say', ':: say', ':: say Hello there', ':: time 2', ':: time 1:30', ':: time soon', ':: transition fade',
  ':: mood loud', ':: mood none', ':: mood odd', ':: hat top', ':: theme day', ':: theme night', ':: theme fog', ':: theme', ':: character off', ':: character', ':: mascot on', ':: mascot off', ':: transition spin', ':: hide mascots', ':: line Hello', ':: line', ':: moon new', ':: demo list', ':: demo list live', ':: demo', ':: qr example.com', ':: qr', ':: voice a.m4a', '::std is C++', '\\:: scene no', '    :: scene no',
  '```', '```', '```', '```kotlin', '~~~', '````', '```chart', '```chart\ntype: bar\nBefore: 1\n```', '```chart\nnonsense\n```', '  ```\n  indented\n  ```', '```js\nlet a;\n```',
  ':: say\nHello\n```\nval x', ':: say\nHello\n```chart\nBefore: 1\n```\n```js\nlet a;\n```',
  '', '', '', '', 'Hello **there**', '- one', '- two', '![A](images/a.png)', '![](b.png) and words', '# Big', '> quote', '| a | b |\n| - | - |', '<div>', '[ref]: x.png', '\t', '  ',
];

export const randomTalks = function* (count: number) {
  const next = random(7);
  for (let i = 0; i < count; i++) {
    const end = ['\n', '\n', '\r\n', '\r'][Math.floor(next() * 4)];
    let text = next() < 0.05 ? '\uFEFF' : '';
    const length = Math.floor(next() * 24);
    for (let n = 0; n < length; n++) text += LINES[Math.floor(next() * LINES.length)] + (n === length - 1 && next() < 0.5 ? '' : end);
    yield text;
  }
};
