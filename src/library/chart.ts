// Chord charts for the learning library. A chart is written as plain text, one token per bar, and
// is parsed into steps of sounding chords that can be put in any key and mapped onto the nine button
// columns with the transpose control. Everything here is pure and unit tested.
//
// Chart syntax:
//   - Tokens are separated by spaces; `|` is allowed between bars for readability and ignored.
//   - Each token is one bar. `*n` sets a length in bars: `G*2` is two bars, `D*1/2` half a bar.
//   - Song charts use chord symbols: a root (A-G, with # / b / ♯ / ♭) and an omnichord quality
//     suffix: none (major), `m`, `7`, `maj7`, `m7`, `dim`, `aug`.
//   - Progression charts use Roman numerals relative to the key's tonic: upper case is major
//     (`V`, `V7`, `Imaj7`, `III+`), lower case is minor (`vi`, `ii7` for a minor 7th, `vii°` or
//     `viidim`). A leading `b` / `#` lowers or raises the degree (`bVII`).

import { TRANSPOSE_RANGE } from '../instrument/Instrument';
import {
  QUALITY_SUFFIX,
  ROOTS,
  ROOT_PITCH_CLASS,
  keyName,
  pitchClass,
  type Chord,
  type Quality,
  type Root,
} from '../music/theory';

/** A chord as it sounds, independent of the buttons: pitch class 0 (C) .. 11 (B) and quality. */
export interface SoundingChord {
  readonly pitchClass: number;
  readonly quality: Quality;
}

/** One bar (or part of a bar, or several bars) of a chart. */
export interface ChartStep {
  readonly chord: SoundingChord;
  /** Length in bars. */
  readonly bars: number;
}

const LETTER_PITCH_CLASS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const ACCIDENTAL: Readonly<Record<string, number>> = { '': 0, '#': 1, '♯': 1, b: -1, '♭': -1 };

const SYMBOL_SUFFIX: Readonly<Record<string, Quality>> = {
  '': 'major',
  m: 'minor',
  '7': 'seventh',
  maj7: 'major7',
  m7: 'minor7',
  dim: 'diminished',
  aug: 'augmented',
};

/** Semitones above the tonic of each degree of the major scale. */
const DEGREE_SEMITONES: Readonly<Record<string, number>> = {
  i: 0,
  ii: 2,
  iii: 4,
  iv: 5,
  v: 7,
  vi: 9,
  vii: 11,
};

const UPPER_SUFFIX: Readonly<Record<string, Quality>> = {
  '': 'major',
  '7': 'seventh',
  maj7: 'major7',
  '+': 'augmented',
  aug: 'augmented',
};

const LOWER_SUFFIX: Readonly<Record<string, Quality>> = {
  '': 'minor',
  '7': 'minor7',
  '°': 'diminished',
  dim: 'diminished',
};

/** Parses a chord symbol such as "F#m", "Bb7" or "Cmaj7". Throws on anything else. */
export function parseChordSymbol(symbol: string): SoundingChord {
  const match = /^([A-G])([#♯b♭]?)(.*)$/.exec(symbol);
  const letter = match?.[1];
  const suffix = match?.[3];
  const quality = suffix === undefined ? undefined : SYMBOL_SUFFIX[suffix];
  if (!match || letter === undefined || quality === undefined)
    throw new Error(`Not a playable chord symbol: "${symbol}"`);
  const pc = (LETTER_PITCH_CLASS[letter] ?? 0) + (ACCIDENTAL[match[2] ?? ''] ?? 0);
  return { pitchClass: pitchClass(pc), quality };
}

/** Parses a Roman numeral such as "vi", "bVII" or "ii7", relative to a tonic pitch class. */
export function parseNumeral(numeral: string, tonic: number): SoundingChord {
  const match = /^([#♯b♭]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(.*)$/.exec(numeral);
  const degree = match?.[2];
  const suffix = match?.[3] ?? '';
  if (!match || degree === undefined) throw new Error(`Not a Roman numeral: "${numeral}"`);
  const upper = degree === degree.toUpperCase();
  const quality = (upper ? UPPER_SUFFIX : LOWER_SUFFIX)[suffix];
  if (quality === undefined) throw new Error(`Not a playable Roman numeral: "${numeral}"`);
  const semitones = (DEGREE_SEMITONES[degree.toLowerCase()] ?? 0) + (ACCIDENTAL[match[1] ?? ''] ?? 0);
  return { pitchClass: pitchClass(tonic + semitones), quality };
}

/** Splits a chart token into its chord part and its length in bars. */
export function parseToken(token: string): { chord: string; bars: number } {
  const match = /^(.+?)(?:\*(\d+)(?:\/(\d+))?)?$/.exec(token);
  const chord = match?.[1];
  if (!match || chord === undefined) throw new Error(`Empty chart token: "${token}"`);
  const bars = match[2] === undefined ? 1 : Number(match[2]) / Number(match[3] ?? 1);
  if (!(bars > 0) || !Number.isFinite(bars)) throw new Error(`Bad length in chart token: "${token}"`);
  return { chord, bars };
}

function tokens(chart: string): string[] {
  return chart.split(/\s+/).filter((t) => t !== '' && t !== '|');
}

/** Parses a chart of chord symbols ("G D Em C*2"). */
export function parseSymbolChart(chart: string): ChartStep[] {
  return tokens(chart).map((token) => {
    const { chord, bars } = parseToken(token);
    return { chord: parseChordSymbol(chord), bars };
  });
}

/** Parses a chart of Roman numerals ("I V vi IV") in the key with the given tonic. */
export function parseNumeralChart(chart: string, tonic: number): ChartStep[] {
  return tokens(chart).map((token) => {
    const { chord, bars } = parseToken(token);
    return { chord: parseNumeral(chord, tonic), bars };
  });
}

/** Moves a chord by a number of semitones. */
export function shiftChord(chord: SoundingChord, semitones: number): SoundingChord {
  return { pitchClass: pitchClass(chord.pitchClass + semitones), quality: chord.quality };
}

export function soundingEquals(a: SoundingChord, b: SoundingChord): boolean {
  return a.pitchClass === b.pitchClass && a.quality === b.quality;
}

/** The button root that sounds at a pitch class with the given transpose, if any column does. */
export function buttonRootFor(pc: number, transpose: number): Root | undefined {
  return ROOTS.find((root) => ROOT_PITCH_CLASS[root] === pitchClass(pc - transpose));
}

/** The chord buttons that play a sounding chord at the given transpose, or null if none do. */
export function toButtonChord(chord: SoundingChord, transpose: number): Chord | null {
  const root = buttonRootFor(chord.pitchClass, transpose);
  return root ? { root, quality: chord.quality } : null;
}

/** The chord a button chord sounds as at the given transpose. */
export function toSoundingChord(chord: Chord, transpose: number): SoundingChord {
  return { pitchClass: pitchClass(ROOT_PITCH_CLASS[chord.root] + transpose), quality: chord.quality };
}

/**
 * The transpose that puts every chord on a button column, or null when the chords span more than
 * the nine columns of fifths. The preferred transpose (usually the current one) wins when it works,
 * so the instrument is not retuned without need; otherwise the smallest shift wins, upwards on a tie.
 */
export function fitTranspose(chords: readonly SoundingChord[], preferred = 0): number | null {
  const fits = (t: number) => chords.every((c) => buttonRootFor(c.pitchClass, t) !== undefined);
  if (preferred >= TRANSPOSE_RANGE.min && preferred <= TRANSPOSE_RANGE.max && fits(preferred))
    return preferred;
  for (let distance = 0; distance <= TRANSPOSE_RANGE.max; distance++) {
    for (const t of [distance, -distance]) {
      if (t >= TRANSPOSE_RANGE.min && t <= TRANSPOSE_RANGE.max && fits(t)) return t;
    }
  }
  return null;
}

/**
 * Steps to play, one per chord change: repeated bars of the same chord are one step, since the
 * chord keeps sounding. `firstToken` maps each step back to the chart token it starts at.
 */
export function guideSteps(steps: readonly ChartStep[]): { chord: SoundingChord; firstToken: number }[] {
  const out: { chord: SoundingChord; firstToken: number }[] = [];
  steps.forEach((step, i) => {
    const last = out.at(-1);
    if (!last || !soundingEquals(last.chord, step.chord)) out.push({ chord: step.chord, firstToken: i });
  });
  return out;
}

/** Total length of a chart in bars. */
export function chartBars(steps: readonly ChartStep[]): number {
  return steps.reduce((sum, s) => sum + s.bars, 0);
}

/** How a key spells its black-key notes: as sharps, as flats, or as the app usually names them. */
export type Spelling = 'sharps' | 'flats' | 'usual';

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/** Sharp keys (G, D, A, E, B, F♯ major and their relative minors) spell with sharps, flat keys with flats. */
export function keySpelling(tonic: number, minor: boolean): Spelling {
  const major = pitchClass(minor ? tonic + 3 : tonic);
  if ([7, 2, 9, 4, 11, 6].includes(major)) return 'sharps';
  if ([5, 10, 3, 8, 1].includes(major)) return 'flats';
  return 'usual';
}

/** The chord's name as it sounds, e.g. "F♯m", spelled for its key. */
export function soundingName(chord: SoundingChord, spelling: Spelling = 'usual'): string {
  const pc = pitchClass(chord.pitchClass);
  const root = spelling === 'sharps' ? SHARP_NAMES[pc] : spelling === 'flats' ? FLAT_NAMES[pc] : keyName(pc);
  return `${root ?? '?'}${QUALITY_SUFFIX[chord.quality]}`;
}
