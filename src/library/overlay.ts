// What the Learn library draws on the real instrument while a piece is open: a mark on every chord
// button the piece uses (its Roman numeral, role and the steps it is played at), and a label on every
// strumplate zone naming the note it plays and the part of the chord that note is.

import { buttonId, pitchClass, rowsForQuality, strumNotes, type Chord } from '../music/theory';
import {
  USUAL_SPELLING,
  soundingEquals,
  toButtonChord,
  toSoundingChord,
  type SoundingChord,
  type Spelling,
} from './chart';
import { analyse, chordTones, type Role } from './harmony';

export interface ButtonMark {
  readonly numeral: string;
  readonly role: Role;
  /** The piece's steps (from 0) that play this chord. */
  readonly steps: readonly number[];
}

/**
 * Marks for the buttons a piece's chords use at a transpose, keyed by button id. A button can carry
 * more than one mark when the piece uses it in two chords (C, and C major 7th = C + C 7th).
 */
export function buttonMarks(
  steps: readonly SoundingChord[],
  options: { tonic: number; minor: boolean; blues: boolean; transpose: number },
): Map<string, ButtonMark[]> {
  const marks = new Map<string, ButtonMark[]>();
  const seen: SoundingChord[] = [];
  for (const chord of steps) {
    if (seen.some((c) => soundingEquals(c, chord))) continue;
    seen.push(chord);
    const buttons = toButtonChord(chord, options.transpose);
    if (!buttons) continue;
    const { numeral, role } = analyse(chord, options.tonic, options.minor, options.blues);
    const at = steps.flatMap((s, i) => (soundingEquals(s, chord) ? [i] : []));
    for (const row of rowsForQuality(buttons.quality)) {
      const id = buttonId({ root: buttons.root, row });
      marks.set(id, [...(marks.get(id) ?? []), { numeral, role, steps: at }]);
    }
  }
  return marks;
}

export interface PlateNote {
  /** The note as it sounds, transpose included. */
  readonly midi: number;
  /** Spelled for the chord, without octave: G♯, not A♭. */
  readonly name: string;
  /** root, 3rd, 5th or 7th. */
  readonly plain: string;
  /** minor 3rd, perfect 5th... */
  readonly interval: string;
  /** Scale-step shorthand: R, ♭3, 3, ♭5, 5, ♯5, ♭7, 7. */
  readonly degree: string;
}

const DEGREE: Readonly<Record<number, string>> = {
  0: 'R',
  3: '♭3',
  4: '3',
  6: '♭5',
  7: '5',
  8: '♯5',
  10: '♭7',
  11: '7',
};

/** The 12 strumplate zones, lowest first, while `chord`'s buttons are held at `transpose`. */
export function plateNotes(
  chord: Chord,
  transpose: number,
  spelling: Spelling = USUAL_SPELLING,
): PlateNote[] {
  const sounding = toSoundingChord(chord, transpose);
  const tones = chordTones(sounding, spelling);
  return strumNotes(chord).map((note) => {
    const midi = note + transpose;
    const semitones = pitchClass(midi - sounding.pitchClass);
    const tone = tones.find((t) => t.semitones === semitones);
    return {
      midi,
      name: tone?.name ?? '?',
      plain: tone?.plain ?? '',
      interval: tone?.interval ?? '',
      degree: DEGREE[semitones] ?? '?',
    };
  });
}
