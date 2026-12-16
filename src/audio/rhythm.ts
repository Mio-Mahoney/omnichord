// Rhythm patterns: the recorded drum loops cut into slices at their onsets, plus the auto
// accompaniment (bass and chord) that plays with each pattern. Positions are in quarter notes, so
// the same pattern can be played at any tempo without changing the pitch of the drums.

import type { Quality } from '../music/theory';
import manifest from './sampleManifest.json';

export interface RhythmInfo {
  readonly id: string;
  readonly name: string;
  readonly file: string;
  /** Length of the recorded loop in quarter notes. */
  readonly quarters: number;
  /** Tempo the loop was recorded at, in quarter notes per minute. */
  readonly bpm: number;
  /** Frames of the recording at the manifest sample rate. */
  readonly frames: number;
  /** Start of each drum hit, in seconds into the recording. */
  readonly onsets: readonly number[];
}

export const RHYTHMS: readonly RhythmInfo[] = manifest.rhythms;

export type Degree = 'root' | 'fifth';

export type LoopEvent =
  | {
      readonly kind: 'slice';
      readonly at: number;
      /** Seconds into the recording where the slice starts. */
      readonly offset: number;
      /** Length of the slice in the recording, in seconds. */
      readonly duration: number;
      /** Quarter notes until the next slice starts. */
      readonly length: number;
    }
  | { readonly kind: 'bass'; readonly at: number; readonly degree: Degree; readonly length: number }
  | { readonly kind: 'chord'; readonly at: number; readonly length: number };

type AccompanimentEvent = Exclude<LoopEvent, { kind: 'slice' }>;

const bass = (at: number, degree: Degree, length = 0.9): AccompanimentEvent => ({
  kind: 'bass',
  at,
  degree,
  length,
});
const chord = (at: number, length = 0.4): AccompanimentEvent => ({ kind: 'chord', at, length });

/**
 * Auto bass/chord patterns in the style of the instrument: bass alternates root and fifth on the
 * strong beats, the chord plays short stabs on the weak beats.
 */
export const ACCOMPANIMENT: Readonly<Record<string, readonly AccompanimentEvent[]>> = {
  // 4/4, one bar
  rock: [bass(0, 'root'), chord(1), bass(2, 'fifth'), chord(3), chord(3.5, 0.35)],
  // 3/4, two bars
  waltz: [bass(0, 'root'), chord(1), chord(2), bass(3, 'fifth'), chord(4), chord(5)],
  // 12/8, one bar: four dotted-quarter beats of triplet eighths
  slowrock: [
    bass(0, 'root', 1.4),
    chord(1.5, 0.35),
    chord(2, 0.35),
    chord(2.5, 0.35),
    bass(3, 'fifth', 1.4),
    chord(4.5, 0.35),
    chord(5, 0.35),
    chord(5.5, 0.35),
  ],
  // 4/4, one bar, syncopated bass
  latin: [
    bass(0, 'root', 1.4),
    chord(1, 0.35),
    bass(1.5, 'fifth', 0.45),
    bass(2, 'root', 1.4),
    chord(2.5, 0.35),
    chord(3, 0.35),
    bass(3.5, 'fifth', 0.45),
  ],
  // 4/4, two bars
  foxtrot: [
    bass(0, 'root'),
    chord(1),
    bass(2, 'fifth'),
    chord(3),
    bass(4, 'root'),
    chord(5),
    bass(6, 'fifth'),
    chord(7),
  ],
  // shuffle: two dotted-quarter beats
  swing: [bass(0, 'root', 0.9), chord(1, 0.45), bass(1.5, 'fifth', 0.9), chord(2.5, 0.45)],
};

/** Bar length of each pattern in quarter notes (a loop can hold more than one bar). */
const BAR_QUARTERS: Readonly<Record<string, number>> = {
  rock: 4,
  waltz: 3,
  slowrock: 6,
  latin: 4,
  foxtrot: 4,
  swing: 3,
};

export function barQuarters(rhythm: RhythmInfo): number {
  return BAR_QUARTERS[rhythm.id] ?? rhythm.quarters;
}

/** All events of one loop of a pattern, sorted by position. */
export function loopEvents(rhythm: RhythmInfo, sampleRate: number, withAccompaniment: boolean): LoopEvent[] {
  const duration = rhythm.frames / sampleRate;
  const quartersPerSecond = rhythm.quarters / duration;
  const slices: LoopEvent[] = rhythm.onsets.map((onset, i) => {
    const end = rhythm.onsets[i + 1] ?? duration;
    return {
      kind: 'slice',
      at: onset * quartersPerSecond,
      offset: onset,
      duration: end - onset,
      length: (end - onset) * quartersPerSecond,
    };
  });
  const accompaniment = withAccompaniment ? (ACCOMPANIMENT[rhythm.id] ?? []) : [];
  return [...slices, ...accompaniment].sort((a, b) => a.at - b.at);
}

/**
 * How long a slice plays at a tempo: its full recorded length when there is time for it, cut
 * where the next slice begins when the tempo is faster than the recording.
 */
export function slicePlayTime(event: Extract<LoopEvent, { kind: 'slice' }>, bpm: number): number {
  return Math.min(event.duration, (event.length * 60) / bpm);
}

/** Exact tempo of the recording in quarter notes per minute (the manifest value is rounded). */
export function recordedBpm(rhythm: RhythmInfo, sampleRate: number): number {
  return (rhythm.quarters * 60 * sampleRate) / rhythm.frames;
}

/** Semitones from a chord's root to its fifth: diminished and augmented chords have their own. */
function fifthOf(quality: Quality): number {
  if (quality === 'diminished') return 6;
  if (quality === 'augmented') return 8;
  return 7;
}

/**
 * MIDI note for a bass degree of a chord, kept in the bass register (G#1..G2). The fifth is the
 * chord's own, so C diminished alternates C with G♭ and C augmented with G♯, not with a G that
 * neither chord contains.
 */
export function bassNote(rootPitchClass: number, degree: Degree, quality: Quality = 'major'): number {
  const pc = (rootPitchClass + (degree === 'fifth' ? fifthOf(quality) : 0)) % 12;
  const note = 36 + pc;
  return note > 43 ? note - 12 : note;
}
