# 06 · Keep explanations and chord names in key

**Reproduce** — Open `#/learn/progressions/pop`, select Music theory and change the key to G major. The cards change to G–D–Em–C while the explanation still names C–G–A–F. Then open `#/learn/songs/im-yours` in B major. The guide asks for G♯m while the instrument labels the column A♭.

**Change** — Review [explanation rendering](../../src/ui/Learn.tsx#L494), [key spelling](../../src/library/chart.ts), [button labels](../../src/ui/ChordButtons.tsx) and [card diagrams](../../src/ui/ChordMap.tsx). Derive note examples from the selected key or use key-independent wording. Use consistent spellings across the lesson and instrument, including accessible names. Coordinate copy with 05.

**Acceptance checks**

- Check pop and ii–V–I in their default key, a sharp key and a flat key. Verify chord names and any named note movements.
- In I'm Yours, the learner can match G♯m directly to its column. Preserve the sounding pitch, keyboard mapping and free-play behaviour.
- Add browser coverage for a key change and the G♯m example.
