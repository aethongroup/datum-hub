# DATUM hub

One program that holds every DATUM product, published or not, and runs each one at its newest live
build. He opens it, says whether he is on a computer or a phone, and gets the catalogue for that side;
tapping a program runs it inside the hub, under a bar the hub draws itself.

This repository is the hub's source of truth. The page at https://datum-hub-4o8.pages.dev is deployed
from `ui/` here by `.github/workflows/pages.yml`, and the deploy stamps `ui/build.json` and then asks
the edge to confirm the commit it is serving. Nothing is deployed from a working tree anywhere else.

## What is where

- `ui/` - the page itself, and the only thing the web deploy publishes.
  - `index.html`, `style.css`, `app.js` - the chooser, the catalogue, the program viewer, app info.
  - `feed-core.js` - how a product's builds are worked out from the fleet's releases (shared with the desktop build).
  - `feed-web.js` - reads the registry and the releases API; also reads `build.json` so the page can state its own build.
  - `bridge-web.js` / `bridge-android.js` - what a browser can do and what a phone can do; same UI on top.
- `fleet.json` - the registry the page reads: one line per product, the tag prefixes each one uses, the
  live web address where there is one, `site` (whether the company site lists the product, which is what
  the Live/Draft chip says), and `noFrame`, the programs that refuse to be shown inside another page
  (with the reason and where that rule lives). `site` is a claim about another site, so `site-flags.mjs`
  checks it against that site on a clock and fails when the two disagree.
- `main.js`, `preload.js`, `webbar-preload.js`, `package.json` - the Electron build (Linux AppImage/deb, Windows installer).
- `capacitor.config.json`, `android-apply.mjs`, `build/` - the Android build: same `ui/` tree in a webview,
  status bar hidden so the app is the whole screen.
- `RELEASE-NOTES.md` - what changed, by release.

## Rules this tree keeps

- Nothing is invented: a version, a count or a date that cannot be read is said to be unreadable rather
  than guessed.
- Every card states one fact once, on the control that acts on it.
- A program that cannot run where you are says so; a program that refuses to be framed opens on its own
  page rather than in an empty box.
- The hub's own build is printed in app info, from `build.json`, not typed into the source.
