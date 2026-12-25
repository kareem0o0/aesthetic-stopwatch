# Aesthetic Stopwatch

A calm, full-screen study timer: https://kareem0o0.github.io/aesthetic-stopwatch/

Stopwatch with laps, countdown, Pomodoro, moving backgrounds, music, rain and nature sounds, snow you can push around, focus mode, full screen, a small list for today and your study time for the week. No build step, no accounts, no trackers. Everything personal stays in the browser.

## What is where

| Path | What it does |
| --- | --- |
| `index.html`, `assets/` | The site. Plain HTML, CSS and JavaScript modules, served by GitHub Pages from `main`. |
| `assets/js/timer.js` | The clock. Works from timestamps, so it stays right in a background tab, after sleep and after a reload. |
| `assets/js/stage.js`, `shaders.js`, `weather.js` | Video backgrounds that cross-fade into their own loop, scenes painted by code, and the weather layer. |
| `assets/js/ambient.js` | Rain, waves, wind, fire, stream, night and brown noise, the chimes, and "Endless drift". All made by code. |
| `assets/js/spotify.js` | Spotify: sign-in (PKCE, no secret), player, playlists, disconnect. |
| `assets/js/pick.js` | The drop-down menus. |
| `data/scenes.json`, `data/tracks.json` | The hand-picked list. Made by `tools/make-scenes.py` and `tools/make-tracks.py`. |
| `data/refresh.json` | What the nightly job looks for. |
| `cloud/` | The nightly job, on Cloudflare's free plan. |

Run it locally with any static server, for example `python3 -m http.server`. Tests: `npm test` (Node 20 or newer, nothing to install). Before pushing a change to the page, run `npm run stamp`, so browsers never mix old and new files.

## What is new every day

1. **Nature clips and music.** Between midnight and 3 AM Cairo time a scheduled Worker (`cloud/worker/cron.js`) wakes `cloud/functions/api/refresh.js` every ten minutes. Each wake does one step: up to one new clip for each of seven nature categories from Wikimedia Commons, or up to two new tracks from the Internet Archive. Music comes only from artists named in `data/refresh.json`. Clips must be full HD or larger. Only free licences pass (CC0, public domain, CC BY, CC BY-SA). A small vision model looks at three frames of a clip and keeps only calm, good-looking ones with no people and no text. Some nights a category finds nothing good and stays as it is.
2. **Lofi loops.** 21 hand-checked loops are queued in `scenes.json` and come out one a day from 26 December 2026 to 15 January 2027.
3. If a source is down, the site keeps the last list it had. With nothing online at all, scenes painted by code and the sounds made on the device still work.

### Optional: new lofi loops every day after that

Pixabay has the lofi loops, and its search needs a free key. With a key saved as the secret `PIXABAY_KEY` in the Cloudflare Pages project (Settings, Variables and Secrets), the same job also adds up to five Pixabay loops a night. Never put the key in this repository or in the page.

### Changing the job

Code in `cloud/` does not deploy by itself on a push. In Cloudflare, open the Pages project `aesthetic-stopwatch` and create a deployment from `main` (root directory `cloud`). The Pages project needs a KV namespace bound as `KV`, Workers AI bound as `AI`, and the secret `REFRESH_KEY`. The Worker `aesthetic-stopwatch-cron` holds the same `REFRESH_KEY`. The job's log is in KV under `job` and `last`.

## Add a category

1. Add it to the categories in `tools/make-scenes.py` (id, name, accent color) with a few scenes, and run the script.
2. Add a line with the same id to `commons` or `pixabay` in `data/refresh.json`.

The page draws its category buttons from the data, so nothing else changes.

## Spotify

Needs Premium. On https://developer.spotify.com/dashboard create an app, choose the Web API and the Web Playback SDK, and set the redirect URI to exactly `https://kareem0o0.github.io/aesthetic-stopwatch/`. Copy the Client ID (not the secret) into Sound, Spotify on the site. It stays in that browser. A new app works for its owner and up to five people the owner adds.

## Credits and licences

Every scene and track is credited with its author and licence on the site's [credits page](https://kareem0o0.github.io/aesthetic-stopwatch/credits.html), and next to it while it plays.

- Pixabay loops: [Pixabay licence](https://pixabay.com/service/license-summary/). Some were made by their authors with AI tools.
- Wikimedia Commons clips and recordings: CC0, public domain, CC BY or CC BY-SA, as named for each. Clips may be slowed, trimmed and cross-faded.
- Internet Archive music: CC0 or CC BY, unchanged.
- Fonts: Fraunces, Figtree and Nunito, SIL Open Font License.

No media files are stored here. They play from the sites that host them.
