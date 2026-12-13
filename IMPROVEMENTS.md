# Improvements

Audit of the online omnichord (React 15 + Howler, Create React App 1.0.10) and the plan to make it
play more like a real Suzuki Omnichord (OM-27 / OM-84 style). Items are grouped and ordered by
priority inside each group. Status: `done`, `deferred` (with a reason) or `not fixable`. Every planned item is done; notes
below say where the implementation differs from the plan.

## How the audit was done

- Read all of `src/` and the info page.
- Ran the original app (CRA 1.0.10 still starts on Node 22 with `NODE_OPTIONS=--openssl-legacy-provider`)
  and drove it with a Playwright script that logs every Web Audio source start/stop next to the key events.
- Analyzed every sample with ffmpeg: format, channel content, pitch of all 324 harp notes, chord loop
  boundaries and rhythm loop onsets.
- Checked the Omnichord owner's manuals (OM-84, OM-300, OM-108, OM-36) for how chord buttons combine.

### Bugs reproduced in the original

| #   | Scenario                                    | Observed                                                                                             |
| --- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A   | Press harp keys before any chord            | Silence: the harp is disabled until a chord is chosen                                                |
| B   | Hold a chord key (memory off) and strum     | Works, but every first press of a note fetches and decodes a file                                    |
| C   | Hold one harp key down (OS key repeat)      | 11 notes for one press: every repeat event retriggers the note                                       |
| D   | Roll quickly across 6 harp keys             | A new `Howl` per note; first play of each note is late (fetch + decode)                              |
| E   | Memory off: hold `w`, press and release `e` | Chord stops although `w` is still held; harp then goes silent                                        |
| F   | Shift (or Caps Lock) + chord key            | Nothing: `e.key` becomes `A`, which is not mapped                                                    |
| H   | Quick `q`, `w`, `q` with memory on          | 3 chord loops started, 1 stopped: a loop is left running                                             |
| -   | Strum `1` to `=`                            | Pitch is not ascending: files are ordered root/3rd/5th with the 5th an octave down (C4 E4 G3 C5 ...) |
| -   | Hold a chord for more than 12 s             | Loop point of the chord sample is not seamless (sample jump at the boundary)                         |
| -   | Change tempo                                | Implemented as playback rate, so the drums change pitch                                              |
| -   | Open in Safari                              | Ogg Vorbis files do not play                                                                         |
| -   | Switch window while holding a key           | `keyup` is lost, so the chord or zone stays stuck                                                    |

Root causes: the input model stores a single "current key" (`getCurrentKey`, one-hot `chords` and
`barSelect` state) instead of the set of held inputs; key events are matched by character (`e.key`)
without filtering repeats or modifiers; audio is created per press instead of played from preloaded buffers.

### What a real Omnichord does with several chord buttons

From the OM-84, OM-300 and OM-108 manuals: buttons of the same root combine into a richer chord.

| Buttons held (same root) | Chord      |
| ------------------------ | ---------- |
| Major + 7th              | Major 7th  |
| Minor + 7th              | Minor 7th  |
| Major + Minor            | Diminished |
| Major + Minor + 7th      | Augmented  |

The manuals do not describe buttons of different roots held together. This app uses last-note
priority: the most recently pressed root wins, and releasing it falls back to a root that is still
held (the usual behavior of a monophonic chord selector and what players expect when sliding between buttons).

## P0: Playability

1. `done` **Simultaneous input model.** Track every held input (keyboard key, mouse, each touch) separately so a chord key, several harp keys and rolls all work together. _Fixes B, E, H and the single "current key" design._ Chord changes caused by releases wait 70 ms, so letting go of a combination a few milliseconds apart does not latch or flash the intermediate chord.
2. `done` **Ignore key repeat and modifier shortcuts.** Repeat events no longer retrigger, Ctrl/Cmd/Alt combos are left to the browser. _Fixes C and accidental notes on shortcuts._ On macOS no `keyup` arrives for keys released while Cmd is held, so pressing Cmd releases the held keys.
3. `done` **Physical key codes (`e.code`).** Same layout on QWERTY, AZERTY, Dvorak, with Shift or Caps Lock on. _Fixes F._
4. `done` **Release everything on window blur / tab hide.** _Fixes stuck notes when focus leaves the page._
5. `done` **Chord button combinations like the real instrument** (table above), including the strumplate notes of maj7, m7, dim and aug. _Requested "two chord buttons" behavior, matched to the manuals._ The strumplate notes of every combination come from real recordings; maj7 and m7 chord sounds layer two recordings (C maj7 = C + the upper part of Em); dim and aug keep the recorded bass with a synthesized upper part, since no recordings exist. Levels were measured to match the recorded chords within about 1 dB.
6. `done` **Preloaded Web Audio buffers.** Fetch and decode every sample once at startup, play each note as an `AudioBufferSourceNode`. _Fixes D: no per-press fetch, decode or object churn._
7. `done` **Strumplate plays before a chord is chosen** (defaults to C major, like the instrument's harp which always has a chord), and keeps the last chord when memory is off. _Fixes A; matches the info page's own description._
8. `done` **Ascending strumplate.** Order the 12 zones by pitch (the first 12 chord tones from F#3 upward, the rule the samples follow). _Strumming now sweeps up or down like the real plate._
9. `done` **Mouse and touch.** Chord buttons are pressable; the strumplate can be strummed by dragging, with every zone crossed between two pointer events played, and multi-touch. _Requested; was keyboard only._
10. `done` **Seamless chord loops.** Crossfade the loop point when building the chord buffer. _Removes the jump every 12 s._ The crossfade gain is corrected for the correlation of the two regions; measured loop-point jumps are below normal sample-to-sample variation for all 27 loops.

## P1: Instrument features

11. `done` **Harp sustain control** (short to long decay). _Real Omnichords have a sustain control for the strumplate._
12. `done` **Rhythm section with start/stop, 6 patterns and pitch-preserving tempo.** Rhythm loops are sliced at their onsets and rescheduled, so tempo changes speed without changing pitch; BPM shown. _Tempo by playback rate detuned the drums; the old "volume 0 means off" had no real start/stop._ Slices start on whole sample frames; at the recorded tempo the sliced playback reproduces the original loop at more than 110 dB SNR (measured with an OfflineAudioContext).
13. `done` **Auto accompaniment synced to the chord.** While the rhythm runs, bass (root/fifth) and chord stabs play in the pattern and follow the current chord, switchable on/off. _Core behavior of the OM-84 rhythm section (auto bass/chord)._ The bass is a small synth voice (no isolated bass recordings exist), level-matched to the chords.
14. `done` **Separate chord, harp and rhythm volume with visible levels**, applied live (harp volume used to apply only to new notes). _Mixing like the instrument's three volume knobs._
15. `done` **Memory mode with indicator.** On: chord keeps sounding after release. Off: chord sounds only while held, harp keeps the last chord. _Existing feature, now visible and correct._
16. `done` **Visible feedback.** Held buttons, the sounding chord, every active strumplate zone, and a display with chord name, rhythm and tempo. _Only one zone could light up before, and nothing showed the chord name._
17. `done` **Sync start.** Optionally start the rhythm on the next chord press. _Common Omnichord rhythm feature, cheap once the scheduler exists._
18. `done` **Remember settings** (volumes, sustain, tempo, rhythm, memory) in local storage. _Personal instrument; settings should survive reloads._

## P2: Platform and quality

19. `done` **Safari-compatible audio.** Convert to MP3 (plays in Chrome, Firefox/Zen and Safari), mono (all samples are mono content: L = R), one harp recording per pitch (48 instead of 324 near-identical files), and calibrate decoder delay at startup so loops and note starts are sample accurate. Original Ogg files are kept as masters. _Safari cannot decode Ogg; total download drops from about 12 MB._ Result: 4.5 MB; MP3 versus master measures 35 to 54 dB SNR. All 324 harp recordings were verified against the expected chord tones.
20. `done` **Toolchain: Vite + current React + TypeScript.** Drop CRA 1.0.10, Howler, lodash and react-router (the info view uses a hash link, so any static server works). _CRA 1.0.10 needs legacy OpenSSL flags and old dependencies._
21. `done` **Offline PWA.** Relative asset paths, service worker precaching the app and every sample, web app manifest with original icons. _Must work fully offline and from a plain local HTTP server._
22. `done` **Lint, typecheck, unit tests and end-to-end tests** (ESLint, Prettier, `tsc`, Vitest, Playwright including an offline reload test). _There was only a CRA smoke test._
23. `done` **Original, responsive look without Suzuki logos or photos**, accessible controls (labels, focus states, `aria-pressed`). _Avoids copying trademarks; the old layout used fixed background images._
24. `done` **Audio unlock and loading progress.** A start overlay resumes the AudioContext on the first gesture and shows sample loading progress. _Browsers block audio until a user gesture._ Implemented without a blocking overlay: the first key press, click or touch unlocks audio and plays at the same time, and the display shows loading progress.
25. `done` **Info page and README updated**, keeping the upstream credit and links. _Instructions were out of date (Safari, clicking chords, rhythm on/off)._
26. `done` **Standalone desktop app** (added after the first review). `desktop/` packages the web build with Electron as a macOS `.app`/`.dmg`, Windows installer or Linux AppImage, served from inside the app with no server, no service worker and no network requests. _A standalone app was asked for; installing the PWA from the browser also works and needs no build tools._ Electron was chosen over a system-WebView wrapper (Tauri) because it runs the engine the test suite covers and needs no Rust toolchain; the cost is about 270 MB per app. Tested in Electron on Linux, unpacked and packaged; the macOS bundle was built from Linux and inspected, but not run on a Mac.
27. `done` **Shared transport** (added with the looper). The rhythm and the loop schedule on one lookahead clock in quarter notes, so the loop and the rhythm stay locked together and a tempo change moves both. Every sound is scheduled at an explicit audio-clock time; the chord pad and harp voices can be changed ahead of time, which loop playback needs. The rhythm scheduler became a track on it. Chromium's `currentTime` can move on in the middle of one event handler, which made a recorded note land a render quantum (about 9 ms) after the note heard, and could drop the first note of a loop's second time round; the engine now reads the clock once per task, and the end-to-end test that caught this (in about 1 run in 8) passes 40 times in a row.
28. `done` **Auto bass now switches while the rhythm runs.** Turning Auto bass off or on during the rhythm did nothing until the rhythm was restarted. _A bug in the first rebuild (the pattern was only rebuilt on a pattern change), reproduced with an end-to-end test that now passes._
29. `done` **Looper with chord recording and overdubs** (replaces the deferred Chord Computer). Rec records chord changes and strumplate notes; the loop closes where Rec is pressed (or on the nearest bar line with the rhythm), then plays while you play over it. Overdubs add strumplate layers; Undo removes the last one, Clear the loop. While a loop with chord changes plays, its chords drive the pad, auto bass and strumplate and the chord buttons rest. _A chord sequence recorder alone would cover only half of what a loop is used for; one first pass + overdub model covers both with one set of buttons._ Trade-off: chord changes in bar loops are snapped to eighth notes, so a slightly early or late press lands on the beat, but a deliberate off-beat change finer than an eighth note is moved.
30. `done` **WAV export.** A take renders offline (OfflineAudioContext) through the same sound graph as live play, any number of times round plus the ring-out, to a 16-bit mono WAV with dither. _Lets a loop leave the browser as audio._
31. `done` **Saved takes.** The current loop survives reloads; takes can be saved by name in local storage, loaded, deleted, and exported or imported as JSON take files (validated field by field on import). Takes are stored in beats, so they follow the tempo.
32. `done` **Vibrato, tone and synthesized voices, played from the trackpad.** One vibrato oscillator moves the pitch of every chord and strumplate sound (up to 40 cents either side, 3 to 8 Hz); Tone closes a lowpass below the middle and lifts the top above it. With Trackpad on, two-finger scrolling over the instrument plays them live: up and down for vibrato, left and right for tone, each sticking to its axis unless the gesture is diagonal; the controls panel still scrolls, and pinch-zoom is untouched. Chord and strumplate each get three synthesized voices (Organ, Strings, Reed; Music box, Pluck, Bell), levels measured to match the recordings within about 1 dB. All of it is saved with the settings and used by WAV export. _Trade-off: the voices are synthesized, not recorded, so they are stand-ins for the OM-108's sounds rather than copies, and need no extra downloads._
33. `done` **Transpose.** The nine chord columns (E♭ to B) left D♭, A♭ and F♯ unplayable. A Transpose control (a tritone either way, remembered with the other settings) shifts chords, strumplate and auto bass; column names, display and strumplate labels show the key you hear. Chords use the instrument's own recording of the new key where there is one (the three keys without one already replay the recording a semitone below), so most keys sound unprocessed. Strumplate notes play their own recordings too, and only notes shifted past either end of the recorded range (F♯3 to F7) are pitch-shifted, by at most the transpose amount. A loop plays and exports in the current transpose. _Trade-off: a loop does not remember the transpose it was recorded in, the same way it follows the current tempo._

## Deferred / out of scope

- `deferred` **Web MIDI input** (play chords and strumplate from a MIDI controller). Not requested; the input model added here makes it a small follow-up.
- `deferred` **Recorded OM-108 voices.** Would need new recordings; only OM-27 samples exist (synthesized voices are item 32).
- `not fixable` **Keyboard ghosting.** Many keyboards cannot report certain 3+ key combinations; this is hardware and documented in the help text.

- `deferred` **Automated runs in Safari (WebKit) and Firefox.** The automated suite runs in Chromium here; Playwright's Firefox and WebKit downloads are blocked in this environment. `npm run test:e2e:all` runs the same suite in all three on a machine that can install them.

## Verification

- Unit tests (Vitest, 108): chord combinations, strumplate layout against the shipped samples, the instrument state machine with a fake engine (held keys, repeats, rolls, pointer strums, memory, release grace, blur, stop), keymap, settings, DSP, the transport, rhythm track, pad timeline, the looper (with a fake clock and a real transport), takes and take files, storage and WAV encoding.
- End-to-end tests (Playwright, 30, Chromium, stable over 3 repeated runs): every bug in the table above is replayed against the production build and now behaves correctly; harp notes start within the key event (under 10 ms, no fetch or decode); mouse and two-finger strums; rhythm, sync start and auto bass; settings persistence; free loops repeating every note at the exact recorded time, bar loops with chords driving the instrument, overdub and undo, takes surviving a reload, save, load and delete, WAV export checked for format, length and sound; an offline reload that still loads and plays.
- The production build was also served by `python3 -m http.server` from a sub-folder: service worker scope, offline reload and playback work with no errors.
- Desktop app tests (Playwright with Electron, 5, stable over 3 repeated runs), run on Linux against both the unpacked project and the packaged app: loads every sample from inside the app, plays chords and the strumplate, no console errors or network requests, path traversal refused, external links open in the default browser.
