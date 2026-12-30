<!--
The manual the editor shows when you press Help. It also reads as a page on its own.

  # Part        a group in the contents list
  ## Page       one page. Links go to its name: [Charts](#charts)
  ### Section   what search finds

A code block marked "ski" is an example. The editor gives it a Copy button, and an
Add button when it can go on a slide. A "list:" comment is filled in by the editor
from its own code, so it can't fall behind. manual.test.ts checks that nothing is missing.
-->

# Start here

## Your first talk

Five minutes, from nothing to a talk on two windows.

1. In a terminal, type `ski new my-talk` and press Enter. It makes a folder called `my-talk`.
2. Type `ski edit my-talk`. The editor opens in your browser with a short talk already in it.
3. Click the title on the slide and type your own.
4. Press **+ Slide** at the bottom left. Give the new slide a title, then write in the box under it.
5. Click in **Notes** and write what you want to say. Only you see notes.
6. Press **Present**. Two windows open: yours, with your notes and a clock, and the audience's, with only the slides.
7. Press the right arrow to move on. Close both windows when you have seen enough.

There is no save button to press. Ski saves as you type, and **Saved** at the top says so.

### Then what?

- Show one thing at a time with [steps](#steps).
- Say how long the talk is in [Time](#time).
- Read [Two windows and a projector](#two-windows-and-a-projector) the day before you speak.

## Around the editor

- **Left:** every slide, in order. Click one to work on it.
- **Middle, top:** the slide as the audience will see it. Click something on it to change it.
- **Middle, below:** the title, everything on the slide, and your notes.
- **Right:** how long the talk is, and how long each slide gets. On a laptop this manual covers it. Press `?` to close the manual.
- **Top:** the file you are working on, whether it is saved, Undo, Redo and Help.

Is your window narrower than that? See [A small screen](#a-small-screen).

### Slide and File

Two buttons above the slide choose how you work:

- **Slide** gives you a box for each thing. You never have to see the text file.
- **File** shows the text file itself. Some people find it quicker. Both change the same talk, so you can go back and forth.

[The text file](#the-text-file) explains how to write in it.

### This manual

Press **Help**, or `?` when you aren't typing. Press either again to close it. `Esc` closes it too, when you are in the manual. The manual works without the internet.

## A small screen

On a phone, on a tablet or in a narrow window, the slide stays in view and you see one other thing at a time. Nothing is missing, and you can turn the phone or change the window at any moment.

When you start Ski from a terminal, the editor opens only on that computer. A phone can't open the one on your laptop.

- **Slides, Content, Notes, Time and Look** are buttons, at the bottom or on the right. They choose what you see beside the slide.
- **Slides** is the list. The buttons to add, move, copy and delete a slide are under it.
- **Content** has the title and everything on the slide. **+ Add** floats over it.
- **Look** also has the choices for the transition and the mascots on every slide. The **Mascot** box for one slide is under **Content**.
- **The arrows** under the slide go to the slide before and the next one. The steps are next to them.
- **The three dots** at the top have what doesn't fit: File, Slides: light or dark, Offline copy and Help. When something needs fixing, they say so.

While you type, the slide gets small and the buttons step aside. Close the keyboard to get them back.

An iPhone's number keys have no minus. For a chart with numbers below zero, type them in **File**.

### Present on a phone or tablet

There is room for one window, so **Present** asks which one you want.

- **The slides:** tap to go on, swipe right to go back, and swipe down for more buttons.
- **My notes:** your notes, the clock and the slide, for you alone. It doesn't move slides on another device.

# Make a talk

## Slides

- **Add one:** press **+ Slide**. It goes after the slide you are on.
- **Move one:** press the up or down arrow at the bottom left. In the list, `Alt` with an arrow key does the same.
- **Copy one:** press **Copy slide**. The copy goes right after it.
- **Delete one:** press **Delete slide**. Undo brings it back.

### Things on a slide

Press **+ Add** and choose. Each thing gets its own box under the slide, with arrows to move it and a bin to delete it.

You can put a few things on one slide, but one idea is easier to follow. When a slide gets full, its text shrinks to fit and Ski tells you by how much.

### An empty slide

A slide with no title and nothing on it is skipped in the talk. The list says which ones are empty.

## Steps

A slide can show a bit more on each press. Each bit is a step.

- **Add a step:** press the **+** after the step numbers, under the slide. Then write what it adds.
- **See a step:** press its number. The slide shows everything up to that step.
- **Delete a step:** press the **−** after the numbers. What was in it goes too, and Undo brings it back.
- **Move something to another step:** press its arrows. Past the top of a step it joins the step before. Past the end it joins the next.

Each step has its own [notes](#notes), so you only see the words you need now.

```ski
:: scene Why we moved
- The old hall was cold

:: beat
- The new one has a kitchen
```

## Text

Press **+ Add**, then **Text**. Write as you would in a message.

- **Bold:** select words and press **B** above the box.
- **Bullets and numbers:** press the list buttons, or start a line with `-` or `1.` and a space. Enter starts the next one. Enter on an empty one ends the list.
- **A new paragraph:** leave an empty line.

Text is [Markdown](#what-the-words-mean), so these work too:

```ski
**Bold**, *slanted* and `code`

> Words somebody else said

[A link](https://example.com)
```

## Pictures

Drag a photo or drawing from your computer onto the slide. You can also paste one, or press **+ Add**, then **Picture**.

Ski copies it into the `images` folder beside your talk, so the talk still works if you move the first one. PNG, JPG, GIF, WebP, AVIF and SVG all work, up to 60 MB each.

- **Description:** say what the picture shows, for people who can't see it.
- **Change picture:** swaps it and keeps the description.

If you delete a picture from a slide, its file stays in `images`. Delete it there if you don't want it.

## Charts

Press **+ Add**, then **Chart**. Then choose what kind:

<!-- list: charts -->

- **Title** and **Unit** say what the numbers are. Write `ms` or `%` in Unit, not next to a number.
- **Compare two or more** puts several rows side by side, up to four.
- **Stands out** gives one bar the strong colour. Use it on the bar you talk about.
- **Note** is a small line under the chart. It is a good place to say who counted, and when.

### Examples to copy

Bars, with one that stands out:

````ski
```chart
type: bar
title: How long the queue takes
unit: minutes
Before: 18
After: 4
highlight: After
```
````

Two lines over the same days:

````ski
```chart
type: line
title: Cups of tea
x: Monday, Tuesday, Wednesday
Upstairs: 4, 6, 9
Downstairs: 8, 7, 5
```
````

One number people will remember:

````ski
```chart
type: number
title: Lost umbrellas
value: 212
note: Counted in March
```
````

## Code

Press **+ Add**, then **Code**. Paste the code in the box, and write its language, like `kotlin` or `js`, in **Language**. You can also choose it under **Or choose**.

The language decides the colours: key words, text in quotes, comments, types, functions and numbers. A language that isn't in the list works too, and its code stays in one colour.

Keep it short. Ten lines is a lot for the back row.

````ski
```js
const hello = (name) => `Hello, ${name}`;
```
````

### Languages with colours

Write the short name after the three marks. Each block has its own language, so one talk can show several.

<!-- list: languages -->

## Demos

A demo is a small working thing on a slide, such as an app people can see move. Someone who writes code makes it first. After that, press **+ Add**, then **Demo**, and choose it by name. If **Demo** isn't in the list, this talk has none yet.

Some demos have three versions:

<!-- list: demos -->

A version is off when the demo doesn't have it, and the editor says why. **Live** has to be asked for when the demo is exported, and an app that is only for Android can't have it. A demo without a clip shows the still.

A demo that shows a whole screen of an app has a phone around it. Choose another under **Phone around it**, or in the text file write one of these after the name:

<!-- list: phones -->

A small part of an app has no phone, unless you choose one. The phone is drawn by Ski, so you can change it at any time and the demo's files stay the same.

If a slide has one phone and some words, the words go beside it.

On the day, press `L` to swap between live and clip.

You can use a live demo from your own window. It runs once, on the slides, and your window shows it moving: tap, drag, scroll and type there, and it happens on the slides. A small dot shows people where you press. While you use a demo it has the keyboard, and `Esc` gives it back. Page Up and Page Down always move the slides.

## QR codes

Press **+ Add**, then **QR code**, and write the address it should open. People point their phone's camera at it.

Ski draws the code itself, so making it and showing it need no internet. Try it with your own phone first.

```ski
:: qr example.com
```

## Notes

Write what you want to say in **Notes**, beside the things on the slide. Each step has its own.

- Notes are only in your window during a talk. The audience's window never shows them.
- Write short lines. Each line also becomes one [flashcard](#notes-and-flashcards).
- A note can hold a picture: `![A cat](cat.png)`. Your window shows it, and the flashcard for that line does too.
- They are in the text file, so anyone you give the file to can read them. An [offline copy](#offline-copy) leaves them out unless you ask.

## Time

Under **Time**, on the right, write how long the **Whole talk** is. `20` is twenty minutes and `2:30` is two and a half.

Ski shares that time between the slides. If a slide needs more or less, write it in **This slide**. The others share what is left. Empty the box to share it again.

The bars show how long each slide gets. In the list on the left, `≈` means a time is shared, not one you wrote.

During the talk, your window uses these times to say if you are ahead or behind.

## Themes

A theme is how the slides look: colours, letters, and sometimes a character who stands beside the words.

If there is more than one, choose under **Theme**, on the right. It changes every slide and none of your words. **Usual** is the one a talk gets when you don't choose. You can switch at any time, and switch back.

- **Choices a theme adds** show above the boxes, next to **+ Add**. **As before** leaves things as they were on the step before.
- **A choice for the whole talk** is on the right too, under **Look**.

When you switch the theme, the character stays the same. Who it is, and on which slides, is on the page about [mascots](#mascots). Poses and other choices that belong to a character follow it into any theme.

A choice that only another theme or character has stays in the file. It works again when you switch back.

You can make a theme of your own, and changing the colours needs no code. The guide starts [here](THEMES.md#before-you-start).

### What this theme adds

<!-- list: theme words -->

## Transitions

A transition is how one slide goes into the next. A new talk has none: the next slide is there at once.

<!-- list: transitions -->

- **For the whole talk,** choose under **Transition**, on the right.
- **For one slide,** use the **Transition** box below the things on it. It is about how you come into that slide. **Same as talk** follows the whole talk.

**Morph** is at its best when two slides share something. Put the same demo alone on one slide, and beside words on the next: the phone moves over, and the app in it keeps running. It works for titles, pictures, lists and charts too, if they are the same on both.

Going back plays the same movement the other way. Steps, and jumps to a slide further away, change at once. You never have to wait: the next press always counts. Your own window has no transitions, and people who ask their computer for less motion don't see them.

In the text file, a slide has the line below its `:: scene`. Above the first slide, it counts for every slide.

```ski
:: scene The app
:: demo order-screen live

:: scene What it does
:: transition morph
:: demo order-screen live
- You order before you leave home
```

## Mascots

A mascot is the character who stands beside a slide. A new talk starts with none. You add one where it helps.

### On one slide

The **Mascot** box is below the things on the slide. It has three choices:

- **Same as talk** follows the choice for the whole talk. Every slide starts with this.
- **On** shows a mascot here, whatever the talk says.
- **Off** leaves this slide without one. The words then get the whole width.

When the slide has a mascot, choose who it is and which side it stands on. **Pose** and **Line** belong to a step, so they can change with each press.

In the list of slides, a name under a slide says who stands there.

### On every slide

The choices for the whole talk are under **Mascots**, on the right.

- **Usually** is who a slide gets when you don't choose. It shows when there is more than one to choose from.
- **Show on slides** is what **Same as talk** means. Slides you set by hand keep their own choice.
- **Hide all mascots** hides them on every slide, also where you chose **On**. Your choices are kept, and come back when you turn it off.

A talk from before these choices keeps its mascot on every slide until you choose **Off**.

### Two on one slide

Ski comes with one character, Sunguch. If you [add your own](#ski-classic-and-sunguch), a button **Second mascot** shows in the box. Each one has a side and a pose of its own, and the words of the slide move above them.

### What a mascot says

Write in **Line**, and the audience sees it in a speech bubble. It stays for one step. With two mascots, choose who is **Speaking**. That one moves, and the other listens. To let the other one answer, add a step.

A line is one or two short sentences. A long one gets smaller letters, and the box tells you when it is too long. Without a line there is no bubble.

Your notes are something else. Only you see those.

In the text file, a slide with a mascot who speaks looks like this:

```ski
:: scene The question
:: mascot on
:: line Why did it get slower?
- It was fast on Monday
```

## Ski (classic) and Sunguch

Ski (classic) is the theme Ski comes with. One thing on each slide glows, such as the newest point or the bar that matters. Two ski tracks at the side show how far along you are.

Sunguch is a snow hare. Its ears and legs are one pair of skis. Choose what it does under **Pose**. It stops when the slide ends.

| Pose | When to use it |
| --- | --- |
| Rest | Listening. Every slide starts here |
| Hello | A greeting |
| Point | Look at this |
| Explain | Going through something |
| Think | A question, or a problem |
| Surprised | A number nobody expected |
| Celebrate | It worked |
| Typing | Writing code, or doing the work |
| Goodbye | The end |
| Hidden | No Sunguch from this step to the end of the slide |

Each move plays once, and then Sunguch stands still. If your computer is set to show less motion, you see still pictures.

### Slides it does differently

- **The first slide** gets a mountain behind it, if it has a title and only words.
- **Code** can have a file name, a short note and lines that stand out. Write them after the language:

````ski
```js hello.js "Runs once" {2}
const name = 'Sunguch';
console.log(`Hello, ${name}`);
```
````

## Saving and undo

Ski saves by itself as you type. The top of the page says:

- **Saved:** everything is in the file.
- **Saving…** Ski is writing it now.
- **Not saved:** something is in the way, and a message says what.

**Undo** goes back one change at a time, up to 300 changes or to when you opened the page. **Redo** goes forward again.

### The file changed somewhere else

You can change the file in another program while the editor is open, and the editor shows the new words. If you both changed it, Ski stops saving and shows the two versions side by side. Choose **Keep mine** or **Use the file's**. Undo brings back the one you didn't choose.

## Versions

If your talk is in a git repository, you can keep versions of it. A version is a copy of the whole talk that you can come back to on any later day.

1. Press **Versions** at the top. The box lists the files that changed since the last version.
2. Say what changed, if you like.
3. Press **Save version**.

A version has only this talk's files. Other changes in your project stay as they are, and the version goes on the branch you have open. It stays on this computer until you share your repository.

- **Look** opens an earlier version in a new tab, with its notes.
- **Bring back** makes the talk the way it was, as a new version. What you have now is saved first if it changed, so nothing is lost.

You can't save a version while git is in the middle of a merge, or when no branch is open. The box says so.

# Give the talk

## Two windows and a projector

Press **Present**. It starts at the step you are on.

- **Your window** has your notes, a clock, and the slides before and after. Keep it on your laptop.
- **The audience's window** shows only the slides.

### On the day

1. Connect the projector. Set your computer to extend the screen, not copy it.
2. Press **Present**.
3. Drag the audience's window to the projector, click it, and press `F` for full screen.
4. Click your own window. The keys work in both.

If only your window opens, the browser stopped the other one. Press **Open the slides** in yours.

You can close either window and open it again. It comes back to the same place, with the clock still right.

### A clicker

Most clickers work with no setup. They press Page Up and Page Down, and those always move the slides. The button that makes the screen black works too.

### The clock

It starts when you first move, and counts down from the time of the [whole talk](#time). Press `S` to pause it. `]` gives you one more minute and `[` one less. **Start again**, pressed twice, goes back to the first slide and resets the clock.

### A blank screen

Press `B` when you want people to look at you. Press it again to show the slide.

## Notes and flashcards

Notes show beside the slide in your window. **A−** and **A+** change their size.

Press `F` in your window to see them as flashcards instead, one line on each. Swipe a card away for the next. Press `F` again to go back.

## Whiteboard

Press `W` to draw or write where the slide was. It opens in both windows, so people see it as you draw.

- Pick a pen, or press **Type** to write.
- **Clear** wipes the board, and **Undo** brings it back.
- Press `W` or `Esc` to go back to the slide. The board keeps what is on it.

## Light and dark

Each window has its own light or dark look, if the theme has both. Your window starts dark and the slides start light.

- Press `D` to change only the window you press it in.
- To change the slides from your window, press **Slides: light** at the top. It then says **Slides: dark**.
- The same button is in the editor, above the slide. Present starts the slides the way it says.

Look at the slides on the projector before people come in. In a bright room, light slides are easier to read.

## Offline copy

Press **Offline copy**, then **Make the copy**. Ski puts a folder called `offline-copy` beside your talk. Copy the whole folder to a USB stick.

It opens on another computer with a double-click on `index.html`, without Ski and without the internet. Use it as your backup. The [`ski pack` command](#commands) makes the same kind of folder.

- Your notes are left out, so it is safe to hand over. Tick **Put my notes in too** if the copy is for you.
- Demos play as clips.
- Pictures that are only on the web are left out. Ski says which ones.

# Look things up

## Shortcuts

### In the editor

<!-- list: editor keys -->

### During a talk, in both windows

<!-- list: talk keys -->

### During a talk, in your window

<!-- list: presenter keys -->

### During a talk, in the audience's window

<!-- list: audience keys -->

Press `C` in your window to see the talk's keys while you speak.

## The text file

A talk is one text file, `talk.md`. You can write all of it in the **File** view, or in any program that opens plain text.

Most of it is ordinary words. A line that starts with two colons tells Ski to do something:

<!-- list: commands -->

### A whole slide

Notes go last in a step, because everything after `:: say` is a note until the next step or slide.

````ski
:: scene What we found
:: time 1:30
- Most people come before nine

:: say
Wait for the nods.

:: beat
```chart
type: bar
Before nine: 61
After nine: 24
```

:: say
Point at the first bar.
````

### Things to know

- Settings for the whole talk go above the first `:: scene`.
- The words before the first `:: scene`, if there are any, become the first slide.
- To show a line that starts with two colons, write `\::` instead.
- Ski leaves a line it doesn't know as it is, and says so under **To fix**.
- A chart takes `type`, `title`, `unit`, `note`, `x` and `highlight`. Any other line in it is a name and a number.

### Beside the text file

- `images` holds the pictures.
- `talk.json` is optional. It can set `title`, `theme`, `demos`, `artifacts` (where exported demos are) and `id`.

## Commands

Type these in a terminal.

| Command | What it does |
| --- | --- |
| `ski new my-talk` | Makes a folder with a short talk to start from |
| `ski edit my-talk` | Opens this editor |
| `ski present my-talk` | Opens the two windows, without the editor |
| `ski pack my-talk` | Makes an offline copy, with your notes in it |
| `ski check my-talk` | Says what is wrong in the text, on which line, and what is still marked `[TODO: …]` |
| `ski pictures my-talk` | Saves a picture of every step. It shows the slides only, never your notes. It needs Chrome, Edge, Brave or Chromium |
| `ski new-theme my-look` | Makes a folder with [a theme](THEMES.md#before-you-start) to change |
| `ski check-theme my-look` | Says what is wrong in a theme, and what is hard to read |
| `ski skills` | Lists the [skills](#help-from-an-ai-assistant) for AI assistants |
| `ski manual charts` | Shows a page of this manual. Any other word searches in it |
| `ski doctor` | Says what is missing on this computer, and how to get it. It only looks. To see if there is a newer Ski, it asks npm |
| `ski help` | Lists all of this |
| `ski help present` | Shows everything about one command. `ski present --help` does the same |

In the folder of a talk you can leave out its name: `ski present` is enough. That works for `edit`, `present`, `pack`, `check` and `pictures`.

| Add this | What it does |
| --- | --- |
| `--port 5000` | Uses another port, when the usual one is taken |
| `--no-open` | Doesn't open a browser |
| `--out folder` | Where `ski pack` and `ski pictures` put what they make |
| `--dark` | For `ski pictures`: the dark slides |
| `--slide 3` | For `ski pictures`: only that slide |
| `--for name` | For `ski new-theme`: the talk that should use the theme. For `ski skills add`: the assistant you use |
| `--add` | For `ski new-theme`: every talk in this project can choose the theme |
| `--theme name` | Uses another theme |
| `--demos file` | Uses your own demos |
| `--artifacts folder` | Where exported demos are |
| `--help` | Shows the options of a command |

Words like these have colours in a terminal. Set `NO_COLOR=1` if you want none.

Everything runs on your computer. Nobody else can open your talk, and no account is needed.

## Help from an AI assistant

Do you use an assistant that can read your files, such as Claude Code or Codex? Ski has skills for it. A skill is a page of instructions for one job, such as writing a talk or making a theme.

`ski skills` lists them. In the folder with your talks, add the ones you want:

- `ski skills add ski-write-talk --for claude` copies one.
- `ski skills add all --for codex` copies all of them.

Then start your assistant in that folder and ask in your own words: "Help me write a ten minute talk about bread."

- **Your words stay yours.** The skills tell the assistant to keep your voice, to make up no facts, and to mark what is missing with `[TODO: …]`. Assistants make mistakes, so read what it wrote.
- **Your talk goes to the company behind your assistant,** with its notes, when it reads the files. Ski itself sends nothing.
- **A skill is only text.** You can open it, change it or delete it. Ski never replaces one you changed.

## What the words mean

**Audience window.** The window people watch. It shows the slide or the whiteboard, and nothing else.

**Beat.** What the text file calls a step.

**Character.** Who the mascot is. It stays the same when you change the theme.

**Clip.** A short silent video of a demo.

**Demo.** A small working thing on a slide.

**Line.** What a mascot says to the audience, in a speech bubble.

**Live.** The demo itself, running on the slide.

**Markdown.** A simple way to write bold, lists and links in plain text.

**Mascot.** The character on a slide. Each slide can have one, two or none.

**Notes.** What you want to say. Only you see them. The text file calls them `say`.

**Pack.** To make an offline copy with the `ski pack` command.

**Pose.** What the character is doing.

**Presenter window.** Your window during a talk, with the notes and the clock.

**Say.** What the text file calls notes.

**Scene.** What the text file calls a slide.

**Skill.** Instructions for an AI assistant, for one job. They are in a file that you can read.

**Slide.** One screen of a talk. The text file calls it a `scene`.

**Stage.** The space a slide is drawn on. It is 1920 by 1080, made smaller or bigger to fit the screen, so a slide looks the same everywhere.

**Step.** What one press adds to a slide. The text file calls it a `beat`.

**Still.** One picture of a demo.

**Theme.** How the slides look. Change it under **Theme**.

**Transition.** How one slide goes into the next.

## When something goes wrong

### It says "Not saved"

Read the message at the top.

- **Ski has stopped:** go to the terminal and run `ski edit` again on the same talk. The page carries on by itself, and your words are safe until then.
- **The file is gone:** somebody moved, renamed or deleted it. **Put it back** writes it again.
- **The file was also changed somewhere else:** choose which version to [keep](#saving-and-undo).

### I closed the page too soon

Open the editor again in the same browser. If something wasn't saved, Ski puts it back and tells you.

### "Port 4748 is taken"

The editor is probably already open for this talk, at the address in the message. For a second talk, add `--port 4749`.

### Something is listed under "To fix"

Press the line number to go to it. The message says what to change. The rest of the talk still works.

### The audience's window didn't open

Press **Open the slides** in your window. To stop it happening again, allow pop-ups for this page in your browser.

### A picture doesn't show

Its file isn't in the talk's folder. Press **Change picture** and choose it again.

### A live demo doesn't start

After a few seconds the clip plays instead, or the still shows if there is no clip. You can also press `L` to swap to it.

If **Live** is off in the editor, that demo has no live version, and the editor says why. "Not chosen in the export" means that whoever made it can still add it.

### A live demo stands still in my window

Your window can only show it moving when one of the two windows opened the other. Close the slides, then press **Open the slides** in your window. You can also use the demo in the slides window.

### The text on a slide is too small

There is too much on it. Move some of it to a new slide.

### I deleted the wrong thing

Press **Undo** until it comes back.
