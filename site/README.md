# The website of Ski

See it on your computer, in the top folder of the repository:

```
npm ci
npx tsx site/make/build.tsx
```

Then open `site/public/index.html`. It needs no server.

- `make/` makes the site from Ski's docs, theme and components. `settings.ts` has the address of the site, and the day it went live.
- `talks/`, `demos/` and `pictures/` are what it shows: a made-up talk, the exported demos of the two sample apps, and pictures of Ski.
- `CONTENT.md` says where every section of the docs goes, and how the site keeps up with them. The build writes it.

The build tells you what to look at when the docs have changed. After you have read the pages it names, run it with `--seen`.

`npx tsx site/make/check.ts` looks at what was built: links, addresses, and anything that would come from another website.

Cloudflare Pages builds the same way and serves `site/public`. `make/_headers` is what it sends with every page.
