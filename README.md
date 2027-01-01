# Online Omnichord

A browser omnichord: 27 chord buttons, a strumplate harp, a rhythm section with auto
accompaniment and a looper with overdubs, saved takes and WAV export, played with the computer
keyboard, the mouse or touch. It is a static site with no
backend, and after the first visit it works fully offline (installable as an app).

![The instrument with a C major 7th held and three strumplate zones playing](docs/screenshot.png)

Based on [online-omnichord](https://github.com/arcticmatt/online-omnichord) by arcticmatt, the
project behind onlineomnichord.com. Its code and OM-27 recordings were the starting point for this app.
The web version is published at https://omnichord.miio.dev. See Credits in the app's info page.
[Omnichord.gif](Omnichord.gif) shows the original version.

## Playing

| Keys                               | Plays                                                 |
| ---------------------------------- | ----------------------------------------------------- |
| <kbd>Q</kbd> ... <kbd>O</kbd>      | major chords E♭ B♭ F C G D A E B                      |
| <kbd>A</kbd> ... <kbd>L</kbd>      | minor chords                                          |
| <kbd>Z</kbd> ... <kbd>.</kbd>      | 7th chords                                            |
| two or three buttons of one column | maj7 (major + 7th), m7 (minor + 7th), aug (all three) |
| <kbd>1</kbd> ... <kbd>=</kbd>      | the 12 strumplate zones, low to high                  |
| <kbd>Space</kbd>                   | rhythm start / stop                                   |
| <kbd>Enter</kbd>                   | loop: record, close the loop, overdub                 |
| <kbd>Esc</kbd>                     | stop everything                                       |

You can hold any number of keys at once. If you hold just major and minor in the same column,
the last one you pressed plays. Try holding C major, then press C minor. Release C minor to
hear C major again.

The keys follow their physical positions, so the layout stays the same across keyboard languages.
You can also click or tap the chord buttons and drag across the strumplate to play it. On a touch
screen, try strumming with several fingers at once. See `Instructions & info` for all the controls.

Use the Loop controls to record chords and strumplate notes, then play along with the recording.
When the rhythm is running, loops start on a bar line and last a whole number of bars. Each
overdub adds a strumplate layer. Undo removes the last layer.

Your browser saves takes in local storage. You can export and import takes as JSON files or
render a WAV file offline with the same sound engine you hear when you play.

## Learning library

`Learn chords & songs` in the footer opens a library under the instrument: freestyle basics,
common chord progressions (I-V-vi-IV, 12-bar blues, ii-V-I and more) with improvising tips, and
songs to cover. With a piece open, the buttons of the next chord glow and the guide moves on as you
play; any piece can be moved to any key, and the library sets Transpose so it fits the buttons.

The data is plain TypeScript in `src/library/`: add a progression to `progressions.ts` (Roman
numeral chart) or a song to `songs.ts` (chord symbol chart). The chart syntax is documented at the
top of `src/library/chart.ts`, and `library.test.ts` checks every entry parses, fits the buttons in
all 12 keys and uses a real rhythm. Only public-domain songs may carry lyrics; for any other song
add just the title, artist, key and chords (the test enforces the first part, the second is on you).

## Requirements

- Node.js 20.19+ or 22.12+ and npm (22.12+ for the desktop app).
- Only for regenerating samples: ffmpeg with libmp3lame.

## Run, build and serve

```bash
npm install
```

Development server with hot reload (http://localhost:5173):

```bash
npm run dev
```

Production build into `dist/`:

```bash
npm run build
```

Serve the build locally (http://127.0.0.1:4173):

```bash
npm run serve
```

`dist/` is a plain static folder with relative paths, so any static file server works, from the
root or from a sub-folder, with no rewrite rules. For example:

```bash
python3 -m http.server --directory dist 8080
```

Offline support uses a service worker, which browsers only enable on `https://` or on `localhost` /
`127.0.0.1`. Open the app once while online; when the footer shows "Works offline", every file and
sound is cached and it keeps working without a connection.

To use the build inside another wrapper (such as a local macOS app that serves a folder over a
local HTTP server), copy the contents of `dist/` into the folder it serves.

## Web version (Cloudflare)

The public web version runs on Cloudflare Workers as static files only (no server code), set up
by [wrangler.jsonc](wrangler.jsonc). Cloudflare's Git integration builds every push to `master`
with `npm run build` and publishes `dist/` with `npx wrangler deploy`; pushes to other branches get
a preview address. [public/\_headers](public/_headers) lets browsers cache the hashed files in
`assets/` for a year, while `index.html`, the service worker and the samples are rechecked on
each visit so updates reach players.

To try the Cloudflare setup locally (http://localhost:8787):

```bash
npm run build && npx wrangler dev
```

To deploy by hand instead of from GitHub (asks you to sign in to Cloudflare once):

```bash
npm run deploy
```

## Standalone app

There are two ways to get a standalone app with its own window and Dock or taskbar icon.

### Install from the browser (no build tools)

Serve the build (`npm run serve`, or any server on `localhost`), open it, then:

- Chrome or Edge (macOS, Windows, Linux): the install icon in the address bar, or the menu's
  "Cast, save, and share" > "Install page as app".
- Safari 17+ on macOS: File > Add to Dock.
- iPhone and iPad: Share > Add to Home Screen.

The installed app runs from its offline cache, so the server is no longer needed afterwards. When it
is opened while the server is running a newer build, the footer offers to reload into it.

### Desktop app (Electron)

`desktop/` wraps the same web build in an Electron app: a native `.app` (macOS), installer (Windows)
or AppImage (Linux) that needs no server and no browser. It runs the same engine as Chrome, the one
the test suite covers. The tradeoff is size: about 270 MB installed, since it bundles Chromium.

Requires Node.js 22.12+. Build it on the platform you want it for, from the repository root:

```bash
npm run desktop
```

That one command installs the dependencies when they are missing or out of date, builds the web
app, and writes the installer to `desktop/release/`: a `.dmg` on macOS, an `.exe` installer on
Windows, an AppImage on Linux. On macOS, open the `.dmg` and drag Online Omnichord to Applications.
Options go after `--`:

```bash
npm run desktop -- --test             # also run the desktop tests against the packaged app
npm run desktop -- --arch universal   # macOS: one app for Apple silicon and Intel Macs (twice the size)
npm run desktop -- --dir              # unpacked app only, faster (desktop/release/mac*/Online Omnichord.app)
npm run desktop -- --help             # all options
```

macOS apps can only be built on a Mac, and building the Windows installer anywhere but Windows
needs Wine. To get both without either, run the **Desktop app** workflow in GitHub Actions (Actions >
Desktop app > Run workflow). It builds and tests a universal `.dmg` on a Mac and an `.exe` installer
on Windows, and attaches them to the run as artifacts. It also runs on pull requests that change
the desktop build.

### Releasing

Pushing a version tag runs the same workflow and, once both builds pass their tests, publishes a
GitHub Release with the `.dmg` and the `.exe`. The tag must match the version in `package.json`.
To release the next version from an up-to-date `master`:

```bash
npm version patch   # or minor, major: updates package.json, commits and tags
git push --follow-tags
```

To release the version already in `package.json`, tag it: `git tag -a v2.0.0 -m v2.0.0`, then
`git push origin v2.0.0`.

`desktop/` has its own commands for working on the shell itself:

```bash
cd desktop
npm start          # build the web app and run it in Electron without packaging
```

The macOS build is ad-hoc signed, which is enough to run it on the Mac that built it. Copying it to
another Mac, or downloading the one GitHub Actions builds, makes Gatekeeper block it until you allow it with Open Anyway in System Settings >
Privacy & Security. Distributing it properly needs an Apple Developer ID certificate and
notarization, which this build does not do yet. The build targets the Mac's own processor unless you pass
`--arch universal`. The Windows installer is unsigned, so Windows SmartScreen warns before the first
run until you choose More info > Run anyway.

How it works: `desktop/main.js` serves `dist/` from inside the app over a private `app://` scheme,
so no port is opened and no service worker is needed. Links to other sites open in the default
browser, and the app makes no network requests. `desktop/electron-builder.config.mjs` holds the
packaging settings; the app version comes from the root `package.json`.

## Checks

```bash
npm run lint        # ESLint and Prettier
npm run typecheck   # TypeScript
npm test            # unit tests (Vitest)
```

End-to-end tests build nothing themselves: run `npm run build` first. They start `npm run serve` and
drive the app in a real browser. Install the browser once with `npx playwright install chromium`
(or set `PW_CHROMIUM_PATH` to an existing Chromium).

```bash
npm run test:e2e        # Chromium
npm run test:e2e:all    # Chromium, Firefox and WebKit (Safari's engine); run `npx playwright install` first
```

The desktop app has its own tests. They launch Electron on `dist/` (run `npm run build` and
`npm install` in `desktop/` first); on Linux without a display, prefix the command with `xvfb-run -a`.
Set `DESKTOP_APP` to the executable of a packaged build to test that build instead.

```bash
npm run test:desktop
```

## Samples

The original recordings (Ogg Vorbis) are kept as masters in `samples/masters/`. The files the app
ships in `public/samples/` and the metadata in `src/audio/sampleManifest.json` are generated from
them; do not edit those by hand. To regenerate:

```bash
npm run samples
```

The script converts to MP3 (decoded by Chrome, Firefox and Safari alike), mono (the masters are
mono content), keeps one recording per strumplate note, checks the pitch of every harp recording
against the expected chord tones, and finds the drum onsets used for tempo changes. App icons are
rendered from `public/icons/icon.svg` with `npm run icons`, including the desktop app icon
(`desktop/build/icon.png`).

## Project layout

```
src/
  music/theory.ts          chords, button combinations, strumplate notes
  input/keymap.ts          keyboard layout (physical key codes)
  instrument/Instrument.ts state machine: held inputs -> chord, harp notes, rhythm (no audio)
  instrument/settings.ts   settings persistence
  loop/Looper.ts           the looper: record, play, overdub, undo (no audio)
  loop/take.ts             take model, closing a pass into a loop, take files
  loop/storage.ts          working take and saved takes in local storage
  audio/loader.ts          fetch, decode, calibrate and prepare all samples once
  audio/engine.ts          live Web Audio engine: the sound graph on the shared transport
  audio/graph.ts           buses, chord pad, harp voices, rhythm voices (live or offline)
  audio/transport.ts       shared lookahead clock that the rhythm and the loop schedule on
  audio/rhythmTrack.ts     rhythm patterns as a transport track
  audio/padTimeline.ts     chord pad changes scheduled ahead in time
  audio/rhythm.ts          rhythm slices and auto accompaniment patterns
  audio/render.ts          offline rendering of a take; audio/wav.ts encodes it
  audio/voices.ts          chord, bass and drum-slice voices
  audio/dsp.ts             decoder delay measurement, seamless loops
  ui/                      React components
e2e/                       Playwright tests
desktop/                   Electron desktop app (main.js, packaging config, its own tests)
scripts/                   sample, icon and desktop app builds
.github/workflows/desktop.yml  builds and tests the desktop app on macOS and Windows
```
