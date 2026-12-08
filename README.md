# Quick Notes

A small notes app for **Meta Ray-Ban Display** glasses. Write a note hands-free and glance back at your recent notes.

**Launch URL:** https://lundnm.github.io/quick-notes/

This is the studio's example app. It shows the platform basics every later app builds on: spatial navigation, the system text composer, and Back.

## How to use it

| Input | What it does |
|---|---|
| Swipe (Neural Band or touchpad) | Move between controls |
| Pinch / select | Press the focused control |
| Back | Go back one screen; on Home, leave the app |

- **New note** opens the system composer. Dictate or type, and the note saves with a visible "Saved" and a spoken "Note saved".
- **Recent** lists notes newest first. Select one to read all of it.

## Data

Notes are stored only on the glasses (`localStorage`). Nothing is sent anywhere.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | The app |
| `icon.svg`, `icon.png`, `favicon.png` | Icons |
| `.well-known/meta-wearables-manifest.json` | Web App manifest for the glasses |
| `.nojekyll` | Keeps GitHub Pages from dropping `.well-known/` |

Plain HTML, CSS and JS with no build step, rendered on a 600×600 additive display, where black is see-through.
