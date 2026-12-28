# Crown & Board — Chess

An offline-ready chess game you can install on Android, Windows, and iOS. Play against a built-in AI with five difficulty levels (about 600 to 1800 Elo).

## Features
- Five AI levels, from Novice to Club Master, running in a background Web Worker
- Tap-to-move and drag-and-drop, smooth animations, sounds, and haptics
- Optional clocks (Bullet, Blitz, Rapid, Custom), Undo, Hint, and Resign
- Four board themes, two piece sets, and Light/Dark mode
- Saves your game automatically and tracks your win/loss/draw record per level
- Works offline after the first visit (Progressive Web App)

## Install on your device
Open the GitHub Pages link for this repository, then:
- **iOS (Safari):** Share → Add to Home Screen
- **Android (Chrome):** Menu (⋮) → Install app
- **Windows (Chrome/Edge):** Click the Install icon in the address bar

## Development
Requires [Bun](https://bun.sh). There are no npm dependencies.

```bash
bun test          # run engine tests
bun run build     # build into dist/
bun run dev       # serve dist/ on http://localhost:4173
```

The live site is served by GitHub Pages from the `gh-pages` branch, which holds the built `dist/` files. To publish an update, run `bun run build` and push the contents of `dist/` to `gh-pages`.
