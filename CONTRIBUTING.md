# Help with Ski

Thank you for looking. Found a bug, or something hard to understand? Open an issue. For a change bigger than a small fix, open an issue first, so nobody does the work twice.

## Run it

You need Node 22 or newer.

```
npm install
node cli/ski.mjs present samples/start-fast
```

That runs from the source, so there is nothing to build. Reload the page to see a change to a talk. Start the command again to see a change to the code.

| Command | What it does |
| --- | --- |
| `npm test` | Builds the package and runs the tests |
| `npm run lint` | Checks the types |
| `npm run build` | Makes `dist/`, which is what people install |
| `npm run try` | Builds the package, installs it in an empty folder and makes a talk with it |

All four have to pass. They run again on every pull request.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/format/` | Turns the text into slides. It never throws: a mistake comes back as a message with a line number |
| `src/view/` | Draws slides, charts, code and QR codes |
| `src/talk/` | The two windows of a live talk |
| `cli/` | The `ski` command |
| `themes/alpenglow/` | Ski (classic), and Sunguch the hare |
| `samples/`, `starter/` | Talks to open and to copy |
| `starter-theme/` | What `ski new-theme` copies |
| `skills/` | Instructions for AI assistants |
| `compose-plugin/` | The Gradle plugin that makes stills, clips and live pages from somebody's own Compose app. It is not in the npm package. Tests: `./gradlew :plugin:test` in that folder |
| `exporter/` | The older way to do that, in a project of its own |

## Some rules

- Change the format test first.
- A clicker sends Page Up and Page Down. Those keys must always move the slides.
- The audience's window never shows notes, the clock or help.
- Everything has to work with no network.
- Every position of Sunguch comes from the pose and the seconds alone. No clocks and no random numbers there.
- Use plain words, in the interface and in the code.

## Releasing

1. Change the version: `npm version 0.2.0 --no-git-tag-version`. It changes `package.json` and `package-lock.json`.
2. In `CHANGELOG.md`, write `## 0.2.0 - 2027-01-31` under **Next**, with the date of that day, and move the lines there.
3. When that is on `main` and its tests pass, push the tag: `git tag v0.2.0 && git push origin v0.2.0`.

GitHub then runs every test, publishes to npm and makes the release from the changelog. It stops before publishing if the versions differ, the changelog has no entry, the commit is not on `main` or npm has that version already. If it stops, delete the tag, fix the problem and push the tag again.

## How a change comes in

Most of Ski is written in another repository and copied here. An accepted pull request is added there too, then comes back with the next copy.

By sending a change, you agree that it can be shared under the [Apache 2.0 licence](LICENSE).
