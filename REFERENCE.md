# Ski, for people who write code

The [README](README.md) shows what Ski is. This page has every line of the format, the React components and themes.

Write one text file. Get slides, a presenter window and a page people can read.

Ski is a set of React components and a command. It comes with a look called Ski (classic), a snow hare called Sunguch, and room for a look of your own. It needs React 19 and a bundler, such as Vite. It doesn't need Tailwind.

## Use it

```tsx
import { AudienceWindow, parseDeck, Player, PresenterWindow, SkiProvider } from 'ski-html';
import { alpenglow } from 'ski-html/alpenglow';
import 'ski-html/ski.css';
import 'ski-html/alpenglow/theme.css';

const deck = parseDeck(text, { cues: alpenglow.cues });

<SkiProvider theme={alpenglow}>
  <Player deck={deck} />
</SkiProvider>
```

| Component | What it shows |
| --- | --- |
| `Player` | One scene at a time, for a reader. Click, scroll, swipe or use the arrow keys |
| `Article` | Every scene on one page |
| `AudienceWindow` | The 1920x1080 stage, scaled to fit the window |
| `PresenterWindow` | The script, a timer and the next step. Give it the same `id` as the `AudienceWindow` to keep them in step |

`ski-html/format` has the parser alone, without React. `parseDeck` never throws. Mistakes come back in `problems`, with line numbers. To publish slides without the speaker's notes, use `audienceDeck(text)`: it makes a deck with only what a slide shows, or says in `stop` why it can't. What a character says is part of the slide. `people` lists whoever is on one, and a character's `shows` in the options tells it when one is hidden.

## The format

Markdown, plus a few lines that start with `::`.

| Line | What it does |
| --- | --- |
| `:: scene Title` | Starts a scene |
| `:: beat` | What follows appears on the next press |
| `:: say` | Your script, up to the next beat or scene. It goes last. Readers and the stage never show it, but it stays in the text file |
| `:: demo name` | Shows a component from `demos`. After the name of a Compose demo you can add `live`, `clip` or `still`, and a phone: `pixel-8`, `galaxy-s26`, `iphone-17`, `pixel-fold` or `no-frame` |
| `:: qr address` | Shows a QR code. It is drawn on the spot, so it needs no network |
| `:: theme ski` | Above the first scene, the look of every slide. See [Themes](#themes) |
| `:: character name` | Above the first scene, who usually stands beside the slides. In a scene, who stands there. See [Mascots on a slide](#mascots-on-a-slide) |
| `:: mascot on`, `:: mascot off` | In a scene, whether anyone stands there. Above the first scene, what every other scene does |
| `:: hide mascots` | Above the first scene, hides them on every slide and forgets nothing |
| `:: line Hello` | What the character says in this step, in a speech bubble |
| `:: transition fade` | How a scene comes in on the stage: `none`, `fade`, `slide` or `morph`. Above the first scene, for every scene. In a scene, for that one. See [Transitions](#transitions) |
| `:: time 20` | For talks. Above the first scene, the length of the talk in minutes. Inside a scene (`:: time 2:30`), how long to spend on it |

To show a line that starts with `::`, write `\::`.

A code block takes the colours of the language written after its three marks: ```` ```kotlin ````. Ski knows Shell, C, C++, C#, CSS, Dart, Diff, Dockerfile, Go, GraphQL, Groovy, HTML, Java, JavaScript, JSON, JSX, Kotlin, Lua, Markdown, MySQL, PHP, PostgreSQL, Python, Ruby, Rust, Scala, SCSS, SQL, SQLite, Swift, TOML, TSX, TypeScript, XML and YAML, and their usual short names, such as `kt`, `py` or `postgres`. Gradle files are `kotlin` or `groovy`. Any other language shows in one colour. [highlight.js](https://highlightjs.org) reads the code, with some rules of Ski's own.

A chart is a code block marked `chart`. `type` is `bar`, `line` or `number`.

    ```chart
    type: bar
    title: Frame time
    unit: ms
    Before: 42
    After: 7
    highlight: After
    ```

`x: v1, v2, v3` names the points of a line chart, or the groups of a bar chart. Each other line is then one series, up to four. A `number` chart takes a `value`. `title`, `unit` and `note` are optional.

## Give a talk

```
ski new my-talk
ski edit my-talk
```

The first makes a folder from the [starter](starter/). The second opens [the editor](#the-editor), which has a manual inside. To see everything at once, open [samples/start-fast](samples/start-fast/talk.md). To give the talk:

```
ski present my-talk
```

Your browser opens your window, and your window opens the audience's. Drag that one to the projector, click it and press `F`. Everything comes from your disk and only this computer can reach it, so it needs no network. From a copy of this repository, the command is `node cli/ski.mjs present my-talk`.

**Your window** has the notes, a countdown, the slides before and after, contents, flashcards and every control. Press `C` for all the keys. **The audience's window** only ever shows the slide or the whiteboard.

- Either window can lead, and they stay together. Reload or close one and it comes back to the same place, with the clock still right. A talk is forgotten after 12 hours, or when you press Start again.
- The clock counts down from `:: time` and says how far ahead or behind you are. Scenes without a time share what is left equally. It starts with your first move.
- Clickers work: Page Up and Page Down always move, even while you type or a demo has the keyboard. `B` and `.` blank the audience's screen.
- If the theme has both light and dark, your window starts dark and the slides start light. `D` or the look button switches only the window you use it in, with everything in it. The **Slides** button at the top of your window switches the audience's. Reloading and Start again keep both choices.
- A live Compose demo runs once, on the slides, and your window shows a moving picture of it. Tap, drag, scroll and type on the picture, and it happens in that one demo. The audience sees a small dot where you press. Exports from before this work too. It needs both windows in one browser on one computer.
- The whiteboard follows the window it is in. Its own light or dark button sets both windows; press it again to follow once more.
- Edited the text? Reload the window.

`ski pack my-talk` writes a folder that opens with a double-click, for a computer with no Ski. Demos play as clips there, because browsers block the live ones. `ski present` works on that folder too.

A talk folder can have a `talk.json`:

| Field | What it does |
| --- | --- |
| `title` | The name of the talk |
| `theme` | `alpenglow` (the usual one), `plain`, or a package or folder with a theme as its default export. `talk.css`, or else `theme.css`, is read from beside it |
| `demos` | A file with your own demos as its default export |
| `artifacts` | Where the exported Compose demos are, if not in `artifacts/` |
| `id` | Two copies with the same `id` share a place and a clock |

To share `theme`, `demos` and `artifacts` between all the talks in a project, put them under `"ski"` in its `package.json`. `--theme`, `--demos` and `--artifacts` win over both. Run `ski help` for the rest, and `ski help present` for one command. In the folder of a talk, `ski present` is enough.

To build a packed talk on a web page, see `fillPage` in `ski-html/page` and `zip` in `ski-html/zip`.

Three commands help before the talk:

| Command | What it does |
| --- | --- |
| `ski check my-talk` | Lists mistakes in the text with their lines, slides with too much on them, and gaps marked `[TODO: …]`. It ends with code 1 if there is something to fix |
| `ski pictures my-talk` | Saves a PNG of every step and one of all of them. `--slide 3` for one slide, `--dark` for the dark look. The notes are never in them. It uses the Chrome, Edge, Brave or Chromium on the computer, or the one in `SKI_BROWSER` |
| `ski manual charts` | Prints a page of the manual, or searches it |

## Skills for AI assistants

`skills/` has instructions for assistants that can read files, one folder for each job, in the [Agent Skills](https://agentskills.io) format. `ski skills` lists them, and `ski skills add all --for claude` copies them into the project: to `.claude/skills` for Claude Code, and to `.agents/skills` for `codex`, `cursor`, `gemini`, `vscode` and `opencode`. It writes nothing else, and it leaves a copy you changed as it is.

## The editor

`ski edit my-talk` opens an editor in your browser: the slides, what is on each one, what shows on each press, notes, times and themes. Press **Help** for [the manual](MANUAL.md).

- **It fits the window.** A wide one has three columns. In a narrow one the slide stays in view, with one panel at a time.
- **The text file is the talk.** The editor reads it and writes it, and keeps nothing anywhere else. Opening a talk changes nothing, and an edit changes only the lines it is about. Lines Ski doesn't know stay as they are.
- **It never overwrites someone else's change.** If the file changed on the disk, you choose which version to keep. If the browser or the command stops, unsaved words come back.
- **It is only for this computer.** It answers on 127.0.0.1, to its own page, and can only change files in the talk's folder.

If the talk is in a git repository, **Versions** saves it as a commit with this talk's files and nothing else, and brings earlier ones back as new commits. It needs git 2.31 or newer.

A project can add its own steps to that box, such as copying a talk to a shared folder. Name a file in `package.json`, as `"ski": { "editor": "./tools/editor.mjs" }`:

```js
export const author = { name: 'Team', email: 'team@example.com' }; // signs the versions, if you want
export const leave = ['copied.json']; // files in the talk's folder that aren't part of it, if you want
export default (talk, versions) => ({
  title: 'Shared folder',
  state: async () => ({ says: ['No copy yet.'], actions: [{ id: 'copy', name: 'Copy', title: 'Copy this talk?', says: ['The team can open it.'], yes: 'Copy it', seal: '1' }] }),
  run: async (id, { seal, field }) => ({ says: 'Copied.' }),
});
```

The editor asks about every action in your words before it calls `run`. All the parts are in `cli/editVersions.mjs`.

A theme's words show up as choices. Give each one a `label` and `options`:

```tsx
cues: {
  dot: { start: 'calm', lasts: 'scene', label: 'Dot', options: [{ value: 'calm', label: 'Calm' }, { value: 'jump', label: 'Jumping' }], read },
}
```

A `manual.md` beside a theme's stylesheet becomes part of the manual while that theme is on. The same goes for a character. When a talk can choose between themes, all but one of them need an `id`, because they share the editor's page.

Ways to work on a talk are in `src/editor/views.ts`, and the changes they make to the text are in `src/editor/text/`. A new view gets the text and gives back a new one.

## Demos

```tsx
<SkiProvider demos={{ counter: Counter }}>
```

A demo is a component. It gets `stage`, true on the big stage, and `shown`, false until its step appears.

For a demo built in Compose, use `ComposeDemo`. It plays a clip on the stage, or runs the real app if the writer asks with `:: demo name live`. If the app doesn't work, the clip plays, and if the clip doesn't work, the still shows. The [Gradle plugin](compose-plugin/README.md) makes them from your own app. A full screen has a phone around it, and stands beside the words of its scene. You choose which: a video and a still come by themselves, and live is something you ask for. `artifact.json` says what a demo is: its size, which versions it has and why not the others, and where its live build is, so demos of several apps can share a talk.

## Ski (classic) and Sunguch

The look is called Alpenglow in the code. One thing on each slide glows: the peak, the newest point, the bar or the line that matters. Two ski tracks down the side show how far along you are. It has a light and a dusk version.

- **A title slide** is the first scene, with a title and only plain words.
- **Code** can have a name, a note and lines that stand out: ```` ```js start.js "The screen never waits" {5} ````.
- **Sunguch** is a snow hare whose ears and legs are one pair of skis.

| Pose | When to use it |
| --- | --- |
| `:: pose rest` | Listening. Every scene starts here |
| `:: pose hello` | A greeting |
| `:: pose point` | Look at this |
| `:: pose explain` | Going through something |
| `:: pose think` | A question, or a problem |
| `:: pose surprised` | A number nobody expected |
| `:: pose celebrate` | It worked |
| `:: pose typing` | Writing code, or doing the work |
| `:: pose goodbye` | The end |

`:: pose none` hides Sunguch from that step to the end of the scene. `:: mascot off` leaves a slide without Sunguch, and the words get the room. See [Mascots on a slide](#mascots-on-a-slide). Every move plays once. For people who ask their computer for less motion, each pose is a still picture.

To change a colour, make a folder with two files and name it in `talk.json` as `"theme": "./my-look"`:

```js
// my-look/index.js
import { alpenglow } from 'ski-html/alpenglow';
import 'ski-html/alpenglow/talk.css';

export default { ...alpenglow, id: 'my-look', base: 'ski', name: 'My look' };
```

```css
/* my-look/theme.css */
[data-ski-look='my-look'] { --sunguch-coat: #0d4f4f; --alp-tail: #d6336c; --sunguch-tail: #d6336c; }
.ski-dark[data-ski-look='my-look'], .ski-dark [data-ski-look='my-look'] { --alp-tail: #ff8fb5; }
```

`base` says whose stylesheet it starts from. Its own rules go inside `[data-ski-look="my-look"]`, so Ski (classic) keeps its colours when a talk can choose between the two. Every colour is a variable at the top of [theme.css](themes/alpenglow/theme.css). Colours under `.ski-dark` are the dusk ones.

`<SunguchArt pose="point" seconds={0.8} />` draws one moment of a move, worked out from the time alone, for a video. `Stage` takes `time` and does the same for a whole slide.

## Themes

[The guide to making a theme](THEMES.md) goes from changing colours to a look of your own. `ski new-theme my-look` makes the folder and `ski check-theme my-look` checks it. This part lists what a theme can hold.

Colours, type and surfaces are CSS variables. They are listed at the top of [ski.css](src/ski.css). Set your own in a stylesheet that loads after it:

```css
:root {
  --ski-accent: rebeccapurple;
  --ski-font-title: 'Your font', sans-serif;
}
```

Code has nine colours. A theme that sets none gets them from its other colours. Keep each one readable on `--ski-code`, and on the lines that stand out:

| Variable | What it colours | Without it |
| --- | --- | --- |
| `--ski-code-word` | Key words | `--ski-link` |
| `--ski-code-text` | Text in quotes | `--ski-good` |
| `--ski-code-note` | Comments | `--ski-muted` |
| `--ski-code-type` | Types, tags and selectors | A mix of `--ski-link` and `--ski-good` |
| `--ski-code-name` | Functions, attributes and settings | A mix of `--ski-link` and `--ski-ink` |
| `--ski-code-number` | Numbers | `--ski-code-text` |
| `--ski-code-mark` | Annotations, and lines such as `#include` | `--ski-code-type` |
| `--ski-code-added`, `--ski-code-removed` | The two sides of a diff | `--ski-good`, `--ski-warning` |
| `--ski-code-here` | Behind a line that stands out | A little of `--ski-accent` |

A site gets the rules of a language from its own files the first time a slide shows it. To have them earlier, call `loadLanguages('kotlin', 'sql')`. A talk carries the rules of its own languages, so it needs no network.

The rest is an object:

```tsx
const theme = defineTheme({
  name: 'dot',
  accents: ['#7a2ea0', '#00695c'],
  character: { Component: Dot, shows: (cues) => cues.dot !== null },
  cues: {
    dot: { start: 'calm', lasts: 'scene', read: (written) => ({ value: written === 'none' ? null : written }) },
  },
});

<SkiProvider theme={theme}>
```

| Field | What it does |
| --- | --- |
| `accents` | Colours that scenes take turns with |
| `chart` | Series colours, an SVG filter to lay over the marks, and paints for the highlighted bar and the rest |
| `id` | For a stylesheet whose every rule starts with `[data-ski-theme="id"]`. Ski then puts that around its views, so two looks can share a page |
| `base` | The `id` of the theme this one starts from. Ski then puts `data-ski-theme` with that id and `data-ski-look` with its own around its views |
| `parts` | Drawings for the reader's frame, the line under a big number, the slide's edge (`Edge`, which gets the scene and step), the title slide (`Title`), and a box around code and QR codes (`Box`). `NotchFrame` is a ready-made box that draws itself |
| `character` | Who stands beside the scene when the text doesn't say. See [Characters](#characters) |
| `dark` | `true` if a light theme's stylesheet also has dark colours under `.ski-dark`. In a talk, your window then starts dark |
| `light` | The same for a theme that starts dark: its light colours go under `.ski-light`. In a talk, the slides then start light |
| `cues` | New `::` words. The one above adds `:: dot jump`. Pass them to the parser too: `parseDeck(text, { cues: theme.cues })` |

Everything is optional. If a part breaks, the slide shows without it.

### Let a deck choose

Give the same list to the parser and the provider. `:: theme night` then picks from it, and a deck without that line gets `theme`:

```tsx
const themes = [{ id: 'night', name: 'Night', cues: nightCues, load: () => import('./night') }];

parseDeck(text, { cues, themes });
<SkiProvider theme={theme} themes={themes}>
```

A look is fetched only when a deck asks for it. Words that belong to another look are skipped without a warning, so a writer can switch and switch back. `withTheme(text, 'night')` changes that one line.

For `ski present` and `ski pack`, list them under `"ski"` in the project's `package.json`. `words` names the `::` words that only that look has:

```json
"themes": { "night": { "from": "./night", "words": ["moon"] } }
```

## Characters

Who stands beside the slides is its own choice, separate from the theme. A theme has a usual one, and `:: character name` above the first scene picks another from the list you give. Which slides they stand on is in [Mascots on a slide](#mascots-on-a-slide).

```tsx
const characters = [{ id: 'fox', name: 'Fox', cues: foxCues, load: () => import('./fox') }];

<SkiProvider theme={theme} themes={themes} characters={characters}>
parseDeck(text, wordsFor({ theme, themes, characters }));
```

A character is `{ id, name, Component, shows, cues }`. Its `cues` are the words that belong to it, such as `:: pose`. They follow the character into any theme, and wait in the text while someone else is on the slides. A theme names its usual character in `character`, and an entry in `themes` that isn't loaded yet names it by id.

For an editor:

| Function | What it gives |
| --- | --- |
| `charactersIn(ski)` | Everyone a writer can pick, with the usual ones of the themes. Show a picker when there are two or more. `ski` is what `useSki()` returns |
| `characterIn(text, wordsFor(ski))` | `{ id, usual, written, off }`: who is on the slides, who would be without the line, what the line says, and whether they are hidden |
| `withCharacter(text, id)` | The same text with another one. `'off'` hides them, and `null` takes the line out |
| `changeTheme(text, id, wordsFor(ski))` | Another theme and the same character. It writes the `:: character` line if the new theme would have brought someone else. Use it in place of `withTheme` |

An unknown name leaves the usual character, and `problems` says so. A character's stylesheet can size it for a theme with `.ski-character[data-character="fox"]`.

For `ski present` and `ski pack`, list them under `"ski"` in `package.json`. `character.css` is read from beside each one:

```json
"characters": { "fox": { "from": "./fox", "words": ["hat"] } }
```

## Transitions

Without a line, a scene is there at once. `:: transition fade` above the first scene changes that for all of them, and in a scene, above its first `:: beat`, for how that one comes in.

| Name | What happens |
| --- | --- |
| `none` | Nothing moves |
| `fade` | One scene fades into the next |
| `slide` | The next one comes from the right, and from the left when you go back |
| `morph` | What is on both scenes moves to its new place, and the rest fades: the same demo, picture, title, paragraph, list, chart or code |

- Going back undoes the transition of the later scene. Steps, and jumps to a scene further away, change at once.
- A key never waits. The new scene is there from the start, and pressing again ends the movement.
- With `morph`, a live Compose demo keeps running and a clip plays on. A browser without `moveBefore` moves the picture of a live demo, and starts the app again.
- Only the audience's window (`TalkSlides`, `AudienceWindow`) and `TalkView` have transitions. The presenter's window, the article and the reader change at once, and so does everything for people who ask their computer for less motion.

## Mascots on a slide

One rule covers these lines: above the first scene a line is about the whole deck, and in a scene it is about that scene. Put it above the scene's first `:: beat`.

```
:: character fox
:: mascot off

:: scene The words get the whole width
Hello

:: scene Two views of one bug
:: mascot on
:: character fox left, sunguch right
:: pose fox point
:: line fox: It works on my laptop.

:: beat
:: pose sunguch surprised
:: line sunguch: It fails on my phone.
```

| Line | What it means |
| --- | --- |
| `:: mascot off` above the first scene | Nobody stands on a slide that doesn't ask for it. `ski new` writes this line. Without it, or with `on`, the character is on every slide |
| `:: mascot on` or `off` in a scene | An exception for that scene. The line above the first scene never changes it |
| `:: hide mascots` | Hides them everywhere, also where a scene says `on`. Take the line out and every choice is back. `:: character off` does the same, but has no room for a name |
| `:: character fox left` | Someone else, or another side, for that scene. Without a side it is the right |
| `:: character fox, sunguch` | Two on one slide. Without sides, the first is on the left |
| `:: pose sunguch think` | A character's word with a name says whose it is. Without a name it is for the first one who has that word |
| `:: line sunguch: Hello` | What one of them says. One line for each step. Without a name, the first one says it |

Whoever has the line moves, and the other gets `listening: true` and stands still. Without a line, whoever has a new pose moves. The bubble wraps up to three lines, then its letters shrink to half size. On an upright phone the reader puts the bubble above the two. `Stage` reports that in `onLineFit`, with 0 when the end is cut off.

These lines are for decks and talks. A video shows mascots by default, whatever `:: mascot` says above the first scene, so that a talk can become a video without a change. Ski has no view for videos yet, so nothing reads that today.

In `parseDeck`'s result, `scene.standing` says who stands there: missing for the usual character, and empty for nobody. `beat.each` has the values of everyone by id, and `beat.says` the line. `withShows(text, on)` and `withHidden(text, hide)` change the two lines for the whole deck.

A theme can change the bubble with `--ski-say-board`, `--ski-say-ink`, `--ski-say-edge` and `--ski-say-font`, or style `.ski-bubble`.

## Coming from the old Ski

The first Ski was made with Kotlin and Compose Multiplatform. This compares the two as they were in December 2026.

| | The old Ski | This Ski |
| --- | --- | --- |
| Slides | `slide(…) { }` in a `generateDeck` list, each one a composable | `:: scene` in `talk.md` |
| Steps | `steps` on the slide, with `RevealItem` or `RevealBulletList` | `:: beat` |
| Moving between slides | Horizontal, vertical, fade or none, for each slide | None, fade, slide or morph, for the whole talk or one scene |
| Notes | A list of points for each slide | `:: say`, for each step |
| Timer | One time for the whole talk | One for the whole talk, and one for a scene if you want. It says how far ahead or behind you are |
| Whiteboard | Typing | Drawing with pens, and typing, on both windows |
| Code | A viewer for Kotlin, with a focus mode and folded lambdas | Any language, with a file name, a note and lines that stand out |
| Charts | Bars and columns, stat tiles and a timeline, as composables | Bars, lines and one big number, as text |
| Look | `AppTheme`, frames and moving backgrounds, in Kotlin | A theme: colours in CSS, and React if you want more |
| Layout | Panes and boxes to drag and resize, scattered grids, phone frames | One column, with a phone beside it if there is one. Text shrinks to fit. Anything else is a demo |
| Demos | Part of the slide, so they share its state | A React component, or an exported Compose app |
| Runs as | A web app and a desktop app, with starting points for Android and iOS | Pages in your browser |
| To take along | The web build on a host, or a desktop app you build | A folder that opens with a double-click |
| In your own project | A Compose library on Maven Central | React components on npm |

Two things about Compose demos are different here. A demo runs in a page of its own inside the slide, so it can't change the slide around it. And a copy made with `ski pack` plays the clip, because browsers block the live app there. Exporting needs Java 21, and ffmpeg for the clip.

### Keys that changed

The arrows left and right, Space, Enter, Backspace, `D`, `W`, `T`, `C`, `N`, `[`, `]` and Esc do the same as before. So does Ctrl or Cmd with `+`, `-` and `0`. These are different:

| Key | The old Ski | This Ski |
| --- | --- | --- |
| `↑` | Toolbar | Back. The toolbar is on `M`, in the audience's window |
| `↓` | Hint | Next. Slides before and after are on `H` |
| `F` | Flashcards | Flashcards in your window, full screen in the audience's |
| Page Up, Page Down | Nothing | Back and next, for clickers |
| `B` | Nothing | Blanks the audience's screen |

### Bring your slides over

There is no converter, because a slide in Kotlin can be anything. Do it by hand, or let an assistant start: add the skill with `ski skills add ski-import-slides --for claude`, and ask it to bring your old deck over. It reads the Kotlin, shows you a plan, and doesn't change the old files. Check its work, slide by slide.

1. Make a talk with `ski new my-talk`.
2. For each `slide(…)`, write a `:: scene` with its title. The `label` was only for the contents and the footer, so look at the slide for the real title.
3. Copy the words. Put `:: beat` where a `RevealItem` came in.
4. Put the `notes` after `:: say`, in the step they belong to.
5. Write charts again as `chart` blocks, with the same numbers.
6. For a slide that is really an app, export the composable with the [Gradle plugin](compose-plugin/README.md), or take a picture of it.
7. Run `ski check my-talk`, and go through the talk once with `ski present my-talk`.

### When to stay

The old one is still a fine choice when:

- your slides are Compose from edge to edge, and the drawing is the point
- a demo and the slide around it have to share state
- you want your slides as a desktop app
- you have a deck that works, and no reason to move it

It gets no new versions, so keep a copy of what you use.

## Work on it

See [CONTRIBUTING.md](CONTRIBUTING.md). Ski may import only its own files and the packages in `package.json`. A test checks this.

## Licence

[Apache 2.0](LICENSE). Fonts have their own, the SIL Open Font License 1.1, beside each one.
