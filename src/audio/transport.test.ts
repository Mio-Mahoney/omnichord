import { describe, expect, it } from 'vitest';
import type { LoopEvent } from './rhythm';
import { RhythmTrack, type Pattern } from './rhythmTrack';
import { START_DELAY_SECONDS, Transport, type Track, type TrackEvent } from './transport';

const beat = (at: number): LoopEvent => ({ kind: 'chord', at, length: 0.5 });
const PATTERNS: Pattern[] = [
  { quarters: 4, bar: 4, events: [beat(0), beat(1), beat(2), beat(3)] },
  { quarters: 3, bar: 3, events: [beat(0), beat(1.5)] },
];

function setup() {
  let now = 10;
  const transport = new Transport({ now: () => now });
  const played: { when: number; at: number; pattern: number }[] = [];
  let patterns = PATTERNS;
  const rhythm = new RhythmTrack({
    pattern: (i) => patterns[i] ?? { quarters: 4, bar: 4, events: [] },
    play: (event, when, _bpm, pattern) => played.push({ when, at: event.at, pattern }),
  });
  const run = (seconds: number) => {
    const end = now + seconds;
    while (now < end - 1e-12) {
      now = Math.min(end, now + 0.02);
      transport.tick();
    }
  };
  const startRhythm = (index: number, bpm: number) => {
    transport.setTempo(bpm);
    transport.ensureRunning();
    rhythm.start(index, transport.nextBarLine(transport.earliestStart()));
    transport.add(rhythm);
  };
  return {
    transport,
    rhythm,
    played,
    run,
    startRhythm,
    time: () => now,
    setPatterns: (p: Pattern[]) => {
      patterns = p;
    },
  };
}

/** A track with fixed events, for testing the transport itself. */
function fixedTrack(events: { at: number; order: number; log: string }[], log: string[]): Track {
  return {
    collect(from, to, out: TrackEvent[]) {
      for (const e of events)
        if (e.at >= from && e.at < to)
          out.push({
            at: e.at,
            order: e.order,
            play: () => {
              log.push(e.log);
            },
          });
    },
  };
}

describe('Transport and RhythmTrack', () => {
  it('schedules quarter notes at exact times at 120 BPM', () => {
    const { played, run, startRhythm } = setup();
    startRhythm(0, 120);
    run(2.1);
    const times = played.map((p) => p.when - (played[0]?.when ?? 0));
    expect(times.slice(0, 5)).toEqual([0, 0.5, 1, 1.5, 2].map((t) => expect.closeTo(t, 9) as number));
  });

  it('starts just ahead of now, so the first beat is not late', () => {
    const { played, startRhythm, time } = setup();
    startRhythm(0, 120);
    expect(played[0]?.when).toBeCloseTo(time() + START_DELAY_SECONDS, 9);
  });

  it('schedules ahead, never behind, and never twice', () => {
    const { transport, played, run, time, startRhythm } = setup();
    startRhythm(0, 120);
    run(5);
    const whens = played.map((p) => p.when);
    expect(new Set(whens).size).toBe(whens.length);
    whens.slice(1).forEach((w, i) => {
      expect(w).toBeGreaterThan(whens[i] ?? 0);
    });
    expect(whens.at(-1) ?? 0).toBeLessThan(time() + transport.lookahead + 1e-9);
  });

  it('keeps the beat continuous across a tempo change', () => {
    const { transport, played, run, startRhythm } = setup();
    startRhythm(0, 60);
    run(2.2);
    transport.setTempo(120);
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
    const { transport, rhythm, played, run, startRhythm } = setup();
    startRhythm(0, 60);
    run(1.5);
    rhythm.change(1, transport.horizon);
    run(4);
    const switchIndex = played.findIndex((p) => p.pattern === 1);
    const before = played[switchIndex - 1];
    const after = played[switchIndex];
    expect(after?.at).toBe(0);
    expect((after?.when ?? 0) - (before?.when ?? 0)).toBeCloseTo(1, 9);
  });

  it("re-reads the current pattern's events from the next quarter note", () => {
    const { transport, rhythm, played, run, startRhythm, setPatterns } = setup();
    startRhythm(0, 60);
    run(1.5);
    setPatterns([{ quarters: 4, bar: 4, events: [] }]);
    const at = rhythm.change(0, transport.horizon);
    const count = played.length;
    run(4);
    expect(played.length - count).toBeLessThanOrEqual(1); // at most the beat already due
    expect(at).toBe(Math.ceil(transport.position() - 4));
  });

  it('stops scheduling a removed track, and the clock with the last track', () => {
    const { transport, rhythm, played, run, startRhythm } = setup();
    startRhythm(0, 120);
    run(1);
    const count = played.length;
    rhythm.stop();
    transport.remove(rhythm);
    expect(transport.isRunning).toBe(false);
    run(2);
    expect(played.length).toBe(count);
  });

  it('plays events at the same position in order: chord changes before accompaniment', () => {
    const { transport, run } = setup();
    const log: string[] = [];
    transport.add(
      fixedTrack(
        [
          { at: 1, order: 2, log: 'stab' },
          { at: 1, order: 0, log: 'chord' },
          { at: 0.5, order: 2, log: 'early' },
        ],
        log,
      ),
    );
    run(1.5);
    expect(log).toEqual(['early', 'chord', 'stab']);
  });

  it('dispatches a track added mid-window right away, up to what is already scheduled', () => {
    const { transport, run } = setup();
    const log: string[] = [];
    transport.add(fixedTrack([], log));
    run(1);
    const at = transport.position() + 0.01; // inside the scheduled window
    transport.add(fixedTrack([{ at, order: 1, log: 'now' }], log));
    expect(log).toEqual(['now']);
    run(1);
    expect(log).toEqual(['now']);
  });

  it('starts a part on the next bar line of the grid in use', () => {
    const { transport, run, startRhythm } = setup();
    startRhythm(0, 120); // bar of 4 quarters from 0
    run(1.3); // past quarter 2
    expect(transport.nextBarLine(transport.earliestStart())).toBe(4);
    expect(transport.nextBarLine(4)).toBe(4);
    expect(transport.nextBarLine(4.0001)).toBe(8);
  });

  it('starts right away when no track keeps a bar grid', () => {
    const { transport } = setup();
    transport.add(fixedTrack([], []));
    const q = transport.earliestStart();
    expect(transport.nextBarLine(q)).toBe(q);
  });
});
