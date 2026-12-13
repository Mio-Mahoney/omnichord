import { describe, expect, it } from 'vitest';
import type { SampleBank } from './loader';
import { chordSample, harpSample } from './voices';

/** A bank of labelled stand-ins: the functions under test only pick buffers, they never read them. */
function bank(chordIds: string[], harpNotes: number[]): SampleBank {
  const fake = (label: string) => ({ label }) as unknown as AudioBuffer;
  return {
    chords: new Map(chordIds.map((id) => [id, fake(id)])),
    harp: new Map(harpNotes.map((midi) => [midi, fake(String(midi))])),
    rhythms: [],
    decoderDelay: 0,
  };
}

const label = (buffer: AudioBuffer) => (buffer as unknown as { label: string }).label;
const RECORDED = ['eb', 'bb', 'f', 'c', 'g', 'd', 'a', 'e', 'b'];

describe('chordSample', () => {
  const b = bank(RECORDED, []);

  it('plays the recording of a transposed key when there is one', () => {
    const s = chordSample(b, 0 + 11, ''); // C up 11 = B
    expect(label(s.buffer)).toBe('b');
    expect(s.rate).toBe(1);
  });

  it('shifts the recording a semitone below for keys without one', () => {
    for (const [pc, from] of [
      [1, 'c'],
      [6, 'f'],
      [8, 'g'],
    ] as const) {
      const s = chordSample(b, pc, '');
      expect(label(s.buffer)).toBe(from);
      expect(s.rate).toBeCloseTo(2 ** (1 / 12));
    }
  });

  it('wraps negative semitone counts', () => {
    expect(label(chordSample(b, -1, '').buffer)).toBe('b');
  });
});

describe('harpSample', () => {
  const b = bank([], [54, 55, 56, 101]);

  it('plays a recorded note as it is', () => {
    const s = harpSample(b, 55);
    expect(s && label(s.buffer)).toBe('55');
    expect(s?.rate).toBe(1);
  });

  it('tunes the nearest end of the recorded range for notes beyond it', () => {
    const high = harpSample(b, 104);
    expect(high && label(high.buffer)).toBe('101');
    expect(high?.rate).toBeCloseTo(2 ** (3 / 12));
    const low = harpSample(b, 49);
    expect(low && label(low.buffer)).toBe('54');
    expect(low?.rate).toBeCloseTo(2 ** (-5 / 12));
  });

  it('returns null without any strumplate recordings', () => {
    expect(harpSample(bank([], []), 60)).toBeNull();
  });
});
