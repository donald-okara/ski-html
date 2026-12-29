# NAME

A theme for Ski, made from Ski (classic).

- `theme.css` has the colours, fonts and surfaces, for light and dark slides.
- `index.js` has its name. You can leave it alone.

## Use it

For one talk, put `talk.json` beside `talk.md`, with the way to this folder in it:

```json
{ "theme": "../FOLDER" }
```

Or let Ski write that line: `ski new-theme FOLDER --for my-talk`.

## Check it

```
ski check-theme FOLDER
```

## Give it to someone

Give them this whole folder. If you put a font file in it, put the font's licence beside it. The drawings and colours that came from Ski are under the Apache License 2.0.

`ski manual before-you-start` begins the guide to making a theme.
