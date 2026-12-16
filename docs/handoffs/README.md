# First release handoffs

Each row is one assignment based on commit `fa40621`. Send the linked file to its owner. Start the release check alongside the engineering work.

| Priority          | Assignment                                                           | Suggested owner |
| ----------------- | -------------------------------------------------------------------- | --------------- |
| Before publishing | [01 · Confirm publishing permission](01-publishing.md)               | Release owner   |
| High              | [02 · Align mobile harp labels and taps](02-harp.md)                 | Instrument UI   |
| High              | [03 · Fit lesson cards and chord labels on phones](03-layout.md)     | Responsive UI   |
| High              | [04 · Restore navigation and focus](04-navigation.md)                | Navigation      |
| High              | [05 · Correct the lesson explanations](05-lessons.md)                | Music education |
| High              | [06 · Keep explanations and chord names in key](06-transposition.md) | Music logic     |
| Normal            | [07 · Recover from malformed lesson links](07-links.md)              | Routing         |
| Normal            | [08 · Make Escape stop playback](08-escape.md)                       | Keyboard input  |

## Parallel work

- 02 owns strumplate styles. 03 owns cards, grids and chord button styles. Keep changes to `src/styles.css` local to those selectors.
- 05 and 06 share `src/library/progressions.ts`. Agree on how to represent note examples first, then merge the copy corrections before the dynamic examples. 03 owns layout in `Learn.tsx`, 06 owns explanation rendering.
- Use separate Playwright spec files for new flows. Build before running browser tests. After merging, run `npm run lint`, `npm test`, `npm run build` and `npm run test:e2e`.

The review used Firefox desktop and simulated phone viewports. Recheck touch and scrolling on a physical phone if available.
