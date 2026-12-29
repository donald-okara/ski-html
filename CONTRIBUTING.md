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
| `exporter/` | Makes clips and live pages from Compose demos |

## Some rules

- Change the format test first.
- A clicker sends Page Up and Page Down. Those keys must always move the slides.
- The audience's window never shows notes, the clock or help.
- Everything has to work with no network.
- Every position of Sunguch comes from the pose and the seconds alone. No clocks and no random numbers there.
- Use plain words, in the interface and in the code.

## How a change comes in

Most of Ski is written in another repository and copied here. An accepted pull request is added there too, then comes back with the next copy.

By sending a change, you agree that it can be shared under the [Apache 2.0 licence](LICENSE).
