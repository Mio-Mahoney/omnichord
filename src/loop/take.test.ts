import { describe, expect, it } from 'vitest';
import type { Chord } from '../music/theory';
import {
  chordAt,
  chordCode,
  closePass,
  insertNote,
  loopLength,
  parseChordCode,
  parseTakeFile,
  takeToFile,
  type NoteEvent,
  type Take,
} from './take';

const C: Chord = { root: 'C', quality: 'major' };
const F: Chord = { root: 'F', quality: 'major' };
const G7: Chord = { root: 'G', quality: 'seventh' };

describe('loopLength', () => {
  it('rounds to whole bars, at least one, with the rhythm', () => {
    expect(loopLength(7.9, 4)).toBe(8);
    expect(loopLength(9.9, 4)).toBe(8);
    expect(loopLength(10.1, 4)).toBe(12);
    expect(loopLength(0.5, 4)).toBe(4);
  });

  it('is exact without the rhythm', () => {
    expect(loopLength(3.37, null)).toBe(3.37);
  });
});

describe('closePass', () => {
  it('wraps events recorded past the end to the start', () => {
    const take = closePass(
      {
        notes: [
          { at: 1, midi: 60 },
          { at: 8.25, midi: 72 },
        ],
        chordChanges: [],
        initialChord: null,
      },
      8,
      4,
      null,
    );
    expect(take.layers[0]).toEqual([
      { at: 0.25, midi: 72 },
      { at: 1, midi: 60 },
    ]);
  });

  it('starts the chords with the chord sounding at the start and snaps changes to eighths', () => {
    const take = closePass({ notes: [], chordChanges: [{ at: 3.8, chord: F }], initialChord: C }, 8, 4, null);
    expect(take.chords).toEqual([
      { at: 0, chord: C },
      { at: 4, chord: F },
    ]);
  });

  it('lets a change pressed just before the end start the next time round', () => {
    const take = closePass(
      {
        notes: [],
        chordChanges: [
          { at: 4, chord: F },
          { at: 7.9, chord: G7 },
        ],
        initialChord: C,
      },
      8,
      4,
      null,
    );
    expect(take.chords).toEqual([
      { at: 0, chord: G7 },
      { at: 4, chord: F },
    ]);
  });

  it('drops changes to the chord already sounding, and keeps exact times without bars', () => {
    const take = closePass(
      {
        notes: [],
        chordChanges: [
          { at: 1.13, chord: C },
          { at: 2.27, chord: null },
        ],
        initialChord: C,
      },
      3,
      null,
      null,
    );
    expect(take.chords).toEqual([
      { at: 0, chord: C },
      { at: 2.27, chord: null },
    ]);
    expect(chordAt(take, 2.5)).toBeNull();
    expect(chordAt(take, 1)).toEqual(C);
  });
});

describe('insertNote', () => {
  it('keeps notes sorted, later insertions after equal positions', () => {
    const notes: NoteEvent[] = [];
    insertNote(notes, { at: 2, midi: 1 });
    insertNote(notes, { at: 1, midi: 2 });
    insertNote(notes, { at: 2, midi: 3 });
    expect(notes.map((n) => n.midi)).toEqual([2, 1, 3]);
  });
});

describe('take files', () => {
  const take: Take = {
    length: 8,
    bar: 4,
    rhythm: { index: 1, tempo: 96, accompaniment: false },
    chords: [
      { at: 0, chord: { root: 'Eb', quality: 'minor7' } },
      { at: 4, chord: null },
    ],
    layers: [[{ at: 0.5, midi: 60 }], [{ at: 7.25, midi: 79 }]],
  };

  it('round-trips through JSON', () => {
    const file = JSON.parse(JSON.stringify(takeToFile(take, 'Song', new Date(0)))) as unknown;
    expect(parseTakeFile(file)).toEqual({ take, name: 'Song', savedAt: new Date(0).toISOString() });
  });

  it('names chords compactly and reads them back', () => {
    const codes = (['major', 'minor', 'seventh', 'major7', 'minor7', 'augmented'] as const).map((quality) =>
      chordCode({ root: 'Bb', quality }),
    );
    expect(codes).toEqual(['Bb', 'Bbm', 'Bb7', 'Bbmaj7', 'Bbm7', 'Bbaug']);
    for (const code of codes) expect(chordCode(parseChordCode(code) as Chord)).toBe(code);
    expect(parseChordCode('E')).toEqual({ root: 'E', quality: 'major' });
    expect(parseChordCode('Eb')).toEqual({ root: 'Eb', quality: 'major' });
    expect(parseChordCode('H7')).toBeNull();
    // A take saved when the instrument had a diminished chord plays the minor chord.
    expect(parseChordCode('Bbdim')).toEqual({ root: 'Bb', quality: 'minor' });
    // Names every object inherits are not chord codes.
    for (const name of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'valueOf']) {
      expect(parseChordCode(`C${name}`)).toBeNull();
    }
  });

  it('keeps an event just before the end inside the loop when rounding', () => {
    const edge: Take = { ...take, length: 8, layers: [[{ at: 8 - 4e-7, midi: 60 }]] };
    const file = takeToFile(edge, 'edge');
    expect(file.layers[0]?.[0]?.[0]).toBeLessThan(8);
    const parsed = parseTakeFile(JSON.parse(JSON.stringify(file)));
    expect(parsed?.take.layers[0]?.[0]?.at).toBeLessThan(8);
  });

  it('reads files that hold an event at the very end, keeping it inside the loop', () => {
    const file = { ...takeToFile(take, 'x'), length: 8, layers: [[[8, 60]]] };
    const at = parseTakeFile(file)?.take.layers[0]?.[0]?.at;
    expect(at).toBeDefined();
    expect(at).toBeLessThan(8);
    expect(at).toBeCloseTo(8, 5);
  });

  it('rejects anything that is not a valid take', () => {
    const good = takeToFile(take, 'x');
    const bad: unknown[] = [
      null,
      {},
      { ...good, format: 'other' },
      { ...good, version: 2 },
      { ...good, length: -1 },
      { ...good, chords: [[1, 'C']] }, // must start at 0
      { ...good, chords: [[0, 'Q']] },
      { ...good, chords: [[0, 'CtoString']] },
      { ...good, layers: [] },
      { ...good, layers: [[[9, 60]]] }, // past the end
      { ...good, layers: [[[-0.5, 60]]] },
      { ...good, layers: [[[1, 200]]] },
      { ...good, rhythm: { index: 99, tempo: 100, accompaniment: true } },
    ];
    for (const b of bad) expect(parseTakeFile(b)).toBeNull();
  });
});
