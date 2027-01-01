# What is on the site, and where it comes from

`site/make/build.tsx` writes this file. Change `site/make/map.ts` or `site/make/CONTENT.top.md`, and build again.

## Pages

| Page | File | What is on it | What you can look at or try |
| --- | --- | --- | --- |
| Home | `index.html` | What Ski is, shown with Ski itself | Six things to play with |
| Guides | `guides.html` | Every guide, one job at a time | |
| Getting started | `start.html` | From nothing to your first talk, one small step at a time. | Copy buttons, and what the terminal answers |
| Write a talk | `write.html` | Slides, steps, words, notes and time. | Every example is a box to type in, with its slide beside it |
| Charts, code, pictures and demos | `show.html` | Everything a slide can hold besides words. | Change a number and the bar moves. The QR code is drawn from the address you type |
| The editor | `editor.html` | Where things are, saving, undo and versions. | A picture of the editor with five places to press |
| Give the talk | `present.html` | Two windows, your notes, a whiteboard and a copy to take with you. | The two windows, with Next, Back and a blank screen |
| Sunguch and transitions | `sunguch.html` | Who stands beside a slide, and how one slide becomes the next. | Every pose on a slide, and two slides with the four transitions |
| Make a theme | `themes.html` | From five colours to a look of your own. | Five colours to change beside a real slide, with the lines to copy |
| Your Compose app on a slide | `compose.html` | A Gradle plugin that turns a composable into a demo. | The marker’s code beside its video, and the phones |
| Help from an AI assistant | `assistants.html` | Skills that help with your talk, and keep the words yours. | One card for each skill, with a sentence to start it |
| Slides on your own website | `website.html` | Ski as React components, for people who write code. | The same text twice: one slide at a time, and as one page |
| Look things up | `look-up.html` | Every command, key and word. | One box that searches all of it |
| When something goes wrong | `fix.html` | The message you see, and what to do. | One box that searches every message, also those about themes and the Gradle plugin |
| Coming from the old Ski | `old-ski.html` | What each part of a Kotlin deck turns into. | A slide in Kotlin, and the same slide as text |
| What’s new | `new.html` | What changed in each version. | The version number links to its release on GitHub |
| Privacy | `privacy.html` | What the site and the tool do with data | |
| Terms | `terms.html` | The licence in plain words | |
| This page isn’t here | `404.html` | For an address that leads nowhere | |

## The home page

It is for somebody who has never heard of Ski, and may not write code. Each screen has one idea, a sentence or two, and one thing to look at or play with. Anything that needs more words goes to a guide.

What the first sketch had on the home page, and where it is now:

| It was on home | Now on |
| --- | --- |
| The line "Write a talk as a text file" | Home says what Ski is first. The text file comes with the chart, and in Getting started, "The text file behind it" |
| `ski new`, `ski edit` and `ski present`, and your own text editor | Getting started |
| The install command, at the top | Near the end of home, and at the top of Getting started |
| What `ski` prints in a terminal | Look things up |
| `:: beat`, and the example with steps | Getting started, in the table, and Write a talk. On home the two windows show it without the word |
| `ski pack`, the USB stick, and the warning that your notes are in the copy | Getting started, "Take it with you". Home links to it |
| Demos play as videos in a packed copy | Your Compose app on a slide, under "Good to know" |
| The marker, the video, the still and the interactive version | Your Compose app on a slide, which has all of it. Home has a card that leads there |
| The nine poses, what Sunguch says, and that Sunguch is free to reuse | Sunguch and transitions |
| The two example themes | Make a theme |
| The `D` key and the button for dusk | The button at the top of every page, which names the key |
| The link to the repository | The menu and the foot of every page |

The screen about Ski Remote is in `site/make/remote/`, words and all, with one line of it on Give the talk. It is a design, and the site says so. When the app is out, change the words there. `SHOW` takes it off the site.

## How the site stays in step with the docs

The docs in the repo stay the only source. The site is made from them, and keeps no second copy. Newer docs never stop the build: it makes the site, and says what somebody should look at.

- **Every section has a place.** The build reads all headings in the docs, and warns when one isn't in `site/make/map.ts` or when one in there is gone.
- **Text comes from the docs.** Guides are their sections, with a sentence before them for somebody who is new. Where the site uses other words than the docs, the build warns when the docs' words have changed.
- **Lists of keys, commands, languages, phones and transitions** come from Ski's own code, as in the editor's manual.
- **Written by hand:** the home page, the intros, Getting started, Privacy, Terms and parts of the Compose guide. `site/make/seen.json` has a fingerprint of the sections that most of these were written from. When one changes, the build says which page to read again.
- **The version** comes from `package.json`, which a release tag is checked against. No page has it typed in, except "0.3.0 or later", the first version with phones.
- **Colours, fonts and Sunguch** come from `themes/alpenglow`. The slides are Ski's own components.
- **The pictures** of the editor and for sharing are taken by `site/make/pictures.ts`.
- **When it goes live:** Cloudflare Pages builds it each time `main` changes. So the docs on `main` have to match a version that people can install.

## Held back

Nobody has tested Safari, Firefox, two windows with a projector, clickers, or presenting from a real phone or tablet. The docs give steps for some of these. The site leaves those steps out, and Give the talk says plainly that a projector and a clicker haven't been tested. The build warns when one of these words turns up on a page.

Left out for that reason: "On the day" and "A clicker" as the docs have them, "Present on a phone or tablet", the swipes in the lists of keys, and the lines about clickers in the reference.

The site also leaves out everything that isn't released, except Ski Remote, which it calls "Coming soon".

## Privacy, and where it was checked

| Claim | Checked in |
| --- | --- |
| The server answers only on 127.0.0.1, and refuses other names | `cli/serve.mjs` |
| The editor takes changes from its own page only, in the folder of the talk | `cli/edit.mjs`, `cli/store.mjs` |
| `ski doctor` asks npm for the newest version | `cli/doctor.mjs` |
| `ski pack` fetches pictures with a web address, and Offline copy doesn't | `cli/pack.mjs`, `cli/edit.mjs` |
| What the browser keeps | `src/talk/useTalk.ts`, `src/talk/TalkPresenter.tsx`, `src/talk/TalkView.tsx`, `src/editor/drafts.ts` |
| Versions are local commits | `cli/versions.mjs`, `cli/git.mjs` |
| The Gradle plugin has no network code of its own | `compose-plugin/plugin/src/main`, `compose-plugin/render-*` |
| What Cloudflare processes about visitors, and its cookies | Cloudflare's privacy policy, under End Users, and its page "Cloudflare Cookies" |

Ski Remote isn't out, so the page says nothing about what it does with data.

## Every section of the docs

159 headings: 143 go to the site and 16 stay in the repo. A dash marks a section inside the one above it.

### README.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Ski | Home |  |
| Start | Getting started |  |
| Write | Getting started |  |
| Give the talk | Getting started |  |
| Take it with you | Getting started |  |
| Keep versions | The editor |  |
| Looks | Make a theme |  |
| Sunguch | Sunguch and transitions |  |
| Help from an AI assistant | Help from an AI assistant |  |
| Why this one, if you know the old Ski | Coming from the old Ski |  |
| For people who write code | Slides on your own website |  |
| Licence | Terms, and the foot of every page |  |

### MANUAL.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Start here | A group in the manual. Its pages are below |  |
| Your first talk | Getting started |  |
| — Then what? | Getting started |  |
| Around the editor | The editor |  |
| — Slide and File | The editor |  |
| — This manual | The editor |  |
| A small screen | The editor | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| — Present on a phone or tablet | The editor | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| Make a talk | A group in the manual. Its pages are below |  |
| Slides | Write a talk |  |
| — Things on a slide | Write a talk |  |
| — An empty slide | Write a talk |  |
| Steps | Write a talk |  |
| Text | Write a talk |  |
| Pictures | Charts, code, pictures and demos |  |
| Charts | Charts, code, pictures and demos |  |
| — Examples to copy | Charts, code, pictures and demos |  |
| Code | Charts, code, pictures and demos |  |
| — Languages with colours | Charts, code, pictures and demos |  |
| Demos | Charts, code, pictures and demos |  |
| QR codes | Charts, code, pictures and demos |  |
| Notes | Write a talk |  |
| Time | Write a talk |  |
| Themes | Make a theme |  |
| — What this theme adds | Make a theme |  |
| Transitions | Sunguch and transitions |  |
| Mascots | Sunguch and transitions |  |
| — On one slide | Sunguch and transitions |  |
| — On every slide | Sunguch and transitions |  |
| — Two on one slide | Sunguch and transitions |  |
| — What a mascot says | Sunguch and transitions |  |
| Ski (classic) and Sunguch | Sunguch and transitions |  |
| — Slides it does differently | Sunguch and transitions |  |
| Saving and undo | The editor |  |
| — The file changed somewhere else | The editor |  |
| Versions | The editor |  |
| Give the talk | A group in the manual. Its pages are below |  |
| Two windows and a projector | Give the talk | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| — On the day | Give the talk | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| — A clicker | Give the talk | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| — The clock | Give the talk | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| — A blank screen | Give the talk | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| Notes and flashcards | Give the talk |  |
| Whiteboard | Give the talk |  |
| Light and dark | Give the talk |  |
| Offline copy | Give the talk |  |
| Look things up | A group in the manual. Its pages are below |  |
| Shortcuts | Look things up |  |
| — In the editor | Look things up |  |
| — During a talk, in both windows | Look things up |  |
| — During a talk, in your window | Look things up |  |
| — During a talk, in the audience's window | Look things up |  |
| The text file | Write a talk |  |
| — A whole slide | Write a talk |  |
| — Things to know | Write a talk |  |
| — Beside the text file | Write a talk |  |
| Commands | Look things up |  |
| Help from an AI assistant | Help from an AI assistant |  |
| What the words mean | Look things up |  |
| When something goes wrong | When something goes wrong |  |
| — It says "Not saved" | When something goes wrong |  |
| — I closed the page too soon | When something goes wrong |  |
| — "Port 4748 is taken" | When something goes wrong |  |
| — Something is listed under "To fix" | When something goes wrong |  |
| — The audience's window didn't open | When something goes wrong |  |
| — A picture doesn't show | When something goes wrong |  |
| — A live demo doesn't start | When something goes wrong |  |
| — A live demo stands still in my window | When something goes wrong |  |
| — The text on a slide is too small | When something goes wrong |  |
| — I deleted the wrong thing | When something goes wrong |  |

### REFERENCE.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Ski, for people who write code | Slides on your own website |  |
| Use it | Slides on your own website |  |
| The format | Slides on your own website |  |
| Give a talk | Slides on your own website | Without the parts nobody has tested yet: projectors, clickers, and presenting from a phone or tablet |
| Skills for AI assistants | Help from an AI assistant |  |
| The editor | Slides on your own website |  |
| Demos | Slides on your own website |  |
| Ski (classic) and Sunguch | Slides on your own website |  |
| Themes | Slides on your own website |  |
| — Let a deck choose | Slides on your own website |  |
| Characters | Slides on your own website |  |
| Transitions | Slides on your own website |  |
| Mascots on a slide | Slides on your own website |  |
| Coming from the old Ski | Coming from the old Ski |  |
| — Keys that changed | Coming from the old Ski |  |
| — Bring your slides over | Coming from the old Ski |  |
| — When to stay | Coming from the old Ski |  |
| Work on it | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |
| Licence | Terms, and the foot of every page |  |

### THEMES.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Make a theme | Make a theme |  |
| Before you start | Make a theme |  |
| — Make the folder | Make a theme |  |
| Level 1: colours | Make a theme |  |
| — Start with five | Make a theme |  |
| — Then the rest | Make a theme |  |
| — Dark slides | Make a theme |  |
| — Check it | Make a theme |  |
| Level 2: fonts and surfaces | Make a theme |  |
| — A font everybody has | Make a theme |  |
| — A font of your own | Make a theme |  |
| — Paper, corners and lines | Make a theme |  |
| Level 3: a look of your own | Make a theme |  |
| — The drawings | Make a theme |  |
| — Colours and places | Make a theme |  |
| — When one slide goes into the next | Make a theme |  |
| Who stands there | Make a theme |  |
| — A mascot of your own | Make a theme |  |
| Use and share it | Make a theme |  |
| — In one talk | Make a theme |  |
| — In all your talks | Make a theme |  |
| — From your own copy of Ski | Make a theme |  |
| — Give it to someone | Make a theme |  |
| — Fonts and licences | Make a theme |  |
| When a theme looks wrong | Make a theme |  |

### compose-plugin/README.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Your Compose app on a slide | Your Compose app on a slide |  |
| What you can get | Your Compose app on a slide |  |
| Before you start | Your Compose app on a slide |  |
| 1. Add the plugin | Your Compose app on a slide |  |
| — For a KMP app | Your Compose app on a slide |  |
| 2. Mark a component | Your Compose app on a slide |  |
| 3. Mark a full screen | Your Compose app on a slide |  |
| 4. Export | Your Compose app on a slide |  |
| 5. Put it on a slide | Your Compose app on a slide |  |
| Everything you can say in the marker | Your Compose app on a slide |  |
| When something goes wrong | Your Compose app on a slide |  |
| What it works with | Your Compose app on a slide |  |
| Good to know | Your Compose app on a slide |  |
| The samples | Your Compose app on a slide |  |
| Work on the plugin itself | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |

### CHANGELOG.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Changelog | What’s new |  |
| Next | Stays in the repo | Work that isn’t released yet |
| 0.3.0 - 2026-12-30 | What’s new |  |
| 0.2.0 - 2026-12-29 | What’s new |  |
| 0.1.0 - 2026-12-29 | What’s new |  |

### CONTRIBUTING.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Help with Ski | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |
| Run it | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |
| Where things are | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |
| Some rules | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |
| Releasing | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |
| How a change comes in | Stays in the repo | It is for people who change Ski itself, and they are in the repo already |

### exporter/README.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| Compose pieces | Stays in the repo | The older way, which the Gradle plugin replaced. Two guides for one job would confuse people |
| Add a piece | Stays in the repo | The older way, which the Gradle plugin replaced. Two guides for one job would confuse people |
| Good to know | Stays in the repo | The older way, which the Gradle plugin replaced. Two guides for one job would confuse people |

### starter-theme/README.md

| Section | Goes to | Why, or what to know |
| --- | --- | --- |
| NAME | Stays in the repo | It is copied into every new theme, for whoever gets that folder. Make a theme says the same |
| Use it | Stays in the repo | It is copied into every new theme, for whoever gets that folder. Make a theme says the same |
| Check it | Stays in the repo | It is copied into every new theme, for whoever gets that folder. Make a theme says the same |
| Give it to someone | Stays in the repo | It is copied into every new theme, for whoever gets that folder. Make a theme says the same |

### skills/

| Skill | Goes to | What to know |
| --- | --- | --- |
| `skills/ski-add-charts` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-add-code-pictures-demos` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-export-compose-demo` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-fix-talk` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-import-slides` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-improve-talk` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-make-mascot` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-make-theme` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-present-talk` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-use-mascots` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |
| `skills/ski-write-talk` | Help from an AI assistant | One card: its job, and a sentence to start it. The instructions themselves stay in the repo, because an assistant reads them, not a person |

### samples/ and starter/

| File | Goes to | What to know |
| --- | --- | --- |
| `samples/start-fast/talk.md` | A link on Write a talk | A whole talk to read. Home had it first, but it is about making an app start fast, and a newcomer may not write code. Home now has a small made-up talk about plants, in `site/make/browser/talks.ts` |
| `starter/talk.md` | Stays in the repo | `ski new` copies it, so people meet it on their own computer |
| `compose-plugin/samples` | Your Compose app on a slide | Its code and its exported demos |
