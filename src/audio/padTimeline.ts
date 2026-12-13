// Which chord the sustained pad plays, and when, as a timeline.
//
// Chord changes can be scheduled ahead (the looper plays its chord changes at exact times, slightly
// before they happen), and the pad is silent while the rhythm plays the chord as accompaniment. A
// change at time t replaces everything scheduled after t, and the voices from t on are worked out
// again from both timelines. The class only decides; starting and stopping voices is left to the
// callbacks, so it is unit tested without Web Audio.

import { chordEquals, type Chord } from '../music/theory';

export interface PadVoiceActions<V> {
  start(chord: Chord, when: number): V;
  /** Fades the voice out from `when`. May be called again with an earlier time. */
  stop(voice: V, when: number): void;
}

interface Change<T> {
  readonly time: number;
  readonly value: T;
}

interface Segment<V> {
  readonly chord: Chord;
  readonly voice: V;
  readonly start: number;
  stopAt: number | null;
}

/** Keeps this much history, so lookups for events scheduled slightly late still work. */
const HISTORY_SECONDS = 2;

export class PadTimeline<V> {
  private readonly actions: PadVoiceActions<V>;
  private chords: Change<Chord | null>[] = [{ time: -Infinity, value: null }];
  private muted: Change<boolean>[] = [{ time: -Infinity, value: false }];
  private segments: Segment<V>[] = [];

  constructor(actions: PadVoiceActions<V>) {
    this.actions = actions;
  }

  /** The chord in effect at a time (whether or not the pad is muted). */
  chordAt(time: number): Chord | null {
    return valueAt(this.chords, time);
  }

  /** Sets the chord from `when` on, replacing changes scheduled after it. */
  setChord(chord: Chord | null, when: number): void {
    this.chords = replaceFrom(this.chords, when, chord);
    this.rebuild(when);
  }

  /** Mutes the pad from `when` on (while the rhythm plays the chord), replacing later changes. */
  setMuted(muted: boolean, when: number): void {
    this.muted = replaceFrom(this.muted, when, muted);
    this.rebuild(when);
  }

  /** Replaces every voice from `from` on, e.g. once the samples are loaded. */
  restart(from: number): void {
    for (const s of this.segments) this.actions.stop(s.voice, from);
    this.segments = [];
    this.rebuild(from);
  }

  /** Forgets history older than a couple of seconds before `now`. */
  prune(now: number): void {
    const cutoff = now - HISTORY_SECONDS;
    this.chords = pruneChanges(this.chords, cutoff);
    this.muted = pruneChanges(this.muted, cutoff);
    this.segments = this.segments.filter((s) => s.stopAt === null || s.stopAt > cutoff);
  }

  private target(time: number): Chord | null {
    return valueAt(this.muted, time) ? null : valueAt(this.chords, time);
  }

  private rebuild(from: number): void {
    // Voices that would start at or after `from` belong to the old plan: cancel them.
    const kept: Segment<V>[] = [];
    for (const s of this.segments) {
      if (s.start >= from) this.actions.stop(s.voice, s.start);
      else kept.push(s);
    }
    this.segments = kept;
    let current = kept.at(-1) ?? null;

    const points = new Set<number>([from]);
    for (const c of this.chords) if (c.time > from) points.add(c.time);
    for (const m of this.muted) if (m.time > from) points.add(m.time);
    if (current?.stopAt != null && current.stopAt > from) points.add(current.stopAt);

    for (const t of [...points].sort((a, b) => a - b)) {
      const alive = current && (current.stopAt === null || current.stopAt > t) ? current : null;
      const target = this.target(t);
      if (chordEquals(alive?.chord ?? null, target)) continue;
      if (alive) {
        this.actions.stop(alive.voice, t);
        alive.stopAt = t;
      }
      if (target) {
        current = { chord: target, voice: this.actions.start(target, t), start: t, stopAt: null };
        this.segments.push(current);
      } else {
        current = null;
      }
    }
  }
}

function valueAt<T>(changes: readonly Change<T>[], time: number): T {
  let value = (changes[0] as Change<T>).value;
  for (const c of changes) {
    if (c.time > time) break;
    value = c.value;
  }
  return value;
}

function replaceFrom<T>(changes: readonly Change<T>[], time: number, value: T): Change<T>[] {
  return [...changes.filter((c) => c.time < time), { time, value }];
}

function pruneChanges<T>(changes: readonly Change<T>[], cutoff: number): Change<T>[] {
  // Keep the last change before the cutoff: it is the value in effect at the cutoff.
  let firstKept = 0;
  for (let i = 0; i < changes.length; i++) if ((changes[i] as Change<T>).time <= cutoff) firstKept = i;
  return changes.slice(firstKept);
}
