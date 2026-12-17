// A recorded loop ("take") and the pure functions around it: closing a recorded pass into a loop,
// finding events in a window, and converting to and from JSON.
//
// Positions are in quarter notes from the start of the loop, so a take follows the tempo. The
// first pass records chord changes and strumplate notes; every overdub adds a layer of notes.

import { RHYTHMS } from '../audio/rhythm';
import { ROOTS, chordEquals, type Chord, type Quality } from '../music/theory';

export interface NoteEvent {
  readonly at: number;
  readonly midi: number;
}

export interface ChordEvent {
  readonly at: number;
  /** null: silence (a chord released with memory off). */
  readonly chord: Chord | null;
}

export interface RhythmSettings {
  readonly index: number;
  readonly tempo: number;
  readonly accompaniment: boolean;
}

export interface Take {
  /** Loop length in quarter notes. */
  readonly length: number;
  /** Bar length in quarter notes when recorded with the rhythm (the loop is whole bars). */
  readonly bar: number | null;
  /**
   * Chord changes of the first pass, sorted, the first at 0. Empty when the first pass changed no
   * chord: then chords stay free to play live over the loop.
   */
  readonly chords: readonly ChordEvent[];
  /** Strumplate notes: the first pass, then one layer per overdub. Each sorted by position. */
  readonly layers: readonly (readonly NoteEvent[])[];
  /** Rhythm settings the take was recorded with, or null for a take without the rhythm. */
  readonly rhythm: RhythmSettings | null;
}

/** A first pass as recorded: positions from where recording started, possibly past the end. */
export interface RecordedPass {
  readonly notes: readonly NoteEvent[];
  readonly chordChanges: readonly ChordEvent[];
  /** The chord sounding when recording started. */
  readonly initialChord: Chord | null;
}

/** Chord changes in a take recorded with the rhythm snap to the nearest eighth note. */
export const CHORD_GRID = 0.5;
/** Shortest loop without the rhythm, in seconds (shorter is taken as a double press). */
export const MIN_FREE_LOOP_SECONDS = 0.4;
/** Most notes kept per layer. */
export const MAX_NOTES_PER_LAYER = 20_000;

/**
 * Loop length for a pass that has run `elapsed` quarter notes: the nearest whole number of bars
 * (at least one) with the rhythm, the exact time without it.
 */
export function loopLength(elapsed: number, bar: number | null): number {
  if (bar === null) return elapsed;
  return Math.max(1, Math.round(elapsed / bar)) * bar;
}

/**
 * Turns a first pass into a loop of `length` quarter notes. Events recorded after the end (the
 * player went on into the next time round before the loop closed) wrap to the start. Chord changes
 * snap to eighth notes when the take has bars, and the chord at the start is always given, so every
 * time round begins with the right chord.
 */
export function closePass(
  pass: RecordedPass,
  length: number,
  bar: number | null,
  rhythm: RhythmSettings | null,
): Take {
  const wrap = (at: number) => (at >= 0 && at < length ? at : ((at % length) + length) % length);
  const notes = pass.notes.map((n) => ({ at: wrap(n.at), midi: n.midi })).sort((a, b) => a.at - b.at);

  let chords: ChordEvent[] = [];
  if (pass.chordChanges.length > 0) {
    const snap = (at: number) => (bar === null ? at : Math.round(at / CHORD_GRID) * CHORD_GRID);
    // In recording order: a later change at the same position wins.
    const changes: ChordEvent[] = [{ at: 0, chord: pass.initialChord }];
    for (const c of pass.chordChanges) changes.push({ at: wrap(snap(c.at)), chord: c.chord });
    const byPosition = new Map<number, Chord | null>();
    for (const c of changes) {
      byPosition.delete(c.at); // re-insert so iteration order stays "last write"
      byPosition.set(c.at, c.chord);
    }
    const sorted = [...byPosition.entries()]
      .map(([at, chord]) => ({ at, chord }))
      .sort((a, b) => a.at - b.at);
    // Drop changes to the chord already sounding.
    for (const c of sorted) {
      const last = chords.at(-1);
      if (!last || !chordEquals(last.chord, c.chord)) chords.push(c);
    }
    if (chords.length === 1 && chords[0]?.chord === null) chords = [];
  }
  return { length, bar, chords, layers: [notes.slice(0, MAX_NOTES_PER_LAYER)], rhythm };
}

/** The chord at a position in the loop (null for a take without chords). */
export function chordAt(take: Take, position: number): Chord | null {
  let chord: Chord | null = null;
  for (const c of take.chords) {
    if (c.at > position + 1e-9) break;
    chord = c.chord;
  }
  return chord;
}

/** Index of the first event at or after `at` in a list sorted by position. */
export function lowerBound(events: readonly { readonly at: number }[], at: number): number {
  let lo = 0;
  let hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((events[mid] as { at: number }).at < at) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export interface TakeEventVisitor {
  chord(at: number, chord: Chord | null): void;
  note(at: number, midi: number): void;
}

/**
 * Visits the events of a take looping from `loopStart`, with absolute positions in `[from, to)`.
 * `extraNotes` are notes not yet in the take (an overdub in progress).
 */
export function visitTakeEvents(
  take: Pick<Take, 'length' | 'chords'>,
  layers: readonly (readonly NoteEvent[])[],
  loopStart: number,
  from: number,
  to: number,
  visit: TakeEventVisitor,
): void {
  const length = take.length;
  if (length <= 0 || from >= to) return;
  for (let k = Math.floor((from - loopStart) / length); loopStart + k * length < to; k++) {
    const base = loopStart + k * length;
    const lo = from - base;
    const hi = to - base;
    for (const c of take.chords) if (c.at >= lo && c.at < hi) visit.chord(base + c.at, c.chord);
    for (const notes of layers) {
      for (let i = lowerBound(notes, lo); i < notes.length; i++) {
        const n = notes[i] as NoteEvent;
        if (n.at >= hi) break;
        visit.note(base + n.at, n.midi);
      }
    }
  }
}

/** Inserts a note keeping the list sorted (after notes at the same position). */
export function insertNote(notes: NoteEvent[], note: NoteEvent): void {
  if (notes.length >= MAX_NOTES_PER_LAYER) return;
  let i = lowerBound(notes, note.at);
  while (i < notes.length && (notes[i] as NoteEvent).at === note.at) i++;
  notes.splice(i, 0, note);
}

/** How many notes a take holds in all layers. */
export function noteCount(take: Take): number {
  return take.layers.reduce((n, layer) => n + layer.length, 0);
}

// ---- JSON --------------------------------------------------------------------------------------

export const TAKE_FORMAT = 'online-omnichord-take';
export const TAKE_VERSION = 1;

/** A take as stored and exported: compact, with chords as names like "C", "Ebm7". */
export interface TakeFile {
  readonly format: typeof TAKE_FORMAT;
  readonly version: typeof TAKE_VERSION;
  readonly name: string;
  readonly savedAt: string;
  readonly length: number;
  readonly bar: number | null;
  readonly rhythm: RhythmSettings | null;
  /** [position, chord code or null] */
  readonly chords: readonly (readonly [number, string | null])[];
  /** Per layer: [position, MIDI note] */
  readonly layers: readonly (readonly (readonly [number, number])[])[];
}

const QUALITY_CODE: Readonly<Record<Quality, string>> = {
  major: '',
  minor: 'm',
  seventh: '7',
  major7: 'maj7',
  minor7: 'm7',
  augmented: 'aug',
};

/**
 * Codes that takes saved by earlier versions may hold. The instrument no longer has a diminished
 * chord; such a take plays the minor chord, which keeps its root and third.
 */
const LEGACY_QUALITY: Readonly<Record<string, Quality>> = { dim: 'minor' };

export function chordCode(chord: Chord): string {
  return chord.root + QUALITY_CODE[chord.quality];
}

export function parseChordCode(code: string): Chord | null {
  // Longest root first, so "Eb" is not read as "E" + "b".
  const root = [...ROOTS].sort((a, b) => b.length - a.length).find((r) => code.startsWith(r));
  if (!root) return null;
  const rest = code.slice(root.length);
  const quality =
    (Object.keys(QUALITY_CODE) as Quality[]).find((q) => QUALITY_CODE[q] === rest) ??
    // Own keys only: "toString" or "__proto__" from a damaged file must not read as a chord.
    (Object.hasOwn(LEGACY_QUALITY, rest) ? LEGACY_QUALITY[rest] : undefined);
  return quality ? { root, quality } : null;
}

/** Positions are stored to a millionth of a quarter note. */
const FILE_SCALE = 1e6;
const FILE_RESOLUTION = 1 / FILE_SCALE;

export function takeToFile(take: Take, name: string, savedAt: Date = new Date()): TakeFile {
  const round = (x: number) => Math.round(x * FILE_SCALE) / FILE_SCALE;
  const length = round(take.length);
  // An event just before the end must not round up onto it: positions are strictly inside the loop.
  const position = (at: number) => Math.min(round(at), round(length - FILE_RESOLUTION));
  return {
    format: TAKE_FORMAT,
    version: TAKE_VERSION,
    name,
    savedAt: savedAt.toISOString(),
    length,
    bar: take.bar,
    rhythm: take.rhythm,
    chords: take.chords.map((c) => [position(c.at), c.chord ? chordCode(c.chord) : null] as const),
    layers: take.layers.map((layer) => layer.map((n) => [position(n.at), n.midi] as const)),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Reads a take file, checking every field. Returns null for anything that is not a valid take. */
export function parseTakeFile(data: unknown): { take: Take; name: string; savedAt: string } | null {
  if (!isRecord(data) || data.format !== TAKE_FORMAT || data.version !== TAKE_VERSION) return null;
  const { length, bar, rhythm, chords, layers, name, savedAt } = data;
  if (!isFiniteNumber(length) || length <= 0 || length > 100_000) return null;
  if (bar !== null && (!isFiniteNumber(bar) || bar <= 0)) return null;
  if (typeof name !== 'string' || typeof savedAt !== 'string') return null;

  let rhythmSettings: RhythmSettings | null = null;
  if (rhythm !== null) {
    if (!isRecord(rhythm)) return null;
    const { index, tempo, accompaniment } = rhythm;
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= RHYTHMS.length)
      return null;
    if (!isFiniteNumber(tempo) || typeof accompaniment !== 'boolean') return null;
    rhythmSettings = { index, tempo, accompaniment };
  }

  if (!Array.isArray(chords) || !Array.isArray(layers)) return null;
  // Files written before positions were kept clear of the end can hold an event at `length` itself.
  const inLoop = (at: unknown): at is number => isFiniteNumber(at) && at >= 0 && at <= length;
  const clamp = (at: number) => Math.min(at, length - FILE_RESOLUTION);
  const chordEvents: ChordEvent[] = [];
  for (const c of chords as unknown[]) {
    if (!Array.isArray(c) || c.length !== 2 || !inLoop(c[0])) return null;
    const code: unknown = c[1];
    const chord = code === null ? null : typeof code === 'string' ? parseChordCode(code) : undefined;
    if (chord === undefined || (code !== null && chord === null)) return null;
    chordEvents.push({ at: clamp(c[0]), chord });
  }
  chordEvents.sort((a, b) => a.at - b.at);
  if (chordEvents.length > 0 && chordEvents[0]?.at !== 0) return null;

  const noteLayers: NoteEvent[][] = [];
  for (const layer of layers as unknown[]) {
    if (!Array.isArray(layer) || layer.length > MAX_NOTES_PER_LAYER) return null;
    const notes: NoteEvent[] = [];
    for (const n of layer as unknown[]) {
      if (!Array.isArray(n) || n.length !== 2 || !inLoop(n[0]) || !Number.isInteger(n[1])) return null;
      const midi = n[1] as number;
      if (midi < 0 || midi > 127) return null;
      notes.push({ at: clamp(n[0]), midi });
    }
    noteLayers.push(notes.sort((a, b) => a.at - b.at));
  }
  if (noteLayers.length === 0) return null;
  return {
    take: { length, bar, chords: chordEvents, layers: noteLayers, rhythm: rhythmSettings },
    name,
    savedAt,
  };
}
