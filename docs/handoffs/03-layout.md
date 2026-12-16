# 03 · Fit lesson cards and chord labels on phones

**Reproduce** — In Firefox at 375 × 812, open `#/learn/progressions/ii-v-i`. Under “How to play the 3 chords”, the three cards overlap, obscuring fourth notes and badges. On the instrument, Imaj7 extends into the neighbouring column.

**Change** — Review [card columns](../../src/ui/Learn.tsx#L417), [card headers and notes](../../src/styles.css#L1600), [narrow grids](../../src/styles.css#L1726) and [button labels](../../src/styles.css#L1097). Stack cards when needed and compact the button annotations. Assignment 02 owns the harp.

**Acceptance checks**

- At 375px, Dm7, G7 and Cmaj7 each show four notes, their role and key instructions without overlap or horizontal page scrolling.
- Check both explanation modes and the four-card pop lesson. Keep desktop alignment intact.
- Verify that Imaj7 and V7 remain distinguishable on the instrument. Include a phone-width screenshot with the change.
