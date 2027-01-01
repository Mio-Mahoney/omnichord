// The musical clock shared by the rhythm section and the looper.
//
// Positions are in quarter notes. The transport maps them to audio-clock seconds at the current
// tempo and runs a lookahead scheduler: a timer calls `tick()` often, and each tick asks every
// track for its events in the next `lookahead` seconds and dispatches them in time order at their
// exact audio-clock time. Timing therefore does not depend on when the timer fires, and tracks
// stay in step with each other because they share one clock. A tempo change takes effect after the
// already-scheduled window, keeping the beat continuous.

/** One event a track wants played. */
export interface TrackEvent {
  /** Position in quarter notes. */
  readonly at: number;
  /**
   * Order among events at the same position: lower first. Chord changes use 0 so that
   * accompaniment at the same position (2) already plays the new chord.
   */
  readonly order: number;
  /**
   * A change that holds until the next one (a chord), unlike a sound that is over. When its turn comes
   * too late, it still has to take effect. Only one track may send these.
   */
  readonly holds?: boolean;
  readonly play: (when: number, bpm: number) => void;
}

/** A bar grid: bar lines at `origin + k * bar` quarter notes. */
export interface Grid {
  readonly origin: number;
  readonly bar: number;
}

export interface Track {
  /** Appends the events with `from <= at < to`. */
  collect(from: number, to: number, out: TrackEvent[]): void;
  /** The bar grid this track keeps, if any. The grid with the lowest `gridPriority` wins. */
  grid?(): Grid | null;
  readonly gridPriority?: number;
}

export interface Interval {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

export interface TransportOptions {
  /** Current audio clock time in seconds. */
  readonly now: () => number;
  /** Drives `tick()` while the transport runs. Without one, call `tick()` yourself (tests). */
  readonly interval?: Interval;
}

/**
 * Events this late when their turn comes (e.g. after a throttled background tab) are skipped, except
 * that the last change that `holds` is applied at once.
 */
const STALE_SECONDS = 0.05;
/** A starting transport places quarter 0 this far ahead, so the first events are not late. */
export const START_DELAY_SECONDS = 0.03;
const TICK_MS = 20;
const EPSILON = 1e-9;

export class Transport {
  lookahead = 0.08;
  private readonly opts: TransportOptions;
  private readonly tracks = new Set<Track>();
  private running = false;
  private tempo = 100;
  private anchorTime = 0;
  private anchorQuarter = 0;
  private horizonQuarter = 0;
  private timer: unknown = null;

  constructor(opts: TransportOptions) {
    this.opts = opts;
  }

  get isRunning(): boolean {
    return this.running;
  }

  get bpm(): number {
    return this.tempo;
  }

  /** Quarter-note position up to which events have been dispatched. */
  get horizon(): number {
    return this.horizonQuarter;
  }

  now(): number {
    return this.opts.now();
  }

  /** Position in quarter notes at an audio-clock time (now by default). */
  position(time: number = this.opts.now()): number {
    return this.anchorQuarter + ((time - this.anchorTime) * this.tempo) / 60;
  }

  /** Audio-clock time of a position. */
  timeAt(quarter: number): number {
    return this.anchorTime + ((quarter - this.anchorQuarter) * 60) / this.tempo;
  }

  setTempo(bpm: number): void {
    if (bpm === this.tempo) return;
    if (this.running) {
      // Re-anchor where scheduling has reached, so already-scheduled events stay in order.
      this.anchorTime = this.timeAt(this.horizonQuarter);
      this.anchorQuarter = this.horizonQuarter;
    }
    this.tempo = bpm;
  }

  /** Starts the clock if it is stopped: quarter 0 falls just ahead of now. */
  ensureRunning(): void {
    if (this.running) return;
    this.running = true;
    this.anchorTime = this.opts.now() + START_DELAY_SECONDS;
    this.anchorQuarter = 0;
    this.horizonQuarter = this.position();
    if (this.opts.interval && this.timer === null) {
      this.timer = this.opts.interval.set(() => {
        this.tick();
      }, TICK_MS);
    }
  }

  /** The earliest position a newly started part can begin at without its first events being late. */
  earliestStart(): number {
    return this.position(this.opts.now() + START_DELAY_SECONDS);
  }

  /**
   * Where a part starting now begins: the next bar line of the grid in use (so it joins a playing
   * rhythm or loop in time), or just ahead of now when there is none.
   */
  startPosition(): number {
    this.ensureRunning();
    return this.grid() ? this.nextBarLine(this.position()) : this.earliestStart();
  }

  /** The bar grid of the track with the highest priority, if any track keeps one. */
  grid(): Grid | null {
    let best: { grid: Grid; priority: number } | null = null;
    for (const track of this.tracks) {
      const grid = track.grid?.() ?? null;
      const priority = track.gridPriority ?? 0;
      if (grid && (!best || priority < best.priority)) best = { grid, priority };
    }
    return best?.grid ?? null;
  }

  /** The first bar line at or after `quarter`, or `quarter` itself when there is no grid. */
  nextBarLine(quarter: number): number {
    const grid = this.grid();
    if (!grid) return quarter;
    return grid.origin + Math.ceil((quarter - grid.origin) / grid.bar - EPSILON) * grid.bar;
  }

  /**
   * Adds a track (starting the clock if needed). Its events up to the lookahead are dispatched at
   * once, so a part starting right away is not delayed by a timer tick.
   */
  add(track: Track): void {
    this.ensureRunning();
    this.tracks.add(track);
    this.prime(track);
    this.tick();
  }

  /** Re-dispatches a track's events from now to the horizon, after its content changed. */
  prime(track: Track): void {
    if (!this.running || !this.tracks.has(track)) return;
    const from = this.position();
    if (from < this.horizonQuarter) this.dispatch([track], from, this.horizonQuarter);
  }

  /** Removes a track; the clock stops when no track is left. */
  remove(track: Track): void {
    this.tracks.delete(track);
    if (this.tracks.size === 0) this.stop();
  }

  has(track: Track): boolean {
    return this.tracks.has(track);
  }

  /** Called by the timer, typically every 20 ms. */
  tick(): void {
    if (!this.running) return;
    const to = this.position(this.opts.now() + this.lookahead);
    if (to <= this.horizonQuarter) return;
    const from = this.horizonQuarter;
    // The horizon moves first, so a track that changes tempo or content while an event is played
    // re-anchors after this window.
    this.horizonQuarter = to;
    this.dispatch(this.tracks, from, to);
  }

  private dispatch(tracks: Iterable<Track>, from: number, to: number): void {
    const events: TrackEvent[] = [];
    for (const track of tracks) track.collect(from, to, events);
    events.sort((a, b) => a.at - b.at || a.order - b.order);
    const now = this.opts.now();
    const bpm = this.tempo;
    let missed: TrackEvent | null = null;
    for (const event of events) {
      const when = this.timeAt(event.at);
      if (when >= now - STALE_SECONDS) {
        // First, so what follows is played with the change in effect.
        missed?.play(now, bpm);
        missed = null;
        event.play(Math.max(when, now), bpm);
      } else if (event.holds) {
        missed = event;
      }
    }
    missed?.play(now, bpm);
  }

  private stop(): void {
    this.running = false;
    if (this.timer !== null) this.opts.interval?.clear(this.timer);
    this.timer = null;
  }
}
