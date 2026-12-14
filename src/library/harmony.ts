// Why chords belong together: Roman numerals, harmonic function, chord tones and the key's family
// of chords, all relative to a key. Used by the Learn library to explain progressions on the
// instrument. Everything here is pure and unit tested.
//
// Numerals follow the same convention as the progression charts (chart.ts): degrees are counted on
// the major scale of the tonic, with ♭ / ♯ for anything else, so in A minor the chords are i, ♭VII,
// ♭VI and V. Upper case is a major-type chord, lower case a minor-type one.

import { pitchClass, type Quality } from '../music/theory';
import type { SoundingChord, Spelling } from './chart';

/** What a chord does in its key: rest at home, move away, build tension, or add borrowed colour. */
export type Role = 'home' | 'away' | 'tension' | 'colour';

export const ROLE_PLAIN: Readonly<Record<Role, string>> = {
  home: 'Home',
  away: 'Away',
  tension: 'Tension',
  colour: 'Colour',
};

export const ROLE_THEORY: Readonly<Record<Role, string>> = {
  home: 'Tonic function',
  away: 'Subdominant function',
  tension: 'Dominant function',
  colour: 'Borrowed / chromatic',
};

/** Numeral of each semitone above the tonic, counted on the major scale. */
const DEGREE_NUMERAL = [
  'I',
  '♭II',
  'II',
  '♭III',
  'III',
  'IV',
  '♭V',
  'V',
  '♭VI',
  'VI',
  '♭VII',
  'VII',
] as const;

type Family = 'major' | 'minor' | 'diminished' | 'augmented';

function family(quality: Quality): Family {
  switch (quality) {
    case 'major':
    case 'seventh':
    case 'major7':
      return 'major';
    case 'minor':
    case 'minor7':
      return 'minor';
    case 'diminished':
      return 'diminished';
    case 'augmented':
      return 'augmented';
  }
}

const NUMERAL_SUFFIX: Readonly<Record<Quality, string>> = {
  major: '',
  minor: '',
  seventh: '7',
  major7: 'maj7',
  minor7: '7',
  diminished: '°',
  augmented: '+',
};

/** A chord of the key, by semitones above the tonic, with its triad family and role. */
interface DiatonicChord {
  readonly offset: number;
  readonly family: Family;
  readonly role: Role;
  /** Scale-degree name, for the theory view. */
  readonly degree: string;
}

const MAJOR_KEY: readonly DiatonicChord[] = [
  { offset: 0, family: 'major', role: 'home', degree: 'tonic' },
  { offset: 2, family: 'minor', role: 'away', degree: 'supertonic' },
  { offset: 4, family: 'minor', role: 'home', degree: 'mediant' },
  { offset: 5, family: 'major', role: 'away', degree: 'subdominant' },
  { offset: 7, family: 'major', role: 'tension', degree: 'dominant' },
  { offset: 9, family: 'minor', role: 'home', degree: 'submediant' },
  { offset: 11, family: 'diminished', role: 'tension', degree: 'leading tone' },
];

/** Natural minor, plus the major V that minor keys borrow from harmonic minor. */
const MINOR_KEY: readonly DiatonicChord[] = [
  { offset: 0, family: 'minor', role: 'home', degree: 'tonic' },
  { offset: 2, family: 'diminished', role: 'away', degree: 'supertonic' },
  { offset: 3, family: 'major', role: 'home', degree: 'mediant' },
  { offset: 5, family: 'minor', role: 'away', degree: 'subdominant' },
  { offset: 7, family: 'major', role: 'tension', degree: 'dominant' },
  { offset: 7, family: 'minor', role: 'tension', degree: 'dominant' },
  { offset: 8, family: 'major', role: 'away', degree: 'submediant' },
  { offset: 10, family: 'major', role: 'tension', degree: 'subtonic' },
];

export function keyChords(minor: boolean): readonly DiatonicChord[] {
  return minor ? MINOR_KEY : MAJOR_KEY;
}

/** The Roman numeral of a chord in a key, e.g. "vi", "V7", "♭VII", "ii7", "vii°". */
export function numeral(chord: SoundingChord, tonic: number): string {
  const offset = pitchClass(chord.pitchClass - tonic);
  const base = DEGREE_NUMERAL[offset] ?? '?';
  const f = family(chord.quality);
  const cased = f === 'minor' || f === 'diminished' ? base.toLowerCase() : base;
  return `${cased}${NUMERAL_SUFFIX[chord.quality]}`;
}

export interface ChordAnalysis {
  readonly numeral: string;
  readonly role: Role;
  /** Whether the chord is one of the key's own chords. */
  readonly inKey: boolean;
  /** "dominant", "submediant", ...; for chords from outside the key, what they are borrowed as. */
  readonly degree: string;
}

/**
 * Whether chords use the blues language: dominant 7ths on both I and IV. There I7 is home; anywhere
 * else a 7th on the tonic pushes on to IV as its dominant.
 */
export function isBlues(chords: readonly SoundingChord[], tonic: number): boolean {
  const sevenths = chords.filter((c) => c.quality === 'seventh').map((c) => pitchClass(c.pitchClass - tonic));
  return sevenths.includes(0) && sevenths.includes(5);
}

/** What a chord is and does in a key. `blues` reads I7 as home rather than as the V7 of IV. */
export function analyse(chord: SoundingChord, tonic: number, minor: boolean, blues = false): ChordAnalysis {
  const offset = pitchClass(chord.pitchClass - tonic);
  const f = family(chord.quality);
  if (!minor && !blues && offset === 0 && chord.quality === 'seventh')
    return { numeral: numeral(chord, tonic), role: 'colour', inKey: false, degree: 'V7 of IV' };
  const own = keyChords(minor).find((c) => c.offset === offset && c.family === f);
  if (own) return { numeral: numeral(chord, tonic), role: own.role, inKey: true, degree: own.degree };
  // A major chord a 5th above a chord of the key leans into it like a V: a secondary dominant.
  const resolvesTo = keyChords(minor).find(
    (c) => c.offset === pitchClass(offset - 7) && c.offset !== 0 && f === 'major',
  );
  if (resolvesTo) {
    const target = numeral(
      { pitchClass: tonic + resolvesTo.offset, quality: qualityOf(resolvesTo.family) },
      tonic,
    );
    return { numeral: numeral(chord, tonic), role: 'colour', inKey: false, degree: `V of ${target}` };
  }
  const parallel = keyChords(!minor).find((c) => c.offset === offset && c.family === f);
  return {
    numeral: numeral(chord, tonic),
    role: 'colour',
    inKey: false,
    degree: parallel ? `borrowed from the ${minor ? 'major' : 'minor'} key` : 'chromatic',
  };
}

function qualityOf(f: Family): Quality {
  return f === 'major' ? 'major' : f === 'minor' ? 'minor' : f === 'diminished' ? 'diminished' : 'augmented';
}

// ---- Chord tones ---------------------------------------------------------------------------------

/** Semitones above the root of each tone of a chord, with its plain and interval names. */
interface Tone {
  readonly semitones: number;
  /** Letter steps above the root: 2 for a 3rd, 4 for a 5th, 6 for a 7th. */
  readonly steps: number;
  readonly plain: string;
  readonly interval: string;
}

const ROOT: Tone = { semitones: 0, steps: 0, plain: 'root', interval: 'root' };
const M3: Tone = { semitones: 4, steps: 2, plain: '3rd', interval: 'major 3rd' };
const m3: Tone = { semitones: 3, steps: 2, plain: '3rd', interval: 'minor 3rd' };
const P5: Tone = { semitones: 7, steps: 4, plain: '5th', interval: 'perfect 5th' };
const d5: Tone = { semitones: 6, steps: 4, plain: '5th', interval: 'diminished 5th' };
const A5: Tone = { semitones: 8, steps: 4, plain: '5th', interval: 'augmented 5th' };
const m7: Tone = { semitones: 10, steps: 6, plain: '7th', interval: 'minor 7th' };
const M7: Tone = { semitones: 11, steps: 6, plain: '7th', interval: 'major 7th' };

const CHORD_TONES: Readonly<Record<Quality, readonly Tone[]>> = {
  major: [ROOT, M3, P5],
  minor: [ROOT, m3, P5],
  seventh: [ROOT, M3, P5, m7],
  major7: [ROOT, M3, P5, M7],
  minor7: [ROOT, m3, P5, m7],
  diminished: [ROOT, m3, d5],
  augmented: [ROOT, M3, A5],
};

export interface ChordTone {
  /** Note name spelled for the chord, e.g. "G♯". */
  readonly name: string;
  readonly plain: string;
  readonly interval: string;
  readonly semitones: number;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11] as const;
const SHARP_ROOTS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const FLAT_ROOTS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
const USUAL_ROOTS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

function accidental(n: number): string {
  if (n === 0) return '';
  if (n > 0) return n === 1 ? '♯' : '𝄪';
  return n === -1 ? '♭' : '𝄫';
}

/**
 * The notes of a chord, spelled by letter from its root as musicians write them: E major is
 * E G♯ B, not E A♭ B. The root is spelled for the key.
 */
export function chordTones(chord: SoundingChord, spelling: Spelling = 'usual'): ChordTone[] {
  const pc = pitchClass(chord.pitchClass);
  const rootName =
    (spelling === 'sharps' ? SHARP_ROOTS : spelling === 'flats' ? FLAT_ROOTS : USUAL_ROOTS)[pc] ?? 'C';
  const rootLetter = LETTERS.indexOf(rootName.charAt(0) as (typeof LETTERS)[number]);
  return CHORD_TONES[chord.quality].map((tone) => {
    const letterIndex = (rootLetter + tone.steps) % 7;
    const natural = LETTER_PC[letterIndex] ?? 0;
    const target = pitchClass(pc + tone.semitones);
    // Smallest signed distance from the natural letter to the note.
    const shift = ((target - natural + 18) % 12) - 6;
    return {
      name: `${LETTERS[letterIndex] ?? '?'}${accidental(shift)}`,
      plain: tone.plain,
      interval: tone.interval,
      semitones: tone.semitones,
    };
  });
}
