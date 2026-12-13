import { describe, expect, it } from 'vitest';
import { synthChordNotes } from './synthVoices';

describe('synthChordNotes', () => {
  it('voices the root low and the chord tones from G3 to F#4', () => {
    expect(synthChordNotes(0, 'major')).toEqual([48, 60, 64, 55]); // C3, C4 E4 G3
    expect(synthChordNotes(7, 'seventh')).toEqual([43, 55, 59, 62, 65]); // G2, G3 B3 D4 F4
  });

  it('keeps every note in its register for all roots', () => {
    for (let pc = 0; pc < 12; pc++) {
      const [bass, ...tones] = synthChordNotes(pc, 'minor7');
      expect(bass).toBeGreaterThanOrEqual(43);
      expect(bass).toBeLessThanOrEqual(54);
      for (const t of tones) {
        expect(t).toBeGreaterThanOrEqual(55);
        expect(t).toBeLessThanOrEqual(66);
      }
    }
  });
});
