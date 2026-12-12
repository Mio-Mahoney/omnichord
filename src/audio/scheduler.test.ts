import { describe, expect, it } from 'vitest';
import type { LoopEvent } from './rhythm';
import { RhythmScheduler, type Pattern } from './scheduler';

const beat = (at: number): LoopEvent => ({ kind: 'chord', at, length: 0.5 });
const PATTERNS: Pattern[] = [
  { quarters: 4, events: [beat(0), beat(1), beat(2), beat(3)] },
  { quarters: 3, events: [beat(0), beat(1.5)] },
];

function setup() {
  let now = 10;
  const played: { when: number; at: number; pattern: number }[] = [];
  const scheduler = new RhythmScheduler({
    now: () => now,
    pattern: (i) => PATTERNS[i] ?? { quarters: 4, events: [] },
    play: (event, when, _bpm, pattern) => played.push({ when, at: event.at, pattern }),
  });
  const run = (seconds: number) => {
    const end = now + seconds;
    while (now < end) {
      now = Math.min(end, now + 0.02);
      scheduler.tick();
    }
  };
  return { scheduler, played, run, time: () => now };
}

describe('RhythmScheduler', () => {
  it('schedules quarter notes at exact times at 120 BPM', () => {
    const { scheduler, played, run } = setup();
    scheduler.start(0, 120);
    run(2.1);
    const times = played.map((p) => p.when - (played[0]?.when ?? 0));
    expect(times.slice(0, 5)).toEqual([0, 0.5, 1, 1.5, 2].map((t) => expect.closeTo(t, 9) as number));
  });

  it('schedules ahead, never behind, and never twice', () => {
    const { scheduler, played, run, time } = setup();
    scheduler.start(0, 120);
    run(5);
    const whens = played.map((p) => p.when);
    expect(new Set(whens).size).toBe(whens.length);
    whens.slice(1).forEach((w, i) => {
      expect(w).toBeGreaterThan(whens[i] ?? 0);
    });
    expect(whens.at(-1) ?? 0).toBeLessThan(time() + scheduler.lookahead + 1e-9);
  });

  it('keeps the beat continuous across a tempo change', () => {
    const { scheduler, played, run } = setup();
    scheduler.start(0, 60);
    run(2.2);
    scheduler.setTempo(120);
    run(3);
    const gaps = played.slice(1).map((p, i) => p.when - (played[i]?.when ?? 0));
    // Gaps are 1 s before the change and 0.5 s after; the beat that spans the change is partly
    // at each tempo. Gaps never grow, so nothing overlaps or jumps back.
    gaps.forEach((g, i) => {
      expect(g).toBeGreaterThan(0.5 - 1e-9);
      expect(g).toBeLessThan(1 + 1e-9);
      if (i > 0) expect(g).toBeLessThanOrEqual((gaps[i - 1] ?? 0) + 1e-9);
    });
    expect(gaps[0]).toBeCloseTo(1, 9);
    expect(gaps.at(-1)).toBeCloseTo(0.5, 9);
  });

  it('switches pattern on a quarter-note boundary', () => {
    const { scheduler, played, run } = setup();
    scheduler.start(0, 60);
    run(1.5);
    scheduler.setPattern(1);
    run(4);
    const switchIndex = played.findIndex((p) => p.pattern === 1);
    const before = played[switchIndex - 1];
    const after = played[switchIndex];
    expect(after?.at).toBe(0);
    expect((after?.when ?? 0) - (before?.when ?? 0)).toBeCloseTo(1, 9);
  });

  it('stops scheduling when stopped', () => {
    const { scheduler, played, run } = setup();
    scheduler.start(0, 120);
    run(1);
    const count = played.length;
    scheduler.stop();
    run(2);
    expect(played.length).toBe(count);
  });
});
