import { describe, expect, it } from 'vitest';
import manifest from '../audio/sampleManifest.json';
import {
  ROOTS,
  chordName,
  formatTranspose,
  pitchClass,
  soundingPitchClass,
  qualityForRows,
  resolveChord,
  rowsForQuality,
  strumNotes,
  type ChordButton,
  type Quality,
  type Row,
} from './theory';

describe('qualityForRows (button combinations, in press order)', () => {
  const cases: [Row[], Quality | null][] = [
    [[], null],
    [['major'], 'major'],
    [['minor'], 'minor'],
    [['seventh'], 'seventh'],
    [['major', 'seventh'], 'major7'],
    [['minor', 'seventh'], 'minor7'],
    // Major + minor is no chord of its own: the row pressed last plays.
    [['major', 'minor'], 'minor'],
    [['minor', 'major'], 'major'],
    [['minor', 'seventh', 'major'], 'augmented'],
    [['major', 'minor', 'seventh'], 'augmented'],
  ];
  it.each(cases)('%j -> %s', (rows, quality) => {
    expect(qualityForRows(rows)).toBe(quality);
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

  it('plays the later of major and minor held together, and the other again on release', () => {
    expect(resolveChord([b('C', 'major'), b('C', 'minor')])).toEqual({ root: 'C', quality: 'minor' });
    expect(resolveChord([b('C', 'minor'), b('C', 'major')])).toEqual({ root: 'C', quality: 'major' });
    expect(resolveChord([b('C', 'major')])).toEqual({ root: 'C', quality: 'major' });
    expect(resolveChord([b('C', 'major'), b('C', 'minor'), b('C', 'seventh')])).toEqual({
      root: 'C',
      quality: 'augmented',
    });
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
    const qualities: Quality[] = ['major', 'minor', 'seventh', 'major7', 'minor7', 'augmented'];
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
    const qualities: Quality[] = ['major', 'minor', 'seventh', 'major7', 'minor7', 'augmented'];
    for (const root of ROOTS) {
      for (const quality of qualities) {
        for (const n of strumNotes({ root, quality })) expect(available.has(n)).toBe(true);
      }
    }
  });
});

describe('transposed names', () => {
  it('names the key a button sounds in, reaching the keys without a column', () => {
    expect(chordName({ root: 'C', quality: 'major' }, 1)).toBe('D♭');
    expect(chordName({ root: 'G', quality: 'minor7' }, 1)).toBe('A♭m7');
    expect(chordName({ root: 'F', quality: 'seventh' }, 1)).toBe('F♯7');
    expect(chordName({ root: 'Eb', quality: 'major' }, -4)).toBe('B');
    expect(chordName({ root: 'B', quality: 'augmented' }, 6)).toBe('Faug');
  });

  it('wraps pitch classes and formats the amount with a real minus sign', () => {
    expect(pitchClass(-1)).toBe(11);
    expect(pitchClass(14)).toBe(2);
    expect(soundingPitchClass('Bb', 3)).toBe(1);
    expect(formatTranspose(0)).toBe('0');
    expect(formatTranspose(3)).toBe('+3');
    expect(formatTranspose(-6)).toBe('−6');
  });

  it('reaches all twelve keys within the transpose range', () => {
    const keys = new Set<number>();
    for (let t = -6; t <= 6; t++) keys.add(soundingPitchClass('C', t));
    expect(keys.size).toBe(12);
  });
});

describe('chordName', () => {
  it('formats names', () => {
    expect(chordName({ root: 'Eb', quality: 'major' })).toBe('E♭');
    expect(chordName({ root: 'A', quality: 'minor7' })).toBe('Am7');
    expect(chordName({ root: 'B', quality: 'augmented' })).toBe('Baug');
  });
});

describe('rowsForQuality', () => {
  it('is the inverse of qualityForRows', () => {
    const qualities: Quality[] = ['major', 'minor', 'seventh', 'major7', 'minor7', 'augmented'];
    for (const q of qualities) expect(qualityForRows(rowsForQuality(q))).toBe(q);
  });
});
