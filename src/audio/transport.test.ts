import { describe, expect, it } from 'vitest';
import type { LoopEvent } from './rhythm';
import { RhythmTrack, type Pattern } from './rhythmTrack';
import { START_DELAY_SECONDS, Transport, type Track, type TrackEvent } from './transport';

const beat = (at: number): LoopEvent => ({ kind: 'chord', at, length: 0.5 });
const PATTERNS: Pattern[] = [
  { quarters: 4, bar: 4, events: [beat(0), beat(1), beat(2), beat(3)] },
  { quarters: 3, bar: 3, events: [beat(0), beat(1.5)] },
  // Two bars of 4/4, one event per beat.
  { quarters: 8, bar: 4, events: [0, 1, 2, 3, 4, 5, 6, 7].map(beat) },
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
  /** Time passes without a tick, as when the page freezes. */
  const stall = (seconds: number) => {
    now += seconds;
    transport.tick();
  };
  return {
    transport,
    rhythm,
    played,
    run,
    stall,
    startRhythm,
    time: () => now,
    setPatterns: (p: Pattern[]) => {
      patterns = p;
    },
  };
}

/** A track with fixed events, for testing the transport itself. */
function fixedTrack(
  events: { at: number; order: number; log: string; holds?: boolean }[],
  log: string[],
): Track {
  return {
    collect(from, to, out: TrackEvent[]) {
      for (const e of events)
        if (e.at >= from && e.at < to)
          out.push({
            at: e.at,
            order: e.order,
            holds: e.holds ?? false,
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

  it('switches to a pattern with another bar length on the next bar line', () => {
    const { transport, rhythm, played, run, startRhythm } = setup();
    startRhythm(0, 60);
    const start = played[0]?.when ?? 0;
    run(1.5);
    const at = rhythm.change(1, transport.horizon);
    expect(at).toBe(4);
    run(6);
    const switchIndex = played.findIndex((p) => p.pattern === 1);
    const before = played[switchIndex - 1];
    const after = played[switchIndex];
    expect(before?.at).toBe(3); // the 4/4 bar plays to its end
    expect(after?.at).toBe(0);
    expect((after?.when ?? 0) - start).toBeCloseTo(4, 9);
    expect(rhythm.grid()).toEqual({ origin: 4, bar: 3 });
  });

  it('switches to a pattern with the same bar length on the next quarter note, at the same beat', () => {
    const { transport, rhythm, played, run, startRhythm } = setup();
    startRhythm(0, 60);
    const start = played[0]?.when ?? 0;
    run(5.5); // into the second bar
    const at = rhythm.change(2, transport.horizon);
    run(4);
    const after = played.find((p) => p.pattern === 2);
    expect(after).toBeDefined();
    const position = (after?.when ?? 0) - start; // 1 s per quarter note
    expect(position).toBeCloseTo(at, 9);
    // The new pattern joins on the same beat of the bar: the downbeat does not move.
    expect(after?.at).toBeCloseTo(position % 4, 9);
    expect(rhythm.grid()).toEqual({ origin: 4, bar: 4 });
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

  it('keeps the pattern going from the same point when its events change mid-bar', () => {
    const { transport, rhythm, played, run, startRhythm, setPatterns } = setup();
    startRhythm(0, 60);
    const start = played[0]?.when ?? 0;
    run(1.5);
    // The same pattern with an extra off-beat (as when the accompaniment is turned on).
    setPatterns([{ quarters: 4, bar: 4, events: [0, 1, 2, 2.5, 3].map(beat) }]);
    rhythm.change(0, transport.horizon);
    run(4);
    for (const p of played) expect(((p.when - start) % 4) - p.at).toBeCloseTo(0, 9);
    expect(played.some((p) => p.at === 2.5)).toBe(true);
    expect(rhythm.grid()).toEqual({ origin: 0, bar: 4 });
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

  it('skips late sounds but applies the last late change that holds, before what follows', () => {
    const { transport, run, stall } = setup();
    const log: string[] = [];
    transport.setTempo(60);
    transport.add(
      fixedTrack(
        [
          { at: 1, order: 0, log: 'chord 1', holds: true },
          { at: 1, order: 1, log: 'note' },
          { at: 1.5, order: 0, log: 'chord 2', holds: true },
          { at: 2, order: 1, log: 'next note' },
        ],
        log,
      ),
    );
    run(0.5);
    stall(1.5);
    expect(log).toEqual(['chord 2', 'next note']);
  });

  it('applies a late change that holds even when nothing follows it', () => {
    const { transport, run, stall } = setup();
    const log: string[] = [];
    transport.setTempo(60);
    transport.add(fixedTrack([{ at: 1, order: 0, log: 'chord', holds: true }], log));
    run(0.5);
    stall(1.5);
    expect(log).toEqual(['chord']);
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
