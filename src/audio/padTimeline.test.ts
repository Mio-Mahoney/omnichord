import { describe, expect, it } from 'vitest';
import type { Chord } from '../music/theory';
import { PadTimeline } from './padTimeline';

const C: Chord = { root: 'C', quality: 'major' };
const F: Chord = { root: 'F', quality: 'major' };
const G: Chord = { root: 'G', quality: 'major' };

interface FakeVoice {
  readonly name: string;
  readonly start: number;
  stop: number | null;
}

function setup() {
  const voices: FakeVoice[] = [];
  const pad = new PadTimeline<FakeVoice>({
    start: (chord, when) => {
      const v = { name: chord.root, start: when, stop: null };
      voices.push(v);
      return v;
    },
    stop: (v, when) => {
      if (v.stop === null || when < v.stop) v.stop = when;
    },
  });
  /** What sounds at a time: voices that started and have not stopped. */
  const soundingAt = (t: number) =>
    voices.filter((v) => v.start <= t && (v.stop === null || v.stop > t)).map((v) => v.name);
  return { pad, voices, soundingAt };
}

describe('PadTimeline', () => {
  it('plays chord changes at their times, including ones scheduled ahead', () => {
    const { pad, soundingAt } = setup();
    pad.setChord(C, 1);
    pad.setChord(F, 2);
    pad.setChord(G, 3);
    expect(soundingAt(1.5)).toEqual(['C']);
    expect(soundingAt(2.5)).toEqual(['F']);
    expect(soundingAt(3.5)).toEqual(['G']);
  });

  it('a change replaces what was scheduled after it', () => {
    const { pad, soundingAt } = setup();
    pad.setChord(C, 1);
    pad.setChord(F, 2); // scheduled ahead
    pad.setChord(null, 1.5); // stop before it
    expect(soundingAt(1.2)).toEqual(['C']);
    expect(soundingAt(1.7)).toEqual([]);
    expect(soundingAt(2.5)).toEqual([]);
    expect(pad.chordAt(2.5)).toBeNull();
  });

  it('keeps the chord going when a scheduled change is withdrawn', () => {
    const { pad, soundingAt } = setup();
    pad.setChord(C, 1);
    pad.setChord(F, 2);
    pad.setChord(C, 1.5); // same chord again: the change to F no longer happens
    expect(soundingAt(2.5)).toEqual(['C']);
  });

  it('is silent while muted, and the chord comes back when unmuted', () => {
    const { pad, soundingAt } = setup();
    pad.setChord(C, 1);
    pad.setMuted(true, 2);
    pad.setChord(F, 3);
    pad.setMuted(false, 4);
    expect(soundingAt(1.5)).toEqual(['C']);
    expect(soundingAt(3.5)).toEqual([]);
    expect(pad.chordAt(3.5)).toEqual(F); // accompaniment still follows the chord
    expect(soundingAt(4.5)).toEqual(['F']);
  });

  it('never has two voices at once', () => {
    const { pad, voices } = setup();
    for (let i = 0; i < 20; i++) pad.setChord(i % 2 ? C : F, i * 0.1);
    pad.setMuted(true, 1);
    pad.setMuted(false, 1.05);
    for (let t = 0; t < 2.5; t += 0.01) {
      const n = voices.filter((v) => v.start <= t && (v.stop === null || v.stop > t)).length;
      expect(n).toBeLessThanOrEqual(1);
    }
  });

  it('restarts every voice from a time', () => {
    const { pad, voices, soundingAt } = setup();
    pad.setChord(C, 1);
    pad.restart(2);
    expect(voices).toHaveLength(2);
    expect(soundingAt(2.5)).toEqual(['C']);
  });
});
