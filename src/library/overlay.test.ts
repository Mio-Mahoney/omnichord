import { describe, expect, it } from 'vitest';
import { parseChordSymbol } from './chart';
import { buttonMarks, plateNotes } from './overlay';

const chords = (symbols: string) => symbols.split(' ').map(parseChordSymbol);
const C_MAJOR = { tonic: 0, minor: false, blues: false, transpose: 0 };

describe('buttonMarks', () => {
  it('marks each button of a progression with its numeral, role and steps', () => {
    const marks = buttonMarks(chords('C G Am F'), C_MAJOR);
    expect([...marks.keys()]).toEqual(['C:major', 'G:major', 'A:minor', 'F:major']);
    expect(marks.get('C:major')).toEqual([{ numeral: 'I', role: 'home', steps: [0] }]);
    expect(marks.get('G:major')).toEqual([{ numeral: 'V', role: 'tension', steps: [1] }]);
    expect(marks.get('A:minor')).toEqual([{ numeral: 'vi', role: 'home', steps: [2] }]);
    expect(marks.get('F:major')).toEqual([{ numeral: 'IV', role: 'away', steps: [3] }]);
  });

  it('gathers every step a chord comes back at', () => {
    const marks = buttonMarks(chords('C F C G'), C_MAJOR);
    expect(marks.get('C:major')?.[0]?.steps).toEqual([0, 2]);
  });

  it('marks both buttons of a two-button chord, and a button shared by two chords twice', () => {
    const marks = buttonMarks(chords('C Cmaj7'), C_MAJOR);
    expect(marks.get('C:major')?.map((m) => m.numeral)).toEqual(['I', 'Imaj7']);
    expect(marks.get('C:seventh')?.map((m) => m.numeral)).toEqual(['Imaj7']);
  });

  it('follows the transpose: D major on the C column at transpose +2', () => {
    const marks = buttonMarks(chords('D A'), { tonic: 2, minor: false, blues: false, transpose: 2 });
    expect([...marks.keys()]).toEqual(['C:major', 'G:major']);
    expect(marks.get('C:major')?.[0]?.numeral).toBe('I');
  });
});

describe('plateNotes', () => {
  it('names the notes and chord tones of the 12 zones', () => {
    const notes = plateNotes({ root: 'C', quality: 'major' }, 0);
    expect(notes).toHaveLength(12);
    expect(notes.slice(0, 3).map((n) => [n.name, n.plain, n.degree])).toEqual([
      ['G', '5th', '5'],
      ['C', 'root', 'R'],
      ['E', '3rd', '3'],
    ]);
  });

  it('spells the notes for the chord as it sounds', () => {
    const notes = plateNotes({ root: 'E', quality: 'major' }, 0);
    expect(new Set(notes.map((n) => n.name))).toEqual(new Set(['E', 'G♯', 'B']));
    // B major at transpose +5 sounds as E major.
    const shifted = plateNotes({ root: 'B', quality: 'major' }, 5);
    expect(new Set(shifted.map((n) => n.name))).toEqual(new Set(['E', 'G♯', 'B']));
  });

  it('gives intervals for minor and seventh chords', () => {
    const am = plateNotes({ root: 'A', quality: 'minor' }, 0);
    expect(am.find((n) => n.name === 'C')).toMatchObject({ interval: 'minor 3rd', degree: '♭3' });
    const g7 = plateNotes({ root: 'G', quality: 'seventh' }, 0);
    expect(new Set(g7.map((n) => n.degree))).toEqual(new Set(['R', '3', '♭7']));
  });
});
