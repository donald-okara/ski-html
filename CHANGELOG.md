# Changelog

What changed for people who use Ski. The newest version is at the top.

## Next

## 0.3.1 - 2027-01-01

- **Flashcards** now say "Drag the card away", and the list of keys on `C` shows only keys. Nothing works differently.
- **The manual and the readme** are shorter, and are about writing and giving a talk on a computer.

## 0.3.0 - 2026-12-30

- **Your own Compose app on a slide:** a Gradle plugin for Android and Kotlin Multiplatform apps. Mark a composable with `@SkiDemo`, run `./gradlew skiExport`, and you get a video and a still. Multiplatform apps with a web target can also get the real component, running in the slide: ask for it with `ski { live = true }`, or for one demo in its marker. Only want stills? `ski { video = false }`. The guide is in [compose-plugin](compose-plugin/README.md).
- **Transitions:** `:: transition fade`, `slide` or `morph`, for the whole talk or for one slide, also in the editor. With `morph`, what is on both slides moves to its new place, and a live demo keeps running. A talk without the line changes at once, as before.
- **Use a live demo from your own window:** it runs once, on the slides, and your window shows it moving. Tap, scroll and type there, and it happens on the slides. The audience sees a small dot where you press.
- **Phones:** a full-screen demo has a phone around it. Choose a Pixel 8, Galaxy S26, iPhone 17 or Pixel Fold on the slide or in the editor.
- **Words beside a phone:** with one tall demo and some words on a slide, the words go beside it. Two phones stand side by side.
- **Two apps in one talk:** each demo now names its own live build. Demos you exported before still work.
- **The editor and `ski check`** say when a demo can't be live, and why.
- **A tidier terminal:** `ski` alone shows a short list, `ski help` shows everything, and `ski help present` shows one command. A typo gets one line with what you may have meant. Files, pipes and build servers get plain text, and so does `NO_COLOR`.
- **In the folder of a talk** you can leave out its name: `ski present` is enough.
- **`ski doctor`** says what is missing on your computer. It changes nothing.
- **After an export** the Gradle plugin says what each demo got and what to do next. One that failed doesn't hide the others.
- **Fixed:** in the editor, a piece of code in the notes could swallow the slides after it.
- **Fixed:** tall demos ran off the slide.

## 0.2.0 - 2026-12-29

- **Code** has colours for its own language, in 35 languages. Types, functions, numbers and annotations have colours too. A talk carries only the languages it uses, so it still works with no network.
- **The editor** has a list of languages beside the box. The box still takes any other.
- **Screen readers** hear the language of a piece of code.
- **Your own theme:** `ski new-theme` starts one, `ski check-theme` says which colours are hard to read, and the guide in THEMES.md goes from colours to a look of your own. Themes can set nine colours for code.
- **`ski check`** finds mistakes in a talk, and **`ski pictures`** saves a picture of every step.
- **`ski manual`** shows the manual in the terminal.
- **`ski skills add`** brings skills for AI assistants, to write, improve, check and give a talk. They ask before they make anything up.

## 0.1.0 - 2026-12-29

The first version: slides from one text file, with charts, demos, notes, two windows for a talk, an editor, offline copies, saved versions, themes and Sunguch the hare.
