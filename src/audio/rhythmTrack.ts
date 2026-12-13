// The rhythm section as a transport track: the current pattern repeated from where it started.
// Changes take effect after what is already scheduled and keep the bar grid, so the beat never
// stumbles and the downbeat stays where it was:
// - a change to the current pattern's events (turning the accompaniment on or off) applies from the
//   next quarter note, and the pattern carries on from the same point;
// - a pattern with the same bar length takes over from the next quarter note, at the same beat of
//   the bar;
// - a pattern with another bar length (4/4 to 3/4) starts on the next bar line.

import { RHYTHMS, barQuarters, loopEvents, type LoopEvent } from './rhythm';
import manifest from './sampleManifest.json';
import type { Grid, Track, TrackEvent } from './transport';

export interface Pattern {
  readonly events: readonly LoopEvent[];
  /** Loop length in quarter notes. */
  readonly quarters: number;
  /** Bar length in quarter notes. */
  readonly bar: number;
}

export interface RhythmTrackOptions {
  readonly pattern: (index: number) => Pattern;
  readonly play: (event: LoopEvent, when: number, bpm: number, patternIndex: number) => void;
}

/** The pattern for a rhythm index, with or without accompaniment. */
export function rhythmPattern(index: number, accompaniment: boolean): Pattern {
  const rhythm = RHYTHMS[index];
  if (!rhythm) return { events: [], quarters: 4, bar: 4 };
  return {
    events: loopEvents(rhythm, manifest.sampleRate, accompaniment),
    quarters: rhythm.quarters,
    bar: barQuarters(rhythm),
  };
}

interface Segment {
  readonly index: number;
  readonly pattern: Pattern;
  /** Position where this pattern's first loop starts. */
  readonly start: number;
}

const EPSILON = 1e-9;

export class RhythmTrack implements Track {
  readonly gridPriority = 0;
  private readonly opts: RhythmTrackOptions;
  private segment: Segment | null = null;
  /** A change waiting for the scheduler to reach `at`; its pattern loops from `start`. */
  private pending: { index: number; pattern: Pattern; at: number; start: number } | null = null;

  constructor(opts: RhythmTrackOptions) {
    this.opts = opts;
  }

  /** Plays `index` from `start` (a position on the transport). */
  start(index: number, start: number): void {
    this.segment = { index, pattern: this.opts.pattern(index), start };
    this.pending = null;
  }

  stop(): void {
    this.segment = null;
    this.pending = null;
  }

  /**
   * Switches to `index` (or re-reads the current pattern's events) after `horizon`, the position
   * the transport has scheduled up to, keeping the bar grid (see the top of the file). Returns the
   * position the change takes effect at.
   */
  change(index: number, horizon: number): number {
    const segment = this.segment;
    if (!segment) return horizon;
    const pattern = this.opts.pattern(index);
    const quarter = Math.max(segment.start, Math.ceil(horizon - EPSILON));
    if (quarter <= segment.start + EPSILON) {
      // Nothing of the current pattern has been scheduled yet: replace it outright.
      this.segment = { index, pattern, start: segment.start };
      this.pending = null;
      return segment.start;
    }
    const bar = segment.pattern.bar;
    const barsIn = (quarter - segment.start) / bar;
    let at: number;
    let start: number;
    if (index === segment.index) {
      at = quarter;
      start = segment.start;
    } else if (Math.abs(pattern.bar - bar) < EPSILON) {
      at = quarter;
      start = segment.start + Math.floor(barsIn + EPSILON) * bar;
    } else {
      at = segment.start + Math.ceil(barsIn - EPSILON) * bar;
      start = at;
    }
    this.pending = { index, pattern, at, start };
    return at;
  }

  grid(): Grid | null {
    const s = this.segment;
    return s ? { origin: s.start, bar: s.pattern.bar } : null;
  }

  collect(from: number, to: number, out: TrackEvent[]): void {
    let segment = this.segment;
    if (!segment) return;
    const pending = this.pending;
    if (pending && pending.at < to) {
      if (pending.at > from) this.collectSegment(segment, from, pending.at, out);
      segment = { index: pending.index, pattern: pending.pattern, start: pending.start };
      this.segment = segment;
      this.pending = null;
      from = Math.max(from, pending.at);
    }
    this.collectSegment(segment, from, to, out);
  }

  private collectSegment(segment: Segment, from: number, to: number, out: TrackEvent[]): void {
    const { pattern, start, index } = segment;
    const length = pattern.quarters;
    if (pattern.events.length === 0 || length <= 0) return;
    from = Math.max(from, start);
    if (from >= to) return;
    const firstLoop = Math.floor((from - start) / length);
    for (let loop = firstLoop; start + loop * length < to; loop++) {
      const base = start + loop * length;
      for (const event of pattern.events) {
        const at = base + event.at;
        if (at < from || at >= to) continue;
        out.push({
          at,
          order: 2,
          play: (when, bpm) => {
            this.opts.play(event, when, bpm, index);
          },
        });
      }
    }
  }
}
