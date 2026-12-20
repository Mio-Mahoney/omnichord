// The six chords most songs in a major key use, and where they sit on the buttons. The columns go
// up in fifths, so the key's I, IV and V are three neighbouring major buttons (IV left of I, V right
// of it), and its ii, vi and iii are the three minor buttons that start three columns right of IV.
// Used by the "Know the neighbours" step of the Learn guide. Pure and unit tested.

import { ROOTS, soundingPitchClass, type Root } from '../music/theory';
import { columnName, keySpelling, pitchName, soundingName, type SoundingChord, type Spelling } from './chart';
import { analyse } from './harmony';

/** The column I sits on: the C column, so with no Transpose the key is C major. */
export const HOME_COLUMN = ROOTS.indexOf('C');

/** The trio a chord belongs to: the major I-IV-V, or the minor ii-vi-iii. */
export type NeighbourGroup = 'primary' | 'relative';

export interface Neighbour {
  /** Column on the instrument, 0 (E♭) to 8 (B). */
  readonly col: number;
  readonly root: Root;
  readonly row: 'major' | 'minor';
  readonly group: NeighbourGroup;
  /** The chord's Roman numeral in the key, e.g. "IV" or "vi". */
  readonly numeral: string;
  /** The chord's name as it sounds at the Transpose, spelled for the key, e.g. "C♯m". */
  readonly name: string;
  /** The label of its column on the instrument, e.g. "D♭": not always spelled like the key. */
  readonly button: string;
  /** Whether the chord's root is spelled differently from its button, as C♯m on the D♭ button. */
  readonly respelled: boolean;
  readonly chord: SoundingChord;
}

/** Steps from I: the three majors around it, then the three minors starting three columns right of IV. */
const LAYOUT: readonly { offset: number; row: 'major' | 'minor'; group: NeighbourGroup }[] = [
  { offset: -1, row: 'major', group: 'primary' }, // IV
  { offset: 0, row: 'major', group: 'primary' }, // I
  { offset: 1, row: 'major', group: 'primary' }, // V
  { offset: 2, row: 'minor', group: 'relative' }, // ii: three columns right of IV
  { offset: 3, row: 'minor', group: 'relative' }, // vi
  { offset: 4, row: 'minor', group: 'relative' }, // iii
];

export interface NeighbourKey {
  /** The key's tonic as it sounds. */
  readonly tonic: number;
  /** How the key's notes are spelled, e.g. F♯ rather than G♭ in D major. */
  readonly spelling: Spelling;
  /** The key's name, e.g. "C". */
  readonly name: string;
  /** The six chords, in column order: IV I V ii vi iii. */
  readonly chords: readonly Neighbour[];
}

/**
 * The six chords of the major key whose I is on `home` (a column with room for IV on its left and
 * iii four columns to its right), named as they sound `transpose` semitones away.
 */
export function neighbours(transpose = 0, home = HOME_COLUMN): NeighbourKey {
  if (home < 1 || home + 4 > ROOTS.length - 1)
    throw new RangeError(`no room for the six chords around column ${home}`);
  const tonic = soundingPitchClass(ROOTS[home] ?? 'C', transpose);
  const spelling = keySpelling(tonic, false);
  const chords = LAYOUT.map(({ offset, row, group }) => {
    const col = home + offset;
    const root = ROOTS[col] ?? 'C';
    const chord: SoundingChord = { pitchClass: soundingPitchClass(root, transpose), quality: row };
    const button = columnName(root, transpose);
    return {
      col,
      root,
      row,
      group,
      numeral: analyse(chord, tonic, false).numeral,
      name: soundingName(chord, spelling),
      button,
      respelled: pitchName(chord.pitchClass, spelling) !== button,
      chord,
    };
  });
  return { tonic, spelling, name: soundingName({ pitchClass: tonic, quality: 'major' }, spelling), chords };
}
