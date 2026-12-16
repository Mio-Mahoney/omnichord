# 04 · Restore navigation and focus

**Reproduce** — At 375 × 812, open a progression, close it with ×, scroll to the footer and open Instructions & info. Follow Learn chords & songs from Instructions. Firefox retained the prior scroll offset, skipping the headings. Closing a piece also left the library list below the viewport.

**Change** — Review [App](../../src/ui/App.tsx#L21), [Omnichord](../../src/ui/Omnichord.tsx#L35) and [showInstrument](../../src/ui/showInstrument.ts). Scroll to the destination and move keyboard focus to a suitable heading or control when the view changes. Respect reduced motion.

**Acceptance checks**

- Instructions opens with its title and Back link visible. Learn opens at the library heading and tabs.
- Opening a piece brings the instrument into view. × reveals the corresponding list. Closing the library returns to the instrument.
- Test on phone and desktop widths, including browser Back. Assert viewport position in browser tests. Playing chords must not reset scrolling or focus.
