import { describe, expect, it } from 'vitest';
import manifest from './sampleManifest.json';
import { ACCOMPANIMENT, RHYTHMS, bassNote, loopEvents, recordedBpm, slicePlayTime } from './rhythm';

const SR = manifest.sampleRate;

describe('rhythm patterns', () => {
  it('has six patterns, each with an accompaniment inside the loop', () => {
    expect(RHYTHMS.map((r) => r.id)).toEqual(['rock', 'waltz', 'slowrock', 'latin', 'foxtrot', 'swing']);
    for (const r of RHYTHMS) {
      const acc = ACCOMPANIMENT[r.id];
      expect(acc?.length).toBeGreaterThan(0);
      for (const e of acc ?? []) {
        expect(e.at).toBeGreaterThanOrEqual(0);
        expect(e.at).toBeLessThan(r.quarters);
      }
    }
  });

  it('was recorded at about 101 BPM', () => {
    for (const r of RHYTHMS) expect(Math.abs(r.bpm - 101.4)).toBeLessThan(0.5);
  });

  it('slices cover the whole loop without gaps', () => {
    for (const r of RHYTHMS) {
      const slices = loopEvents(r, SR, false);
      expect(slices[0]?.at).toBe(0);
      let end = 0;
      for (const s of slices) {
        expect(s.at).toBeCloseTo(end, 9);
        end = s.at + s.length;
      }
      expect(end).toBeCloseTo(r.quarters, 9);
    }
  });

  it('plays slices whole at the recorded tempo and cuts them when faster', () => {
    const rock = RHYTHMS[0];
    if (!rock) throw new Error('missing rock');
    const slice = loopEvents(rock, SR, false)[1];
    if (slice?.kind !== 'slice') throw new Error('expected a slice');
    const bpm = recordedBpm(rock, SR);
    expect(bpm).toBeCloseTo(rock.bpm, 2);
    expect(slicePlayTime(slice, bpm)).toBeCloseTo(slice.duration, 9);
    expect(slicePlayTime(slice, bpm * 2)).toBeCloseTo(slice.duration / 2, 9);
    expect(slicePlayTime(slice, bpm / 2)).toBeCloseTo(slice.duration, 9);
  });

  it('merges accompaniment events in time order', () => {
    const rock = RHYTHMS[0];
    if (!rock) throw new Error('missing rock');
    const events = loopEvents(rock, SR, true);
    expect(events.filter((e) => e.kind === 'bass')).toHaveLength(2);
    events.slice(1).forEach((e, i) => {
      expect(e.at).toBeGreaterThanOrEqual(events[i]?.at ?? 0);
    });
  });
});

describe('bassNote', () => {
  it('keeps root and fifth in the bass register', () => {
    expect(bassNote(0, 'root')).toBe(36); // C2
    expect(bassNote(0, 'fifth')).toBe(43); // G2
    expect(bassNote(9, 'root')).toBe(33); // A1
    expect(bassNote(9, 'fifth')).toBe(40); // E2
    for (let pc = 0; pc < 12; pc++) {
      for (const d of ['root', 'fifth'] as const) {
        expect(bassNote(pc, d)).toBeGreaterThanOrEqual(32);
        expect(bassNote(pc, d)).toBeLessThanOrEqual(43);
      }
    }
  });
});
