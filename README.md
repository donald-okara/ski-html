# Ski

**Write a talk as a text file. Get slides, a window with your notes, and a copy that works with no internet.**

![Two pieces of text on the left, and the slide each one makes on the right: a title with a mountain and a waving hare, and a bar chart with one bar glowing](images/text-to-slides.png)

The hare is Sunguch. It stands only on the [slides you choose](#sunguch).

## Start

You need [Node](https://nodejs.org) 22 or newer. In a terminal:

```
npm install -g ski-html
ski new my-talk
ski edit my-talk
```

An editor opens in your browser, with a short talk to change. It saves as you type.

![The editor: the slides in a list on the left, the slide in the middle with boxes for its title, words and notes, and the time on the right](images/editor.png)

It fits a small window and a touch screen too.

![The editor on a tablet, with the slide and its words side by side, and on a phone, with the slide above its notes](images/small-screens.png)

The editor opens only on the computer that runs Ski, so a phone can't open the one on your laptop.

Prefer your own text editor? Change `my-talk/talk.md` there instead. Both work on the same file.

## Write

A talk is ordinary text, with a few lines that start with `::`.

````
:: scene Where the time goes
:: mascot on
:: pose explain
- Loading code nobody needs yet

:: beat
- Doing the same work twice

:: say
Only you see this.
````

| Line | What it does |
| --- | --- |
| `:: scene Title` | Starts a slide |
| `:: beat` | What follows waits for the next press |
| `:: say` | Your notes, up to the next beat or scene |
| `:: mascot on` | Puts Sunguch the hare on this slide |
| `:: qr address` | Draws a QR code |
| `:: time 10` | How long the talk is, in minutes. It goes above the first scene |

Lists, pictures, code and links are written in [Markdown](https://www.markdownguide.org/basic-syntax/). Charts are a few lines of text too, as in the picture at the top.

[The manual](MANUAL.md) goes through everything, one page at a time. It is also in the editor, under **Help**.

## Give the talk

```
ski present my-talk
```

![The presenter's dark window, with the slide, the notes and a clock, and in front of it the audience's window with only the slide](images/two-windows.png)

Two windows open. Yours has your notes, a clock, and the slides before and after. The audience's has only the slide: drag it to the projector, click it and press `F`.

- Page Up and Page Down always move the slides, for clickers that send those keys.
- `B` blanks the audience's screen, `W` opens a whiteboard, and `C` shows every key.
- Everything runs on your computer. There is no account, and nothing is sent anywhere.

## Take it with you

```
ski pack my-talk
```

This makes a folder that opens with a double-click, on a computer without Ski and without the internet. Put it on a USB stick as your backup. Your notes are in it, so be careful who gets it.

## Keep versions

Is your talk in a [git](https://git-scm.com) repository? Then the editor has a **Versions** button. It saves a copy of the talk that you can look at, or bring back, on any later day.

A version holds this talk's files and nothing else. It is an ordinary commit on your computer. Ski never sends it anywhere.

## Looks

![The same three slides twice: light on top, and dusk below](images/looks.png)

Ski comes with one look, in light and in dusk. Press `D` to switch the window you are in.

Every colour can be changed, and you can make a look of your own. [The reference](REFERENCE.md#themes) shows how.

## Sunguch

![Nine poses with their names: rest, hello, point, explain, think, surprised, celebrate, typing and goodbye](images/sunguch.png)

Sunguch is a snow hare whose ears and legs are one pair of skis. Write `:: pose think` on a slide to choose a pose.

![Two slides side by side: on one, Sunguch thinks and says a line in a speech bubble, and on the other a chart has the whole width](images/slide-by-slide.png)

A new talk starts without Sunguch, and you choose slide by slide:

| Line | What it does |
| --- | --- |
| `:: mascot on` | Sunguch stands on this slide. Above the first scene, on every slide |
| `:: mascot off` | Nobody stands here, and the words get the whole width |
| `:: line Hello` | Sunguch says this in a speech bubble, for one step |
| `:: hide mascots` | Above the first scene, hides Sunguch everywhere and keeps your choices |

In the editor, the same choices are in the **Mascot** box under each slide. You can also add [a character of your own](REFERENCE.md#characters).

Sunguch is free to reuse. Take the hare to your own slides, site or stickers, under the same [Apache License 2.0](LICENSE) as the code.

## For people who write code

Ski is also a set of React components, so the same text can be an article on your website that readers click through. Demos can be your own components, or apps made with Compose. [The reference](REFERENCE.md) has all of it.

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Support

Ski is free. If it helps you, you can buy me a coffee.

<a href="https://www.buymeacoffee.com/donaldokara">
  <img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black" alt="Buy Me a Coffee" height="40">
</a>

## Licence

Copyright 2026 Donald Isoe. Ski and its look are under the [Apache License 2.0](LICENSE). The fonts have a licence of their own, the SIL Open Font License 1.1. It is beside them, in [themes/alpenglow/fonts](themes/alpenglow/fonts) and [exporter](exporter/FONTS-OFL.txt).
