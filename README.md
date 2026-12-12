# Online Omnichord

A browser omnichord: 27 chord buttons, a strumplate harp and a rhythm section with auto
accompaniment, played with the computer keyboard, the mouse or touch. It is a static site with no
backend, and after the first visit it works fully offline (installable as an app).

![The instrument with a C major 7th held and three strumplate zones playing](docs/screenshot.png)

This is a personal, modified copy of [arcticmatt/online-omnichord](https://github.com/arcticmatt/online-omnichord)
(the source of onlineomnichord.com). The original code and its sound samples, recorded by the
original author from an OM-27, have no license: keep this repository private and do not publish
or deploy it. [Omnichord.gif](Omnichord.gif) shows the original version.

See [IMPROVEMENTS.md](IMPROVEMENTS.md) for what changed and why.

## Playing

| Keys                               | Plays                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------- |
| <kbd>Q</kbd> ... <kbd>O</kbd>      | major chords E♭ B♭ F C G D A E B                                           |
| <kbd>A</kbd> ... <kbd>L</kbd>      | minor chords                                                               |
| <kbd>Z</kbd> ... <kbd>.</kbd>      | 7th chords                                                                 |
| two or three buttons of one column | maj7 (major + 7th), m7 (minor + 7th), dim (major + minor), aug (all three) |
| <kbd>1</kbd> ... <kbd>=</kbd>      | the 12 strumplate zones, low to high                                       |
| <kbd>Space</kbd>                   | rhythm start / stop                                                        |
| <kbd>Esc</kbd>                     | stop everything                                                            |

Any number of keys can be held together. Keys work by position, so the layout is the same on any
keyboard language. The chord buttons can also be clicked or touched, and the strumplate strummed
by dragging across it (several fingers at once on touch screens). The info page in the app
(`Instructions & info`) explains every control.

## Requirements

- Node.js 20.19+ or 22.12+ and npm.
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
sound is cached and it keeps working without a connection. To install it as an app, use the
browser's install / "Add to Dock" / "Add to Home Screen" option.

To use the build inside another wrapper (such as a local macOS app that serves a folder over a
local HTTP server), copy the contents of `dist/` into the folder it serves.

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
rendered from `public/icons/icon.svg` with `npm run icons`.

## Project layout

```
src/
  music/theory.ts          chords, button combinations, strumplate notes
  input/keymap.ts          keyboard layout (physical key codes)
  instrument/Instrument.ts state machine: held inputs -> chord, harp notes, rhythm (no audio)
  instrument/settings.ts   settings persistence
  audio/loader.ts          fetch, decode, calibrate and prepare all samples once
  audio/engine.ts          Web Audio engine: buses, chord pad, harp voices, rhythm
  audio/scheduler.ts       lookahead rhythm scheduler
  audio/rhythm.ts          rhythm slices and auto accompaniment patterns
  audio/voices.ts          chord, bass and drum-slice voices
  audio/dsp.ts             decoder delay measurement, seamless loops
  ui/                      React components
e2e/                       Playwright tests
scripts/                   sample and icon generation
```
