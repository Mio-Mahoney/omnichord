---
version: 1
slug: 'src-ui-learn-tsx'
primary_target: 'src/ui/Learn.tsx'
related_targets: []
---

# Learn library: chord and progression view

Scope: the progression and song pages of the Learn library (src/ui/Learn.tsx, styles.css). Mode: Read (the learner understands), with Operate moments (key menu, practice guide).
Audience: complete beginners, on a laptop, playing the instrument right above.
Job: see what to press for each chord, see the progression's pattern on the instrument, understand why it works. Plain words by default, full theory behind a toggle.
Constraints: keep practice mode, key menu, auto transpose, routes, scroll fix; no lyrics for non-public-domain songs; extension of the incumbent instrument world, no DESIGN.md change.

## Direction contract

THESIS: The progression is a path across the buttons. Refuses the chord-sheet default of letters in boxes: every chord is drawn on the instrument's own 9x3 grid, and the key is a map you can see.

OWN-WORLD: The instrument's world continued: ivory keys on a warm panel, the amber-on-black display for the active step, and three role colours used only as meaning (home blue, away violet, tension burnt orange, plus a neutral for borrowed colour). Adaptation, cited: green is the instrument's existing "play this next" state (the glowing target buttons, `.chord-button[data-target]`), so green marks the current step everywhere and cannot also mean home; amber stays the display's own colour. Buttons drawn as the same rounded staggered keys, at map and miniature scale.

STORY: The learner sees the key map with the path, reads why it works in plain words (or theory), sees each chord's buttons and notes, plays along as the current step lights on the map, the strip and the instrument.

FIRST VIEWPORT: Under the instrument: title row with key, rhythm and the Plain words / Music theory switch; then the key map (left, large) beside the "why it works" text and role legend; the step strip beneath.

FORM: Extension of an existing surface; seed: none (pinned) "see the notes on the instrument they are learning to use to see what they have to press ... what pattern does that progression follow (roman numerals)".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
