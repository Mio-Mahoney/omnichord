// Lookahead scheduler for the rhythm section. A timer calls `tick()` often; each tick schedules
// every event that falls within the next `lookahead` seconds at its exact audio-clock time, so timing
// does not depend on when the timer happens to fire. Tempo and pattern changes take effect after
// the already-scheduled window, keeping the beat continuous.

import type { LoopEvent } from './rhythm';

export interface Pattern {
  readonly events: readonly LoopEvent[];
  /** Loop length in quarter notes. */
  readonly quarters: number;
}

export interface SchedulerOptions {
  /** Current audio clock time in seconds. */
  readonly now: () => number;
  readonly pattern: (index: number) => Pattern;
  readonly play: (event: LoopEvent, when: number, bpm: number, patternIndex: number) => void;
}

/** Events older than this when their turn comes (e.g. after a throttled background tab) are skipped. */
const STALE_SECONDS = 0.05;
const START_DELAY_SECONDS = 0.03;

export class RhythmScheduler {
  lookahead = 0.08;
  private readonly opts: SchedulerOptions;
  private playing = false;
  private bpm = 100;
  private anchorTime = 0;
  private anchorQuarter = 0;
  private patternIndex = 0;
  private pattern: Pattern = { events: [], quarters: 4 };
  private patternStart = 0;
  private loop = 0;
  private cursor = 0;
  private horizonQuarter = 0;
  private pending: { index: number; at: number } | null = null;

  constructor(opts: SchedulerOptions) {
    this.opts = opts;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  start(patternIndex: number, bpm: number): void {
    this.playing = true;
    this.bpm = bpm;
    this.anchorTime = this.opts.now() + START_DELAY_SECONDS;
    this.anchorQuarter = 0;
    this.horizonQuarter = 0;
    this.pending = null;
    this.usePattern(patternIndex, 0);
    this.tick();
  }

  stop(): void {
    this.playing = false;
    this.pending = null;
  }

  setTempo(bpm: number): void {
    if (bpm === this.bpm) return;
    if (this.playing) {
      // Re-anchor where scheduling has reached, so already-scheduled events stay in order.
      this.anchorTime = this.timeAt(this.horizonQuarter);
      this.anchorQuarter = this.horizonQuarter;
    }
    this.bpm = bpm;
  }

  setPattern(index: number): void {
    if (!this.playing) {
      this.patternIndex = index;
      return;
    }
    if (index === this.patternIndex && !this.pending) return;
    // Switch on the first quarter-note boundary after what is already scheduled.
    this.pending = { index, at: Math.ceil(this.horizonQuarter - 1e-9) };
  }

  /** Called by a timer, typically every 20 ms. */
  tick(): void {
    if (!this.playing) return;
    const now = this.opts.now();
    const horizon = now + this.lookahead;
    // Bounded so a pattern without events can never spin.
    for (let guard = 0; guard < 10_000; guard++) {
      const event = this.pattern.events[this.cursor];
      if (!event) break;
      const quarter = this.patternStart + this.loop * this.pattern.quarters + event.at;
      if (this.pending && quarter >= this.pending.at - 1e-9) {
        this.usePattern(this.pending.index, this.pending.at);
        this.pending = null;
        continue;
      }
      const when = this.timeAt(quarter);
      if (when >= horizon) break;
      if (when >= now - STALE_SECONDS)
        this.opts.play(event, Math.max(when, now), this.bpm, this.patternIndex);
      this.cursor++;
      if (this.cursor >= this.pattern.events.length) {
        this.cursor = 0;
        this.loop++;
      }
    }
    this.horizonQuarter = Math.max(this.horizonQuarter, this.quarterAt(horizon));
  }

  private usePattern(index: number, startQuarter: number): void {
    this.patternIndex = index;
    this.pattern = this.opts.pattern(index);
    this.patternStart = startQuarter;
    this.loop = 0;
    this.cursor = 0;
  }

  private timeAt(quarter: number): number {
    return this.anchorTime + ((quarter - this.anchorQuarter) * 60) / this.bpm;
  }

  private quarterAt(time: number): number {
    return this.anchorQuarter + ((time - this.anchorTime) * this.bpm) / 60;
  }
}
