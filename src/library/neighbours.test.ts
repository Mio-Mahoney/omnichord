import { describe, expect, it } from 'vitest';
import { ROOTS } from '../music/theory';
import { HOME_COLUMN, neighbours } from './neighbours';

const pick = (key: ReturnType<typeof neighbours>) =>
  key.chords.map((c) => ({ numeral: c.numeral, name: c.name, col: c.col, row: c.row, group: c.group }));

describe('neighbours', () => {
  it('puts I on the C column, with IV and V on either side', () => {
    expect(ROOTS[HOME_COLUMN]).toBe('C');
    const key = neighbours();
    expect(key.name).toBe('C');
    const [iv, i, v] = key.chords;
    expect([iv?.col, i?.col, v?.col]).toEqual([HOME_COLUMN - 1, HOME_COLUMN, HOME_COLUMN + 1]);
  });

  it('starts ii, vi and iii three columns right of IV, on the minor row', () => {
    const key = neighbours();
    const iv = key.chords.find((c) => c.numeral === 'IV');
    const minors = key.chords.filter((c) => c.group === 'relative');
    expect(minors.map((c) => c.col)).toEqual([0, 1, 2].map((n) => (iv?.col ?? NaN) + 3 + n));
    expect(minors.every((c) => c.row === 'minor')).toBe(true);
  });

  it('names the six chords of C major', () => {
    expect(pick(neighbours())).toEqual([
      { numeral: 'IV', name: 'F', col: 2, row: 'major', group: 'primary' },
      { numeral: 'I', name: 'C', col: 3, row: 'major', group: 'primary' },
      { numeral: 'V', name: 'G', col: 4, row: 'major', group: 'primary' },
      { numeral: 'ii', name: 'Dm', col: 5, row: 'minor', group: 'relative' },
      { numeral: 'vi', name: 'Am', col: 6, row: 'minor', group: 'relative' },
      { numeral: 'iii', name: 'Em', col: 7, row: 'minor', group: 'relative' },
    ]);
  });

  it('follows the Transpose: the same buttons, named in the key they sound in', () => {
    const d = neighbours(2);
    expect(d.name).toBe('D');
    expect(d.chords.map((c) => [c.numeral, c.name, c.root])).toEqual([
      ['IV', 'G', 'F'],
      ['I', 'D', 'C'],
      ['V', 'A', 'G'],
      ['ii', 'Em', 'D'],
      ['vi', 'Bm', 'A'],
      ['iii', 'F♯m', 'E'],
    ]);
    // Spelled for the key: flats in B♭ major, sharps in E major.
    expect(neighbours(-2).chords.map((c) => c.name)).toEqual(['E♭', 'B♭', 'F', 'Cm', 'Gm', 'Dm']);
    expect(neighbours(4).chords.map((c) => c.name)).toEqual(['A', 'E', 'B', 'F♯m', 'C♯m', 'G♯m']);
  });

  it('names the button too where the key spells its chord differently', () => {
    const e = neighbours(4);
    expect(e.chords.map((c) => [c.name, c.button, c.respelled])).toEqual([
      ['A', 'A', false],
      ['E', 'E', false],
      ['B', 'B', false],
      ['F♯m', 'F♯', false],
      ['C♯m', 'D♭', true],
      ['G♯m', 'A♭', true],
    ]);
    expect(neighbours().chords.some((c) => c.respelled)).toBe(false);
    // The key's own name is always its I button's label.
    for (let t = -11; t <= 11; t++) {
      const key = neighbours(t);
      expect(key.chords[1]?.button).toBe(key.name);
    }
  });

  it('stays on the nine columns at every Transpose', () => {
    for (let t = -11; t <= 11; t++) {
      for (const c of neighbours(t).chords) expect(ROOTS[c.col]).toBe(c.root);
    }
  });

  it('works from any column with room around it, and refuses one without', () => {
    expect(pick(neighbours(0, ROOTS.indexOf('G'))).map((c) => c.name)).toEqual([
      'C',
      'G',
      'D',
      'Am',
      'Em',
      'Bm',
    ]);
    expect(() => neighbours(0, 0)).toThrow(RangeError);
    expect(() => neighbours(0, 5)).toThrow(RangeError);
  });
});
