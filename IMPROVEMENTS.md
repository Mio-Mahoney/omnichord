# Improvements

Audit of the online omnichord (React 15 + Howler, Create React App 1.0.10) and the plan to make it
play more like a real Suzuki Omnichord (OM-27 / OM-84 style). Items are grouped and ordered by
priority inside each group. Status: `planned`, `done` or `deferred` (with a reason).

## How the audit was done

- Read all of `src/` and the info page.
- Ran the original app (CRA 1.0.10 still starts on Node 22 with `NODE_OPTIONS=--openssl-legacy-provider`)
  and drove it with a Playwright script that logs every Web Audio source start/stop next to the key events.
- Analyzed every sample with ffmpeg: format, channel content, pitch of all 324 harp notes, chord loop
  boundaries and rhythm loop onsets.
- Checked the Omnichord owner's manuals (OM-84, OM-300, OM-108, OM-36) for how chord buttons combine.

### Bugs reproduced in the original

| # | Scenario | Observed |
|---|----------|----------|
| A | Press harp keys before any chord | Silence: the harp is disabled until a chord is chosen |
| B | Hold a chord key (memory off) and strum | Works, but every first press of a note fetches and decodes a file |
| C | Hold one harp key down (OS key repeat) | 11 notes for one press: every repeat event retriggers the note |
| D | Roll quickly across 6 harp keys | A new `Howl` per note; first play of each note is late (fetch + decode) |
| E | Memory off: hold `w`, press and release `e` | Chord stops although `w` is still held; harp then goes silent |
| F | Shift (or Caps Lock) + chord key | Nothing: `e.key` becomes `A`, which is not mapped |
| H | Quick `q`, `w`, `q` with memory on | 3 chord loops started, 1 stopped: a loop is left running |
| - | Strum `1` to `=` | Pitch is not ascending: files are ordered root/3rd/5th with the 5th an octave down (C4 E4 G3 C5 ...) |
| - | Hold a chord for more than 12 s | Loop point of the chord sample is not seamless (sample jump at the boundary) |
| - | Change tempo | Implemented as playback rate, so the drums change pitch |
| - | Open in Safari | Ogg Vorbis files do not play |
| - | Switch window while holding a key | `keyup` is lost, so the chord or zone stays stuck |

Root causes: the input model stores a single "current key" (`getCurrentKey`, one-hot `chords` and
`barSelect` state) instead of the set of held inputs; key events are matched by character (`e.key`)
without filtering repeats or modifiers; audio is created per press instead of played from preloaded buffers.

### What a real Omnichord does with several chord buttons

From the OM-84, OM-300 and OM-108 manuals: buttons of the same root combine into a richer chord.

| Buttons held (same root) | Chord |
|--------------------------|-------|
| Major + 7th | Major 7th |
| Minor + 7th | Minor 7th |
| Major + Minor | Diminished |
| Major + Minor + 7th | Augmented |

The manuals do not describe buttons of different roots held together. This app uses last-note
priority: the most recently pressed root wins, and releasing it falls back to a root that is still
held (the usual behavior of a monophonic chord selector and what players expect when sliding between buttons).

## P0: Playability

1. `planned` **Simultaneous input model.** Track every held input (keyboard key, mouse, each touch) separately so a chord key, several harp keys and rolls all work together. *Fixes B, E, H and the single "current key" design.*
2. `planned` **Ignore key repeat and modifier shortcuts.** Repeat events no longer retrigger, Ctrl/Cmd/Alt combos are left to the browser. *Fixes C and accidental notes on shortcuts.*
3. `planned` **Physical key codes (`e.code`).** Same layout on QWERTY, AZERTY, Dvorak, with Shift or Caps Lock on. *Fixes F.*
4. `planned` **Release everything on window blur / tab hide.** *Fixes stuck notes when focus leaves the page.*
5. `planned` **Chord button combinations like the real instrument** (table above), including the strumplate notes of maj7, m7, dim and aug. *Requested "two chord buttons" behavior, matched to the manuals.*
6. `planned` **Preloaded Web Audio buffers.** Fetch and decode every sample once at startup, play each note as an `AudioBufferSourceNode`. *Fixes D: no per-press fetch, decode or object churn.*
7. `planned` **Strumplate plays before a chord is chosen** (defaults to C major, like the instrument's harp which always has a chord), and keeps the last chord when memory is off. *Fixes A; matches the info page's own description.*
8. `planned` **Ascending strumplate.** Order the 12 zones by pitch (the first 12 chord tones from F#3 upward, the rule the samples follow). *Strumming now sweeps up or down like the real plate.*
9. `planned` **Mouse and touch.** Chord buttons are pressable; the strumplate can be strummed by dragging, with every zone crossed between two pointer events played, and multi-touch. *Requested; was keyboard only.*
10. `planned` **Seamless chord loops.** Crossfade the loop point when building the chord buffer. *Removes the jump every 12 s.*

## P1: Instrument features

11. `planned` **Harp sustain control** (short to long decay). *Real Omnichords have a sustain control for the strumplate.*
12. `planned` **Rhythm section with start/stop, 6 patterns and pitch-preserving tempo.** Rhythm loops are sliced at their onsets and rescheduled, so tempo changes speed without changing pitch; BPM shown. *Tempo by playback rate detuned the drums; the old "volume 0 means off" had no real start/stop.*
13. `planned` **Auto accompaniment synced to the chord.** While the rhythm runs, bass (root/fifth) and chord stabs play in the pattern and follow the current chord, switchable on/off. *Core behavior of the OM-84 rhythm section (auto bass/chord).*
14. `planned` **Separate chord, harp and rhythm volume with visible levels**, applied live (harp volume used to apply only to new notes). *Mixing like the instrument's three volume knobs.*
15. `planned` **Memory mode with indicator.** On: chord keeps sounding after release. Off: chord sounds only while held, harp keeps the last chord. *Existing feature, now visible and correct.*
16. `planned` **Visible feedback.** Held buttons, the sounding chord, every active strumplate zone, and a display with chord name, rhythm and tempo. *Only one zone could light up before, and nothing showed the chord name.*
17. `planned` **Sync start.** Optionally start the rhythm on the next chord press. *Common Omnichord rhythm feature, cheap once the scheduler exists.*
18. `planned` **Remember settings** (volumes, sustain, tempo, rhythm, memory) in local storage. *Personal instrument; settings should survive reloads.*

## P2: Platform and quality

19. `planned` **Safari-compatible audio.** Convert to MP3 (plays in Chrome, Firefox/Zen and Safari), mono (all samples are mono content: L = R), one harp recording per pitch (48 instead of 324 near-identical files), and calibrate decoder delay at startup so loops and note starts are sample accurate. Original Ogg files are kept as masters. *Safari cannot decode Ogg; total download drops from about 12 MB.*
20. `planned` **Toolchain: Vite + current React + TypeScript.** Drop CRA 1.0.10, Howler, lodash and react-router (the info view uses a hash link, so any static server works). *CRA 1.0.10 needs legacy OpenSSL flags and old dependencies.*
21. `planned` **Offline PWA.** Relative asset paths, service worker precaching the app and every sample, web app manifest with original icons. *Must work fully offline and from a plain local HTTP server.*
22. `planned` **Lint, typecheck, unit tests and end-to-end tests** (ESLint, Prettier, `tsc`, Vitest, Playwright including an offline reload test). *There was only a CRA smoke test.*
23. `planned` **Original, responsive look without Suzuki logos or photos**, accessible controls (labels, focus states, `aria-pressed`). *Avoids copying trademarks; the old layout used fixed background images.*
24. `planned` **Audio unlock and loading progress.** A start overlay resumes the AudioContext on the first gesture and shows sample loading progress. *Browsers block audio until a user gesture.*
25. `planned` **Info page and README updated**, keeping the upstream credit and links. *Instructions were out of date (Safari, clicking chords, rhythm on/off).*

## Deferred / out of scope

- `deferred` **Chord Computer** (OM-84 chord sequence recorder/playback). A separate feature with its own UI and storage; worth doing after the core instrument is solid.
- `deferred` **Web MIDI input** (play chords and strumplate from a MIDI controller). Not requested; the input model added here makes it a small follow-up.
- `deferred` **More voices / OM-108 sounds.** Would need new recordings; only OM-27 samples exist.
- `not fixable` **Keyboard ghosting.** Many keyboards cannot report certain 3+ key combinations; this is hardware and documented in the help text.

(More entries are added during implementation where needed.)
