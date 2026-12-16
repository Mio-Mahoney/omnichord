# 02 · Align mobile harp labels and taps

**Reproduce** — In Firefox at 375 × 812, open `#/learn/progressions/pop` in Plain words and play C. The 256px harp contained 434px of labels in review. Only keys 1–7 showed. Pressing the center of 2 (C) triggered zone 3 (E).

**Change** — Check [pointer mapping](../../src/ui/Strumplate.tsx#L23) and [horizontal harp styles](../../src/styles.css#L1776). Keep all 12 zones equal and shrinkable. Compact the labels as needed. Leave lesson cards to assignment 03.

**Acceptance checks**

- At 375px, all 12 zones fit in both explanation modes. Pressing each visible center activates that same zone.
- Dragging across the plate reaches all 12 zones in order. Desktop vertical playing and free play still work.
- Add a browser test that checks visible bounds and the held zone for each center press.
