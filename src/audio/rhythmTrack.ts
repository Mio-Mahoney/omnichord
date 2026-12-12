// The rhythm section as a transport track: the current pattern repeated from where it started.
// Pattern changes (and changes to a pattern's events, such as turning the accompaniment on or off)
// take effect on the first quarter-note boundary after what is already scheduled, so the beat never
// stumbles.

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
  private pending: { index: number; at: number } | null = null;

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
   * Switches to `index` (or re-reads the current pattern's events) at the first quarter-note
   * boundary at or after `horizon`, the position the transport has scheduled up to. Returns that
   * position.
   */
  change(index: number, horizon: number): number {
    const segment = this.segment;
    if (!segment) return horizon;
    const at = Math.max(segment.start, Math.ceil(horizon - EPSILON));
    if (at <= segment.start + EPSILON) {
      // Nothing of the current pattern has been scheduled yet: replace it outright.
      this.segment = { index, pattern: this.opts.pattern(index), start: segment.start };
      this.pending = null;
      return segment.start;
    }
    this.pending = { index, at };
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
      segment = { index: pending.index, pattern: this.opts.pattern(pending.index), start: pending.at };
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
