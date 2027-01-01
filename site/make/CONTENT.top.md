# What is on the site, and where it comes from

`site/make/build.tsx` writes this file. Change `site/make/map.ts` or `site/make/CONTENT.top.md`, and build again.

## Pages

{{PAGES}}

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

The screen about Ski Remote is in `site/make/remote/`, words and all. No other page mentions the app until it is finished. It is a design, and the site says so. When the app is out, change the words there. `SHOW` takes it off the site.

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

## Left out on purpose

Ski is for writing and giving a talk on a computer. The site doesn't offer it on a phone or a tablet, and needs no note about that. These stay off the site, also while the docs still have them:

- MANUAL.md, "A small screen" and "Present on a phone or tablet". What a narrow window does is on The editor, under "A narrow window".
- MANUAL.md, "Notes and flashcards": swiping a card away. The site names the button.
- REFERENCE.md, "The editor": the columns on a laptop, a tablet and a phone.
- README.md: the picture of the editor on a tablet and a phone.
- The swipes in the lists of keys.

What stays: the phones around demos, a phone that reads a QR code, people who read a page with slides on their own phone, and the teaser for Ski Remote on the home page, which is an app of its own.

The site leaves out everything that isn't released, except Ski Remote, which the home page calls "Coming soon".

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

Ski Remote isn't out, so the page doesn't mention it.

## Every section of the docs

{{COUNT}}. A dash marks a section inside the one above it.

{{SECTIONS}}

### skills/

| Skill | Goes to | What to know |
| --- | --- | --- |
{{SKILLS}}

### samples/ and starter/

| File | Goes to | What to know |
| --- | --- | --- |
| `samples/start-fast/talk.md` | A link on Write a talk | A whole talk to read. Home had it first, but it is about making an app start fast, and a newcomer may not write code. Home now has a small made-up talk about plants, in `site/make/browser/talks.ts` |
| `starter/talk.md` | Stays in the repo | `ski new` copies it, so people meet it on their own computer |
| `compose-plugin/samples` | Your Compose app on a slide | Its code and its exported demos |
