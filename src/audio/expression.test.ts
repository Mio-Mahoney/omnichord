import { describe, expect, it } from 'vitest';
import { MAX_VIBRATO_CENTS, toneFilter, vibratoCents, vibratoHz } from './expression';

describe('vibrato', () => {
  it('is off at 0 and reaches its widest depth at 1, gently at first', () => {
    expect(vibratoCents(0)).toBe(0);
    expect(vibratoCents(1)).toBe(MAX_VIBRATO_CENTS);
    expect(vibratoCents(0.25)).toBeLessThan(MAX_VIBRATO_CENTS * 0.1);
  });

  it('runs from 3 to 8 Hz', () => {
    expect(vibratoHz(0)).toBe(3);
    expect(vibratoHz(1)).toBe(8);
  });
});

describe('toneFilter', () => {
  it('leaves the sound as recorded in the middle', () => {
    expect(toneFilter(0.5)).toEqual({ lowpass: 20_000, shelfGain: 0 });
  });

  it('closes a lowpass below the middle and lifts the top above it', () => {
    expect(toneFilter(0).lowpass).toBeCloseTo(450);
    expect(toneFilter(0.25).lowpass).toBeCloseTo(Math.sqrt(450 * 20_000));
    expect(toneFilter(0).shelfGain).toBe(0);
    expect(toneFilter(1)).toEqual({ lowpass: 20_000, shelfGain: 9 });
  });
});
