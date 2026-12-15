---
version: 1
slug: 'src-ui-learn-tsx'
primary_target: 'src/ui/Learn.tsx'
related_targets: []
---

# Learn library: chord and progression view

Scope: the progression and song pages of the Learn library (src/ui/Learn.tsx, styles.css). Mode: Read (the learner understands), with Operate moments (key menu, practice guide).
Audience: complete beginners, on a laptop, playing the instrument right above.
Job: see what to press for each chord, see the progression's pattern on the instrument, understand why it works. Plain words by default, full theory behind a toggle. Revision 2026-12-15 (Mio): the piece is drawn on the real instrument, not on a separate picture of it.
Constraints: keep practice mode, key menu, auto transpose, routes, scroll fix; no lyrics for non-public-domain songs; extension of the incumbent instrument world, no DESIGN.md change.

## Direction contract

THESIS: The instrument is the map. Refuses the chord-sheet default of letters in boxes and the picture-of-the-instrument default: the open piece is written onto the real chord buttons (numeral, role colour, step numbers) and the real strumplate (each zone's note and chord tone), so what you read is what you press.

OWN-WORLD: The instrument's world continued: ivory keys on a warm panel, the amber-on-black display for the active step, and three role colours used only as meaning (home blue, away violet, tension burnt orange, plus a neutral for borrowed colour). Adaptation, cited: green is the instrument's existing "play this next" state (the glowing target buttons, `.chord-button[data-target]`), so green marks the current step everywhere and cannot also mean home; amber stays the display's own colour. Marks sit inside the real keys and never take pointer events; unused keys step back to half strength. No arrows on the playing surface: the order is the step numbers and the pinned step strip.

STORY: Opening a piece brings the instrument into view with the piece written on it and the step strip pinned in the practice bar. The learner plays the glowing chord, watches the step number advance, points at a step (or a chord card) to preview its buttons and notes without sound, then scrolls down to read why it works and each chord's card.

FIRST VIEWPORT: The practice bar (next chord, step strip, navigation) over the instrument, whose used buttons carry numerals and step numbers and whose strumplate names each zone's chord tone. Below the fold: key, rhythm and explain switch, "why it works" with the role legend, the chart, the chord cards.

FORM: Extension of an existing surface; seed: none (pinned) "see the notes on the instrument they are learning to use to see what they have to press ... what pattern does that progression follow (roman numerals)".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
