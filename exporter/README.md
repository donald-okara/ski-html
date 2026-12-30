# Compose pieces

**For your own app, use the [Gradle plugin](../compose-plugin/README.md).** It marks composables where they are and copies nothing. This older exporter is a project of its own: you copy a composable into it. It still works, and demos made with it do too.

Exports a Compose demo three ways, so a slide always has something to show: the real app running in a web page, a clip, and a still. Nothing here knows about the site that shows them.

From this folder, with the folder your site serves files from:

```
node export.mjs <public>/artifacts
```

It needs JDK 21, and the internet the first time. It writes:

| Output | Keep in git | Size |
| --- | --- | --- |
| `<name>/`: `still.png`, `clip.mp4`, `artifact.json` | Yes | 0.7 MB for `list-detail` |
| `_app/`: the live web build, shared by every piece | No | 14.9 MB, about 4.6 MB to download the first time |

The clip is encoded with ffmpeg, from `PATH` or the `FFMPEG` variable. Without ffmpeg, the stills and clips in git stay as they are and only the live build is made.

## Add a piece

1. Put the composable in `src/commonMain/kotlin/demos/<name>/` and describe it as an `Artifact`: its size, its fonts, and a `Script` of taps for the clip. `demos/listdetail/ListDetail.kt` is the example.
2. Add it to the list in `src/commonMain/kotlin/ski/artifacts/Artifacts.kt`.
3. Export, then show it with `ComposeDemo`. Its `piece` is the same details as `artifact.json`.

The still and clip are drawn from the same code as the live app, frame by frame, so they always match it.

## Good to know

- `src/wasmJsMain/resources/bridge.js` is the only link between the page and the slide. It says when the piece is ready or has failed, and passes on Esc, Page Up and Page Down.
- Text fonts and emoji are included, so it runs without the internet. Other scripts, such as Arabic or Chinese, need their Noto files in `src/wasmJsMain/resources/fonts/`. Without them the letters are missing, and nothing else breaks.
- A Compose update can change the names of the emoji files it asks for. If emoji disappear, look for the failed requests to `fonts/` in the browser.
- The fonts' licence is in `FONTS-OFL.txt`.
