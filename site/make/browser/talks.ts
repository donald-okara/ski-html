// The talk the home page shows, from its first slide to its last. It is made up, like every number in it, and about
// plants, because anybody can follow that: the page is for people who may not write code.
export const TITLE = 'How to keep a plant alive';
export const WORDS = 'Three things I wish I had known';

const CHART = `:: scene Most of mine drowned
\`\`\`chart
type: bar
Too much water: 7
Too little light: 3
Forgotten: 1
highlight: Too much water
note: Made-up numbers. Real regret.
\`\`\``;

/** Without Sunguch, so the bars get the whole slide. */
const CHART_ALONE = CHART.replace('\n', '\n:: mascot off\n');

/** The same three slides on the first screen and where light meets dark. */
export const PLANT = `:: scene ${TITLE}
:: mascot off
${WORDS}

:: scene Why mine kept dying
:: mascot on
:: pose surprised
- Too much water
- Too little light
- A pot with no hole

${CHART_ALONE}`;

export const EXAMPLES = [
  { name: 'Chart', text: CHART },
  { name: 'Code', text: `:: scene Or let a computer do it
\`\`\`js
if (soil.isDry()) {
  water(plant);
}
\`\`\`` },
  { name: 'QR code', text: `:: scene Take the list home
Scan it now, read it later.

:: qr example.com/plants` },
];

/** What Sunguch can do, in words anybody knows. The guide has the names that Ski uses. */
export const FRIEND = [
  ['Wave', 'hello', 'Hello!', 'I have killed eleven plants.'],
  ['Think', 'think', 'What went wrong?', 'You have ten seconds to guess.'],
  ['Cheer', 'celebrate', 'Number twelve is alive', 'It even has a new leaf.'],
].map(([name, pose, title, words]) => ({ name, text: `:: scene ${title}\n:: mascot on\n:: pose ${pose}\n${words}` }));

export const WINDOWS = `:: time 10

:: scene Why mine kept dying
:: mascot on
:: pose explain
- Too much water

:: say
Ask who has done this. Everyone has.

:: beat
- Too little light

:: say
Point at the window.

:: beat
- A pot with no hole

:: say
Hold up the pot. Wait for the laugh.

${CHART_ALONE}

:: say
Only one bar is bright. Say why.

:: scene So, water less
:: mascot on
:: pose point
Put a finger in the soil first.

:: say
Slow down here. This is the one thing to remember.
`;
