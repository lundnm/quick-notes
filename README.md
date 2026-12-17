# Quick Notes

A notes app for **Meta Ray-Ban Display** glasses. Pinch once, speak a thought, it's saved. Glance back at what matters.

**Launch URL:** https://lundnm.github.io/quick-notes/

v2 "Thought Stream": a glowing capture ring, a save animation that streams the note away, and a depth carousel of every note. Works offline after the first load.

## How to use it

| Input | What it does |
|---|---|
| Swipe (Neural Band or touchpad) | Move between controls |
| Pinch / select | Press the focused control |
| Back | Go back one screen; on Home, leave the app |

- **The ring** is focused when the app opens. Select it, dictate or write, and the note saves as soon as you commit, with a visible "Saved" and a spoken "Note saved".
- **Home** shows your pinned note (or the newest one) at a glance.
- **Stream** lists every note, pinned first, then newest first. Select one to read all of it, **Pin** it to home, or **Delete** it (select twice to confirm).

## Data

Notes are stored only on the glasses (`localStorage` key `example-quick-notes:notes`, up to 500 notes; the pin is in `example-quick-notes:pin`). Nothing is sent anywhere.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | The app |
| `icon.svg`, `icon.png`, `favicon.png` | Icons |
| `sw.js` | Offline shell (cache `example-quick-notes-v*`) |
| `.well-known/meta-wearables-manifest.json` | Web App manifest for the glasses |
| `.nojekyll` | Keeps GitHub Pages from dropping `.well-known/` |

Plain HTML, CSS and JS with no build step, rendered on a 600×600 additive display, where black is see-through.
