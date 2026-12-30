<!--
The guide to making a theme. It is also a part of the manual in the editor, without the pictures.
It follows the rules at the top of MANUAL.md.

cli/guide.test.ts does everything in here, in order. What a code block is for comes after its language:
  sh            typed in a terminal
  css light     lines to change under "Light slides" in my-look/theme.css
  css dark      the same under "Dark slides"
  css add       goes at the end of my-look/theme.css
  jsx path      a whole file, and also css path and json path
  text          lines for a talk
-->

# Make a theme

## Before you start

A theme is a small folder that says how slides look. You make one, change it, and use it in as many talks as you like. The words of a talk never change with its theme.

| Level | What you change | What you need |
| --- | --- | --- |
| [1. Colours](#level-1-colours) | Every colour, for light and dark slides | A text editor |
| [2. Fonts and surfaces](#level-2-fonts-and-surfaces) | Letters, paper, corners | A text editor, and some lines to copy |
| [3. A look of your own](#level-3-a-look-of-your-own) | Drawings behind the slides, where things go, charts, who stands there | Some CSS, and a little React |

Start with level 1, even if you want level 3. Each level ends with something that works, so you can stop at any of them.

### Make the folder

In a terminal, go to the folder where your talks are. If you have no talk yet, make one first:

```sh
ski new my-talk
```

Then make a theme and give it to that talk:

```sh
ski new-theme my-look --for my-talk
ski edit my-talk
```

The editor opens with your theme on. It looks like Ski (classic), because that is where it starts. The folder `my-look` has three files:

- `theme.css` has the colours, fonts and surfaces. This is the one you change.
- `index.js` has its name. You need it only for level 3.
- `README.md` says how to use the theme, for whoever gets it.

Leave the editor open. After each change to the theme, save the file and reload the page.

## Level 1: colours

No code. Open `my-look/theme.css` in any program that edits plain text. It has one line for each colour, with a few words that say what it is for:

```css
--ski-board: #ffffff;       /* the slide */
```

Change what is between the colon and the semicolon. A colour is a code, such as `#00796b`, or an English name, such as `teal`. Any colour picker gives you the code.

### Start with five

These decide most of what people see. Under **Light slides**, find these lines and change them:

```css light
--ski-board: #fefcf4;
--ski-ink: #10312b;
--ski-text: #2f4a44;
--alp-tip: #1f9e8a;
--alp-tail: #c2410c;
```

Save, and reload the page. The slides are warm paper now, with green words. The two colours that glow go from green to orange.

### Then the rest

Now the quieter ones: surfaces, labels, charts, code and the mountain on the title slide.

```css light
--ski-backdrop: #efe9da;
--ski-raised: #f6f0e1;
--ski-code: #f6f0e1;
--ski-line: #e2dac6;
--alp-groove: #e2dac6;
--ski-muted: #566a65;
--ski-link: #00695c;
--alp-run: #7b8f89;
--alp-series-1: #00796b;
--alp-series-2: #c2410c;
--alp-series-3: #4f46c8;
--alp-series-4: #b88400;
--ski-code-word: #00695c;
--ski-code-text: #a83a0c;
--ski-code-note: #566a65;
--ski-code-type: #7a4d00;
--ski-code-name: #4038b0;
--ski-code-number: #a83a0c;
--ski-code-mark: #7a4d00;
--ski-code-added: #00695c;
--ski-code-removed: #b3261e;
--alp-tint: #fdeadd;
--alp-far: #f3eedf;
--alp-lit-1: #e3ebdf;
--alp-lit-2: #d2e0d3;
--alp-lit-3: #bfd3c6;
--alp-dim-1: #a9c4b8;
--alp-dim-2: #93b3a7;
--alp-dim-3: #7fa396;
--ski-accent: #00695c;
--ski-focus: #00695c;
--ski-edge: #6f857f;
--ski-pressed: #d9ede6;
--sunguch-coat: #10312b;
--sunguch-tip: #1f9e8a;
--sunguch-tail: #c2410c;
```

### Dark slides

The second half of the file is for dark slides. They matter even if you only show light ones, because your own window starts dark during a talk. Don't turn the light colours round. Pick a very dark version of your main colour for the slide, and paler versions of the others for words.

```css dark
--ski-board: #0d211d;
--ski-backdrop: #071411;
--ski-raised: #16302a;
--ski-code: #16302a;
--ski-line: #28463f;
--alp-groove: #28463f;
--ski-ink: #f4fbf8;
--ski-text: #cfe0da;
--ski-muted: #9fb8b0;
--ski-link: #7fdcc8;
--alp-tip: #7fdcc8;
--alp-tail: #ff9a5c;
--alp-run: #6f8f86;
--alp-series-1: #35b8a0;
--alp-series-2: #f07b3f;
--alp-series-3: #9a93f5;
--alp-series-4: #ffd166;
--ski-code-word: #7fdcc8;
--ski-code-text: #ffb488;
--ski-code-note: #9fb8b0;
--ski-code-type: #ffd98a;
--ski-code-name: #b9b4ff;
--ski-code-number: #ffb488;
--ski-code-mark: #ffd98a;
--ski-code-added: #7fdcc8;
--ski-code-removed: #ff9a94;
--alp-tint: #33281c;
--alp-far: #132b26;
--alp-lit-1: #2f544b;
--alp-lit-2: #284a42;
--alp-lit-3: #224039;
--alp-dim-1: #1b352f;
--alp-dim-2: #172e29;
--alp-dim-3: #132722;
--ski-accent: #7fdcc8;
--ski-focus: #7fdcc8;
--ski-on-focus: #0d211d;
--ski-edge: #6f8f86;
--ski-pressed: #28463f;
--sunguch-coat: #dcebe6;
--sunguch-tip: #7fdcc8;
--sunguch-tail: #ff9a5c;
```

To see them, press **Slides: light** above the slide in the editor.

Do you want dark slides only? Put the same dark colours in both halves of the file.

### Check it

A colour that is pretty on your screen can be too weak on a projector. Ask Ski:

```sh
ski check-theme my-look
```

It says which words are hard to read, where the colour is written, and which chart colours look alike to people who mix up red and green. **To fix** is for things that don't work, and **Worth a look** is for you to decide.

![Four slides on warm paper: a title with a green mountain and an orange peak, a list, a chart with one bar in orange, and a closing slide](images/theme-colours.png)

That is a finished theme. The rest of this guide is for when you want more.

## Level 2: fonts and surfaces

Still no code of your own. You copy a few lines and change words in them.

### A font everybody has

The font lines are at the top of `theme.css`. Each is a list, and the first font that the computer has is used.

```css light
--ski-font-title: Georgia, "Times New Roman", serif;
```

Most computers have Georgia, but not all of them. The last word, `serif`, stands for whatever the computer has of that kind.

### A font of your own

A font that comes with your theme looks the same everywhere, also without the internet.

1. Get the font as a `.woff2` file, and read its licence. What licences say is under [Use and share it](#use-and-share-it).
2. Make a folder `fonts` in `my-look`. Put the font file in it, with its licence beside it.
3. Add these lines at the end of `theme.css`, with the name of your file. The name after `font-family` is yours to choose.

```css add
@font-face {
  font-family: "My words";
  src: url("./fonts/my-words.woff2") format("woff2");
  font-weight: 100 900;
}
```

4. Use that name in the list of fonts:

```css light
--ski-font-body: "My words", system-ui, sans-serif;
```

### Paper, corners and lines

A surface can have more than a colour. Lines like these go at the end of `theme.css`. Each one starts with the name of your theme, so it can't change any other.

This one puts small dots on every slide:

```css add
[data-ski-look="my-look"] .ski-canvas {
  background-image: radial-gradient(var(--ski-line) 3px, transparent 4px);
  background-size: 48px 48px;
}
```

This one gives the speech bubble square corners and a thicker edge:

```css add
[data-ski-look="my-look"] .ski-bubble {
  border-radius: 0;
  border-width: 0.12em;
}
```

A slide is always 1920 wide and 1080 high, and Ski makes it bigger or smaller to fit the screen. So `48px` is the same part of a slide everywhere.

Check it again after a change like this. `ski pictures` saves a picture of every step, which is a quick way to see the whole talk at once:

```sh
ski check-theme my-look
ski pictures my-talk
```

![The same four slides, with Georgia for the titles and small dots on the paper](images/theme-fonts.png)

## Level 3: a look of your own

Now you need code: CSS for where things go, and a little React for drawings. This page makes a theme that starts from nothing, so nothing of Ski (classic) is left in it.

Make a second one, so you keep the first:

```sh
ski new-theme my-poster --for my-talk
```

If the talk has a theme already, Ski leaves it as it is and says so. Change the word in `my-talk/talk.json` yourself:

```json my-talk/talk.json
{ "theme": "../my-poster" }
```

### The drawings

Rename `my-poster/index.js` to `index.jsx`, so it can hold drawings, and put this in it:

```jsx my-poster/index.jsx
import React from 'react';
import { sunguch } from 'ski-html/sunguch';

// Behind the title slide: a big sun, half off the slide.
const Title = () => (
  <svg viewBox="0 0 1920 1080" aria-hidden="true">
    <circle cx="1560" cy="980" r="620" fill="var(--poster-sun)" />
  </svg>
);

// Behind every slide: a line at the bottom that grows as the talk goes on.
const Edge = ({ scene, scenes, beat, beats }) => (
  <svg viewBox="0 0 1920 1080" aria-hidden="true">
    <rect y="1056" width="1920" height="24" fill="var(--ski-track)" />
    <rect y="1056" width={(1920 * (scene + (beat + 1) / beats)) / scenes} height="24" fill="var(--poster-sun)" />
  </svg>
);

export default {
  id: 'my-poster',
  name: 'My poster',
  dark: true,
  chart: {
    series: ['var(--poster-1)', 'var(--poster-2)', 'var(--poster-3)', 'var(--poster-4)'],
    highlight: 'var(--poster-1)',
    quiet: 'var(--poster-quiet)',
  },
  parts: { Title, Edge },
  character: sunguch,
};
```

`Title` and `Edge` are drawn over the whole slide, behind the words. `Edge` gets where the talk is, counted from 0. There are three more places for a drawing: `Box` goes around code and QR codes, `NumberLine` under a big number, and `Frame` over the edge of the board on a web page. Leave out what you don't need. If a drawing breaks, the slide shows without it.

### Colours and places

Put this in `my-poster/theme.css`, in place of everything there. A theme that starts from nothing uses `data-ski-theme` in front of its lines, not `data-ski-look`.

```css my-poster/theme.css
[data-ski-theme="my-poster"] {
  --ski-font-title: "Arial Black", Impact, system-ui, sans-serif;
  --ski-board: #fff8ec;
  --ski-backdrop: #f0e4cf;
  --ski-raised: #f8ecd8;
  --ski-code: #f8ecd8;
  --ski-ink: #1b1b3a;
  --ski-text: #33335a;
  --ski-muted: #5c5c7a;
  --ski-line: #e4d5ba;
  --ski-track: #e4d5ba;
  --ski-accent: #1b1b3a;
  --ski-link: #1f4fbf;
  --ski-focus: #1f4fbf;
  --poster-sun: #ff9f1c;
  --poster-1: #d1380a;
  --poster-2: #1f4fbf;
  --poster-3: #008577;
  --poster-4: #5b2a86;
  --poster-quiet: #77779a;
}
.ski-dark[data-ski-theme="my-poster"], .ski-dark [data-ski-theme="my-poster"] {
  --ski-board: #1b1b3a;
  --ski-backdrop: #101026;
  --ski-raised: #28284f;
  --ski-code: #28284f;
  --ski-ink: #fff8ec;
  --ski-text: #e4dfee;
  --ski-muted: #b3b0cc;
  --ski-line: #3c3c66;
  --ski-track: #3c3c66;
  --ski-accent: #fff8ec;
  --ski-link: #9dbcff;
  --ski-focus: #9dbcff;
  --poster-sun: #e07a00;
  --poster-1: #ff7a45;
  --poster-2: #8fb0ff;
  --poster-3: #ffd45e;
  --poster-4: #b05fe0;
  --poster-quiet: #8c8cb8;
}

/* Where things go on the 1920 x 1080 slide */
[data-ski-theme="my-poster"] .ski-canvas .ski-scene-title { font-size: 104px; text-transform: uppercase; }
[data-ski-theme="my-poster"] .ski-canvas .ski-beat .ski-text { font-size: 52px; }
[data-ski-theme="my-poster"] .ski-canvas-content { align-items: flex-start; padding: 120px 60px 120px 120px; }
[data-ski-theme="my-poster"] .ski-canvas-title .ski-canvas-content { align-items: center; }
[data-ski-theme="my-poster"] .ski-canvas-title .ski-scene-title { max-width: 1100px; font-size: 168px; }
```

These are the parts of a slide you can move:

| Class | What it is |
| --- | --- |
| `.ski-canvas` | The whole slide |
| `.ski-canvas-title` | Also on the first slide, if the theme has a `Title` and the slide has only plain words |
| `.ski-canvas-content` | The room for words. Its padding says how far from the edges |
| `.ski-scene-title` | The title of a slide |
| `.ski-text` | Words, lists and tables |
| `.ski-chart`, `.ski-number`, `.ski-code`, `.ski-qr` | A chart, a big number, code in a `Box`, a QR code |
| `.ski-canvas-character` | Whoever stands beside the slide |
| `.ski-canvas-left`, `.ski-canvas-two` | Also on a slide where they stand on the left, or where there are two |
| `.ski-bubble` | What they say |

Look at all of it, in light and in dark:

```sh
ski check-theme my-poster
ski pictures my-talk
ski pictures my-talk --dark --out my-talk-dark
```

![The poster look: heavy capitals on cream, an orange sun behind the title, a line along the bottom that grows, and a chart on a dark slide](images/theme-poster.png)

Everything a theme can hold is in [the reference](REFERENCE.md#themes).

### When one slide goes into the next

[Transitions](MANUAL.md#transitions) belong to the talk, and a theme can't change them. They work with any theme. While one runs, the drawing at the edge stays, the drawing of the title fades, and an animation you gave to new things on a slide is skipped, so nothing moves twice.

## Who stands there

A theme has a usual mascot, or none. A talk can always choose for itself, and a new talk starts without one on its slides.

- **Sunguch.** A theme made from Ski (classic) has the hare already. Its colours are the lines that start with `--sunguch-`. Sunguch is free to reuse, like the code.
- **Nobody.** In `index.js`, add the line `character: undefined,` under the others. For one talk only, no change to the theme is needed: see [Mascots](MANUAL.md#mascots).
- **Your own.** This needs React, and a drawing.

### A mascot of your own

It is a folder of its own, so it can stand in any theme. This one is a round face with two poses. Write it as `my-dot/index.jsx`:

```jsx my-dot/index.jsx
import React from 'react';

const POSES = { calm: 'M70 130Q100 150 130 130', wow: 'M85 135a15 18 0 1 0 30 0a15 18 0 1 0 -30 0' };

const Dot = ({ cues }) => (
  <svg viewBox="0 0 200 200" role="img" aria-label="Dot">
    <circle cx="100" cy="100" r="90" fill="var(--dot-skin, #ff9f1c)" />
    <circle cx="72" cy="85" r="9" /><circle cx="128" cy="85" r="9" />
    <path d={POSES[cues.pose] ?? POSES.calm} fill="none" stroke="#000" strokeWidth="8" strokeLinecap="round" />
  </svg>
);

export default {
  id: 'dot',
  name: 'Dot',
  Component: Dot,
  shows: (cues) => cues.pose !== null,
  cues: {
    pose: {
      label: 'Pose',
      options: [{ value: 'calm', label: 'Calm' }, { value: 'wow', label: 'Wow' }, { value: 'none', label: 'Hidden' }],
      start: 'calm',
      lasts: 'scene',
      read: (written) => {
        const pose = written.toLowerCase();
        if (pose === 'none') return { value: null };
        return pose in POSES ? { value: pose } : { problem: `"${written}" is not a pose. Choose calm, wow or none.` };
      },
    },
  },
};
```

Draw it looking to the left, into the slide. On the left side of a slide Ski turns it round.

Then tell the project about it. This file goes beside your talks, and is called `package.json`:

```json package.json
{
  "private": true,
  "ski": {
    "characters": { "dot": { "from": "./my-dot" } }
  }
}
```

Now any talk here can ask for it. In the editor, choose Dot in the **Mascot** box. In the text file it looks like this:

```text
:: scene A question
:: mascot on
:: character dot
:: pose wow
:: line Is that all?
- One folder, two poses
```

To make it the usual one of your theme, import it in `index.js` and write `character: dot`.

## Use and share it

You don't need a copy of Ski's code to make a theme. With `ski` installed, a theme is a folder anywhere on your computer.

### In one talk

`--for` writes one line in the talk's `talk.json`. You can also try a theme once, without writing anything:

```sh
ski edit my-talk --theme ./my-look
```

### In all your talks

Run this in the folder that holds your talks and themes. It needs a `package.json` there. If you have none, make one with only `{}` in it.

```sh
ski new-theme my-look --add
```

Now each talk can choose it, in the editor under **Theme**, or with this line above its first slide:

```text
:: theme my-look
```

To make it the look of every talk that doesn't choose one, add `"theme": "./my-look"` under `"ski"` in that file.

### From your own copy of Ski

If you work in a fork of the repository, nothing is different: run `node cli/ski.mjs` where this guide says `ski`. Keep your themes outside the fork, or you have to carry them through every update. A fork is only for changing Ski itself.

### Give it to someone

- **A folder.** Send the whole folder, as it is or as a zip. They put it beside their talk and run `ski new-theme my-look --for my-talk`.
- **A package.** Add a `package.json` to the theme's folder, and people can install it with npm and write its name as their theme:

```json my-look/package.json
{
  "name": "my-look",
  "version": "1.0.0",
  "type": "module",
  "exports": { ".": "./index.js" }
}
```

A theme can hold code, and that code runs in your slides. Only use one from somebody you trust.

A talk doesn't need any of this to travel. `ski pack` puts the theme and its fonts inside the page it makes.

### Fonts and licences

A font is somebody's work, and its licence says what you may do.

- **SIL Open Font License.** You may use it, change it and give it away with your theme. Put the licence text, often called `OFL.txt`, beside the font.
- **Fonts that came with your computer,** such as Georgia or San Francisco. You may use them in your slides. You may not put their files in a theme you give away. Write their name, and let each computer use its own.
- **Fonts you paid for.** Read the licence. Many don't allow a copy in something others can open, and a packed talk has the font inside it.

What you make from Ski (classic), Sunguch included, starts from drawings and colours under the Apache License 2.0. You may change them and share them, also in things you sell. Keep the licence with them, and say that you changed them. What you draw yourself is yours.

## When a theme looks wrong

Run `ski check-theme my-look` first. It finds most of what is below.

- **Nothing changed.** Reload the page. Then look at the top of the slide's half of the file: the word in `[data-ski-look="…"]` has to be the `id` in `index.js`.
- **One line does nothing.** A line without a semicolon at its end breaks the next one too.
- **Only light slides changed.** Dark ones have their own half of `theme.css`.
- **The font is right on your computer and wrong on another.** The theme has the font's name and not its file. See [A font of your own](#level-2-fonts-and-surfaces).
- **"This theme can't be used yet".** There is a mistake in `index.js` or `index.jsx`, and the message says on which line.
- **Everything is wrong.** Delete a line, and Ski (classic) fills it in. Or run `ski new-theme` again with another name, and copy your colours over.
