// The looper: records what is played into a take, plays it back on the shared transport, and
// adds overdub layers on top, like a loop pedal.
//
// - Rec arms recording. With the rhythm running, recording starts on the next bar line and the
//   loop closes on the nearest bar line; without it, recording starts with the first note or chord
//   (or with the rhythm, if that is started first) and the loop closes exactly where Rec is pressed.
// - The first pass records chord changes and strumplate notes. While the take plays, its chords
//   drive the pad, the accompaniment and the strumplate, and the chord buttons are locked. Every
//   overdub adds a layer of strumplate notes.
// - Undo removes the overdub in progress or the last layer; Clear removes the take.
//
// It knows nothing about Web Audio: it schedules through `LoopEngine` and talks to the instrument
// through `LoopHost`, so it is unit tested with fakes and a real transport on a fake clock.

import type { Chord } from '../music/theory';
import type { Grid, Track, TrackEvent, Transport } from '../audio/transport';
import { chordEquals } from '../music/theory';
import {
  MIN_FREE_LOOP_SECONDS,
  chordAt,
  closePass,
  insertNote,
  loopLength,
  visitTakeEvents,
  type ChordEvent,
  type NoteEvent,
  type RhythmSettings,
  type Take,
} from './take';

export interface LoopEngine {
  readonly transport: Transport;
  scheduleHarpNote(midi: number, when: number): void;
  scheduleChord(chord: Chord | null, when: number): void;
  /** Cancels strumplate notes scheduled after `when`. */
  cancelHarpAfter(when: number): void;
  /** Calls back when the rhythm starts, with its first position and bar length. */
  onRhythmStart(listener: (start: number, bar: number) => void): () => void;
}

export interface LoopHost {
  /** The loop's chord, applied to what the instrument shows and strums, at the time it sounds. */
  followLoopChord(chord: Chord | null): void;
  /** While on, the chord buttons do not change the chord: the loop does. */
  setChordsFollowLoop(on: boolean): void;
  isRhythmPlaying(): boolean;
  setRhythmPlaying(on: boolean): void;
  rhythmSettings(): RhythmSettings;
  applyRhythmSettings(settings: RhythmSettings): void;
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export type LoopPhase = 'empty' | 'armed' | 'recording' | 'stopped' | 'playing' | 'overdubbing';

export interface LooperState {
  readonly phase: LoopPhase;
  /** The take, once the first pass has closed. */
  readonly take: Take | null;
  /** Number of note layers (the first pass and every overdub). */
  readonly layers: number;
  readonly canUndo: boolean;
  /** Recording is waiting for a bar line (with the rhythm) or for the first note (without). */
  readonly waitingForBar: boolean;
}

/** Live position for a progress display, computed on demand. */
export interface LoopProgress {
  readonly phase: LoopPhase;
  /** 0..1 through the loop while it plays. */
  readonly fraction: number;
  /** Bar (1-based) and number of bars, for takes with bars. */
  readonly bar: number | null;
  readonly bars: number | null;
  /** Quarter notes recorded so far in the first pass. */
  readonly recorded: number;
  /** While armed: recording starts on a bar line, or with the first note or chord. */
  readonly waitingFor: 'bar' | 'input' | null;
}

interface Pass {
  /** Transport position where recording starts; null while waiting for the first input. */
  start: number | null;
  readonly bar: number | null;
  readonly notes: NoteEvent[];
  readonly chordChanges: ChordEvent[];
  initialChord: Chord | null;
}

const browserTimers: Timers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (handle) => {
    globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

const EPSILON = 1e-9;

export class Looper {
  private readonly engine: LoopEngine;
  private readonly transport: Transport;
  private readonly timers: Timers;
  private readonly onTakeChange: (take: Take | null) => void;
  private readonly listeners = new Set<() => void>();
  private host: LoopHost | null = null;

  private phase: LoopPhase = 'empty';
  private take: Take | null = null;
  /** Mutable copies of the take's layers (the take object is replaced when they change). */
  private layers: NoteEvent[][] = [];
  private pass: Pass | null = null;
  /** Transport position of the loop's first time round. */
  private loopStart = 0;
  /** Playback plays events from here on (the loop may start or resume in the future). */
  private activeFrom = Infinity;
  private dub: { notes: NoteEvent[]; from: number } | null = null;
  /** Notes of the pass already in the take when Rec closed it (the rest come until the bar line). */
  private closedNotes = 0;
  private startedRhythm = false;
  private lastLiveChord: Chord | null = null;
  private readonly pendingTimers = new Set<unknown>();
  private snapshot: LooperState;

  private readonly track: Track & { gridPriority: number };

  constructor(
    engine: LoopEngine,
    options: { timers?: Timers; onTakeChange?: (take: Take | null) => void } = {},
  ) {
    this.engine = engine;
    this.transport = engine.transport;
    this.timers = options.timers ?? browserTimers;
    this.onTakeChange = options.onTakeChange ?? (() => undefined);
    this.track = {
      gridPriority: 1,
      collect: (from, to, out) => {
        this.collect(from, to, out);
      },
      grid: () => this.grid(),
    };
    engine.onRhythmStart((start, bar) => {
      this.rhythmStarted(start, bar);
    });
    this.snapshot = this.buildSnapshot();
  }

  /** Connects the instrument (it is created after the looper, which it records). */
  connect(host: LoopHost): void {
    this.host = host;
  }

  // ---- Store interface ----------------------------------------------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): LooperState => this.snapshot;

  progress(): LoopProgress {
    const position = this.transport.isRunning ? this.transport.position() : 0;
    const take = this.take;
    if (this.phase === 'armed' || this.phase === 'recording') {
      const pass = this.pass;
      const start = pass?.start ?? null;
      const recorded = start === null ? 0 : Math.max(0, position - start);
      const recording = this.phase === 'recording';
      return {
        phase: this.phase,
        fraction: 0,
        bar: recording && pass?.bar ? Math.floor(recorded / pass.bar + EPSILON) + 1 : null,
        bars: null,
        recorded: recording ? recorded : 0,
        waitingFor: recording ? null : start === null ? 'input' : 'bar',
      };
    }
    const bars = take?.bar ? Math.round(take.length / take.bar) : null;
    if (!take || (this.phase !== 'playing' && this.phase !== 'overdubbing') || position < this.loopStart) {
      return {
        phase: this.phase,
        fraction: 0,
        bar: bars === null ? null : 1,
        bars,
        recorded: 0,
        waitingFor: null,
      };
    }
    const inLoop = (position - this.loopStart) % take.length;
    return {
      phase: this.phase,
      fraction: inLoop / take.length,
      bar: take.bar ? Math.floor(inLoop / take.bar + EPSILON) + 1 : null,
      bars,
      recorded: 0,
      waitingFor: null,
    };
  }

  // ---- Commands -----------------------------------------------------------------------------------

  /** The Rec button: arm, close the first pass, start or end an overdub. */
  rec(): void {
    switch (this.phase) {
      case 'empty':
        this.arm();
        break;
      case 'armed':
        this.cancelRecording();
        break;
      case 'recording':
        this.closeFirstPass(true);
        break;
      case 'playing':
        this.startDub();
        break;
      case 'overdubbing':
        this.commitDub();
        break;
      case 'stopped':
        this.play();
        this.startDub();
        break;
    }
    this.emit();
  }

  /** The Play/Stop button. */
  togglePlay(): void {
    if (this.phase === 'stopped') this.play();
    else this.stop();
    this.emit();
  }

  /** Stops playback and recording, keeping what was recorded. */
  stop(): void {
    switch (this.phase) {
      case 'armed':
        this.cancelRecording();
        break;
      case 'recording':
        this.closeFirstPass(false);
        break;
      case 'overdubbing':
        this.commitDub();
        this.stopPlayback();
        break;
      case 'playing':
        this.stopPlayback();
        break;
      default:
        break;
    }
    this.emit();
  }

  /** Removes the overdub in progress, or else the last overdub layer. */
  undo(): void {
    if (this.phase === 'overdubbing') {
      this.dub = null;
      this.phase = 'playing';
      this.rescheduleNotes();
    } else if (this.take && this.layers.length > 1) {
      this.layers.pop();
      this.setTake({ ...this.take, layers: this.layers.map((l) => [...l]) });
      if (this.phase === 'playing') this.rescheduleNotes();
    }
    this.emit();
  }

  /** Removes the take (or a recording in progress). */
  clear(): void {
    if (this.phase === 'armed' || this.phase === 'recording') {
      // Closing on a bar line ahead: the take's chords may be locked and scheduled already.
      if (this.activeFrom !== Infinity) this.stopPlayback();
      else this.cancelRecording();
    } else if (this.phase === 'playing' || this.phase === 'overdubbing') {
      this.dub = null;
      this.stopPlayback();
    }
    this.pass = null;
    this.phase = 'empty';
    this.layers = [];
    this.setTake(null);
    this.emit();
  }

  /** Replaces the take with a saved one (stopped), restoring the rhythm settings it was made with. */
  load(take: Take): void {
    this.clear();
    this.layers = take.layers.map((l) => [...l]);
    this.phase = 'stopped';
    this.setTake({ ...take, layers: this.layers.map((l) => [...l]) });
    if (take.rhythm) this.host?.applyRhythmSettings(take.rhythm);
    this.emit();
  }

  /** Restores a take without side effects (the working copy at startup). */
  restore(take: Take): void {
    this.layers = take.layers.map((l) => [...l]);
    this.take = { ...take, layers: this.layers.map((l) => [...l]) };
    this.phase = 'stopped';
    this.emit();
  }

  // ---- Recording live input (called by the instrument's engine wrapper) -----------------------------

  recordNote(midi: number, time: number): void {
    const q = this.transport.isRunning ? this.transport.position(time) : 0;
    if (this.phase === 'armed' && this.pass?.start === null) this.beginFree(q);
    if (this.phase === 'armed' || this.phase === 'recording') {
      const pass = this.pass;
      if (pass?.start != null && q >= pass.start - EPSILON && q < this.activeFrom)
        pass.notes.push({ at: Math.max(0, q - pass.start), midi });
      return;
    }
    if (this.phase === 'overdubbing' && this.dub && this.take && q >= this.dub.from) {
      const length = this.take.length;
      const at = (((q - this.loopStart) % length) + length) % length;
      insertNote(this.dub.notes, { at, midi });
    }
  }

  recordChord(chord: Chord | null, time: number): void {
    const before = this.lastLiveChord;
    this.lastLiveChord = chord;
    const q = this.transport.isRunning ? this.transport.position(time) : 0;
    const pass = this.pass;
    // A chord released (memory off) does not start a recording: it would open in silence.
    if (this.phase === 'armed' && pass?.start === null && chord !== null) {
      this.beginFree(q);
      pass.initialChord = before; // the chord before this change is the take's first chord
    }
    if (this.phase !== 'armed' && this.phase !== 'recording') return;
    // Chord changes count until Rec closes the loop (notes until its last bar line).
    if (!pass || pass.start === null || this.activeFrom !== Infinity) return;
    if (q < pass.start - EPSILON) {
      pass.initialChord = chord; // pressed just before the bar line: it starts the take
      return;
    }
    pass.chordChanges.push({ at: Math.max(0, q - pass.start), chord });
  }

  // ---- Internals: recording -------------------------------------------------------------------------

  private arm(): void {
    const grid = this.host?.isRhythmPlaying() ? this.transport.grid() : null;
    if (grid) {
      const start = this.transport.startPosition();
      this.transport.add(this.track);
      this.pass = this.newPass(start, grid.bar);
      this.at(start, () => {
        if (this.phase === 'armed') {
          this.phase = 'recording';
          this.emit();
        }
      });
    } else {
      this.transport.add(this.track);
      this.pass = this.newPass(null, null);
    }
    this.phase = 'armed';
  }

  private newPass(start: number | null, bar: number | null): Pass {
    return { start, bar, notes: [], chordChanges: [], initialChord: this.lastLiveChord };
  }

  private beginFree(q: number): void {
    if (!this.pass) return;
    this.pass.start = q;
    this.pass.initialChord = this.lastLiveChord;
    this.phase = 'recording';
    this.emit();
  }

  private rhythmStarted(start: number, bar: number): void {
    // Armed and still waiting for the first input: the rhythm starting first sets the bars.
    if (this.phase !== 'armed' || this.pass?.start !== null) return;
    this.pass = this.newPass(start, bar);
    this.at(start, () => {
      if (this.phase === 'armed') {
        this.phase = 'recording';
        this.emit();
      }
    });
    this.emit();
  }

  private cancelRecording(): void {
    this.pass = null;
    this.activeFrom = Infinity;
    this.clearTimers();
    this.transport.remove(this.track);
    this.phase = this.take ? 'stopped' : 'empty';
  }

  /**
   * Closes the first pass into a loop. With `play`, the loop plays on from its end (with bars, the
   * nearest bar line: if that is still ahead, notes are recorded until then). Without, it stops.
   */
  private closeFirstPass(play: boolean): void {
    const pass = this.pass;
    if (!pass || pass.start === null) {
      this.cancelRecording();
      return;
    }
    if (this.activeFrom !== Infinity) {
      // Already closing on a bar line ahead.
      if (!play) this.finishClosing(false);
      return;
    }
    const now = this.transport.position();
    const elapsed = now - pass.start;
    const minimum = (MIN_FREE_LOOP_SECONDS * this.transport.bpm) / 60;
    if (pass.bar === null && elapsed < minimum) {
      if (!play) this.cancelRecording();
      return; // a double press: keep recording
    }
    const length = loopLength(elapsed, pass.bar);
    const rhythm = pass.bar !== null && this.host ? this.host.rhythmSettings() : null;
    // Notes are read from the pass until the loop starts playing (see collect).
    this.loopStart = pass.start;
    const take = closePass(pass, length, pass.bar, rhythm);
    this.layers = take.layers.map((l) => [...l]);
    this.setTake(take);
    if (!play) {
      this.pass = null;
      this.transport.remove(this.track);
      this.phase = 'stopped';
      return;
    }
    const end = pass.start + length;
    this.closedNotes = pass.notes.length;
    // Free loops go round right where Rec was pressed. With bars, a bar line just passed has had
    // its notes played live (and wrapped to the start), so playback picks up from now.
    this.activeFrom = pass.bar === null ? end : Math.max(end, now);
    if (take.chords.length > 0) {
      this.lockChords();
      if (now > end + EPSILON) {
        // A late press: playback starts from now, past the loop's first chord, so the chord for
        // this point of the loop is set here (the player may have changed it after the bar line).
        const chord = chordAt(take, (now - this.loopStart) % length);
        if (!chordEquals(chord, this.lastLiveChord)) this.engine.scheduleChord(chord, this.transport.now());
        this.host?.followLoopChord(chord);
      }
    }
    if (end > now + EPSILON) {
      // Still recording notes until the bar line; then playing.
      this.at(end, () => {
        this.finishClosing(true);
      });
    } else {
      this.finishClosing(true);
    }
    this.transport.prime(this.track);
  }

  /** The pass's notes up to the loop start are in: switch to playing (or stopped). */
  private finishClosing(play: boolean): void {
    const pass = this.pass;
    const take = this.take;
    if (!pass || !take) return;
    // Notes recorded after Rec (until the bar line) go into the first layer.
    const first = this.layers[0] ?? [];
    for (const n of pass.notes.slice(this.closedNotes)) if (n.at < take.length) insertNote(first, n);
    this.layers[0] = first;
    this.setTake({ ...take, layers: this.layers.map((l) => [...l]) });
    this.pass = null;
    if (play) {
      this.phase = 'playing';
    } else {
      this.stopPlayback();
    }
    this.emit();
  }

  // ---- Internals: playback ------------------------------------------------------------------------

  private play(): void {
    const take = this.take;
    if (!take || !this.host) return;
    const rhythmRunning = this.host.isRhythmPlaying();
    // With the rhythm running, on its next bar line.
    this.loopStart = this.transport.startPosition();
    this.activeFrom = this.loopStart;
    if (take.chords.length > 0) this.lockChords();
    this.transport.add(this.track);
    if (take.bar !== null && !rhythmRunning) {
      // A take recorded with the rhythm plays with it, starting together on the loop's bar grid.
      this.startedRhythm = true;
      this.host.setRhythmPlaying(true);
    }
    this.phase = 'playing';
  }

  private stopPlayback(): void {
    const now = this.transport.now();
    this.clearTimers();
    this.transport.remove(this.track);
    this.engine.cancelHarpAfter(now);
    this.activeFrom = Infinity;
    if (this.take && this.take.chords.length > 0) {
      this.engine.scheduleChord(null, now);
      this.lastLiveChord = null;
      this.host?.followLoopChord(null);
      this.host?.setChordsFollowLoop(false);
    }
    if (this.startedRhythm) {
      this.startedRhythm = false;
      this.host?.setRhythmPlaying(false);
    }
    this.phase = this.take ? 'stopped' : 'empty';
  }

  private lockChords(): void {
    this.host?.setChordsFollowLoop(true);
  }

  private startDub(): void {
    if (!this.take) return;
    this.dub = { notes: [], from: Math.max(this.transport.position(), this.activeFrom) };
    this.phase = 'overdubbing';
  }

  private commitDub(): void {
    const dub = this.dub;
    this.dub = null;
    if (this.phase === 'overdubbing') this.phase = 'playing';
    if (!dub || dub.notes.length === 0 || !this.take) return;
    this.layers.push(dub.notes);
    this.setTake({ ...this.take, layers: this.layers.map((l) => [...l]) });
  }

  /** After notes were removed: drop what was scheduled ahead and schedule the rest again. */
  private rescheduleNotes(): void {
    this.engine.cancelHarpAfter(this.transport.now());
    this.transport.prime(this.track);
  }

  private grid(): Grid | null {
    if (this.pass?.start != null && this.pass.bar !== null)
      return { origin: this.pass.start, bar: this.pass.bar };
    const take = this.take;
    if (take?.bar && this.activeFrom !== Infinity) return { origin: this.loopStart, bar: take.bar };
    return null;
  }

  private collect(from: number, to: number, out: TrackEvent[]): void {
    const take = this.take;
    if (!take || this.activeFrom === Infinity) return;
    const layers: (readonly NoteEvent[])[] = [...this.layers];
    if (this.dub) layers.push(this.dub.notes);
    visitTakeEvents(take, layers, this.loopStart, Math.max(from, this.activeFrom), to, {
      chord: (at, chord) => {
        out.push({
          at,
          order: 0,
          holds: true,
          play: (when) => {
            this.engine.scheduleChord(chord, when);
            this.atTime(when, () => this.host?.followLoopChord(chord));
          },
        });
      },
      note: (at, midi) => {
        out.push({
          at,
          order: 1,
          play: (when) => {
            this.engine.scheduleHarpNote(midi, when);
          },
        });
      },
    });
  }

  // ---- Internals: plumbing --------------------------------------------------------------------------

  private setTake(take: Take | null): void {
    this.take = take;
    this.onTakeChange(take);
  }

  /**
   * Runs `fn` when the transport reaches a position (or at once if it has). The time is worked out
   * again when the timer fires, so a tempo change in between does not make it early.
   */
  private at(position: number, fn: () => void): void {
    const check = () => {
      const remaining = this.transport.timeAt(position) - this.transport.now();
      if (this.transport.isRunning && remaining > 0.001) this.schedule(check, remaining);
      else fn();
    };
    this.schedule(check, this.transport.timeAt(position) - this.transport.now());
  }

  /** Runs `fn` at an audio-clock time. */
  private atTime(time: number, fn: () => void): void {
    this.schedule(fn, time - this.transport.now());
  }

  private schedule(fn: () => void, seconds: number): void {
    const handle = this.timers.setTimeout(
      () => {
        this.pendingTimers.delete(handle);
        fn();
      },
      Math.max(0, seconds * 1000),
    );
    this.pendingTimers.add(handle);
  }

  private clearTimers(): void {
    for (const handle of this.pendingTimers) this.timers.clearTimeout(handle);
    this.pendingTimers.clear();
  }

  private buildSnapshot(): LooperState {
    return {
      phase: this.phase,
      take: this.take,
      layers: this.layers.length,
      canUndo: this.phase === 'overdubbing' || this.layers.length > 1,
      waitingForBar: this.phase === 'armed',
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }
}
