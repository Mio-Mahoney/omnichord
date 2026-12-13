import { describe, expect, it } from 'vitest';
import manifest from '../audio/sampleManifest.json';
import {
  ROOTS,
  chordName,
  qualityForRows,
  resolveChord,
  rowsForQuality,
  strumNotes,
  type ChordButton,
  type Quality,
  type Row,
} from './theory';

describe('qualityForRows (OM-84 / OM-300 button combinations)', () => {
  const cases: [Row[], Quality | null][] = [
    [[], null],
    [['major'], 'major'],
    [['minor'], 'minor'],
    [['seventh'], 'seventh'],
    [['major', 'seventh'], 'major7'],
    [['minor', 'seventh'], 'minor7'],
    [['major', 'minor'], 'diminished'],
    [['major', 'minor', 'seventh'], 'augmented'],
  ];
  it.each(cases)('%j -> %s', (rows, quality) => {
    expect(qualityForRows(new Set(rows))).toBe(quality);
  });
});

describe('resolveChord', () => {
  const b = (root: ChordButton['root'], row: Row): ChordButton => ({ root, row });

  it('returns null with nothing held', () => {
    expect(resolveChord([])).toBeNull();
  });

  it('combines buttons of the same root', () => {
    expect(resolveChord([b('C', 'major'), b('C', 'seventh')])).toEqual({ root: 'C', quality: 'major7' });
  });

  it('lets the most recently pressed root win', () => {
    expect(resolveChord([b('C', 'major'), b('G', 'seventh')])).toEqual({ root: 'G', quality: 'seventh' });
    expect(resolveChord([b('G', 'seventh'), b('C', 'major')])).toEqual({ root: 'C', quality: 'major' });
  });

  it('only combines rows of the winning root', () => {
    expect(resolveChord([b('C', 'minor'), b('G', 'major'), b('C', 'seventh')])).toEqual({
      root: 'C',
      quality: 'minor7',
    });
  });
});

describe('strumNotes', () => {
  it('ascends through chord tones from F#3 for C major', () => {
    expect(strumNotes({ root: 'C', quality: 'major' })).toEqual([
      55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100,
    ]);
  });

  it('gives 12 strictly ascending notes for every chord', () => {
    const qualities: Quality[] = ['major', 'minor', 'seventh', 'major7', 'minor7', 'diminished', 'augmented'];
    for (const root of ROOTS) {
      for (const quality of qualities) {
        const notes = strumNotes({ root, quality });
        expect(notes).toHaveLength(12);
        notes.slice(1).forEach((n, i) => {
          expect(n).toBeGreaterThan(notes[i] ?? Infinity);
        });
      }
    }
  });

  it('only needs notes that exist as recorded harp samples', () => {
    const available = new Set(Object.keys(manifest.harp).map(Number));
    const qualities: Quality[] = ['major', 'minor', 'seventh', 'major7', 'minor7', 'diminished', 'augmented'];
    for (const root of ROOTS) {
      for (const quality of qualities) {
        for (const n of strumNotes({ root, quality })) expect(available.has(n)).toBe(true);
      }
    }
  });
});

describe('chordName', () => {
  it('formats names', () => {
    expect(chordName({ root: 'Eb', quality: 'major' })).toBe('E♭');
    expect(chordName({ root: 'A', quality: 'minor7' })).toBe('Am7');
    expect(chordName({ root: 'B', quality: 'diminished' })).toBe('Bdim');
  });
});

describe('rowsForQuality', () => {
  it('is the inverse of qualityForRows', () => {
    const qualities: Quality[] = ['major', 'minor', 'seventh', 'major7', 'minor7', 'diminished', 'augmented'];
    for (const q of qualities) expect(qualityForRows(new Set(rowsForQuality(q)))).toBe(q);
  });
});
