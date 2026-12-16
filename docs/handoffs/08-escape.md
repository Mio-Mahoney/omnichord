# 08 · Make Escape stop playback

**Reproduce** — Start the rhythm with Space, use Tab to focus an ordinary button, then press Escape. The [keyboard focus guard](../../src/ui/useKeyboard.ts#L49) skips Stop on keyboard-focused controls. [Instructions](../../src/ui/Info.tsx#L107) says Escape silences everything.

**Change** — Allow the stop action through that guard. Preserve native Space and Enter activation on focused controls and Escape handling in open dialogs and menus.

**Acceptance checks**

- With a button or slider focused via Tab, Escape silences the chord, rhythm and playing loop. The recorded take remains available.
- Opening Takes and pressing Escape still dismisses the dialog. Space and Enter still activate tabbed buttons.
- Add a browser regression test alongside [keyboard tests](../../e2e/keyboard.spec.ts). Cover keyboard focus separately from pointer focus.
