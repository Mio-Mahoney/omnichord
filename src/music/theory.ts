// Music theory for the instrument: chord buttons, how held buttons combine into a chord, and which
// notes the strumplate plays for a chord. Everything here is pure and unit tested.

/** The nine button columns, left to right, in the order of the circle of fifths (as on the instrument). */
export const ROOTS = ['Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B'] as const;
export type Root = (typeof ROOTS)[number];

/** Button rows, top to bottom. */
export const ROWS = ['major', 'minor', 'seventh'] as const;
export type Row = (typeof ROWS)[number];

export type Quality = 'major' | 'minor' | 'seventh' | 'major7' | 'minor7' | 'augmented';

export interface Chord {
  readonly root: Root;
  readonly quality: Quality;
}

export interface ChordButton {
  readonly root: Root;
  readonly row: Row;
}

export const ROOT_PITCH_CLASS: Readonly<Record<Root, number>> = {
  Eb: 3,
  Bb: 10,
  F: 5,
  C: 0,
  G: 7,
  D: 2,
  A: 9,
  E: 4,
  B: 11,
};

/**
 * Strumplate tones of each quality, in semitones above the root. Like the recorded instrument, every
 * strumplate chord uses three tones per octave; seventh chords drop the fifth (root, 3rd, 7th).
 */
export const STRUM_TONES: Readonly<Record<Quality, readonly number[]>> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  seventh: [0, 4, 10],
  major7: [0, 4, 11],
  minor7: [0, 3, 10],
  augmented: [0, 4, 8],
};

export const STRUM_ZONES = 12;
/** The strumplate starts at the first chord tone at or above F#3, the rule the recordings follow. */
export const LOWEST_STRUM_NOTE = 54;

export const DEFAULT_CHORD: Chord = { root: 'C', quality: 'major' };

/**
 * Combines the rows held for one root, given in the order they were pressed (oldest first):
 * major + 7th = major 7th, minor + 7th = minor 7th, major + minor + 7th = augmented. Major + minor
 * alone is no chord of its own (the instrument has no diminished chord): the one pressed last plays,
 * as with buttons of different columns.
 */
export function qualityForRows(rows: readonly Row[]): Quality | null {
  const major = rows.includes('major');
  const minor = rows.includes('minor');
  const seventh = rows.includes('seventh');
  if (major && minor && seventh) return 'augmented';
  if (major && minor) return rows.lastIndexOf('major') > rows.lastIndexOf('minor') ? 'major' : 'minor';
  if (major && seventh) return 'major7';
  if (minor && seventh) return 'minor7';
  if (major) return 'major';
  if (minor) return 'minor';
  if (seventh) return 'seventh';
  return null;
}

/**
 * Resolves the chord selected by the held buttons, given in the order they were pressed (oldest
 * first). The root of the most recently pressed button wins (last-note priority); every held
 * button of that root contributes its row. Returns null when nothing is held.
 */
export function resolveChord(heldInPressOrder: readonly ChordButton[]): Chord | null {
  const latest = heldInPressOrder.at(-1);
  if (!latest) return null;
  const rows = heldInPressOrder.filter((b) => b.root === latest.root).map((b) => b.row);
  const quality = qualityForRows(rows);
  return quality ? { root: latest.root, quality } : null;
}

/** MIDI notes of the 12 strumplate zones for a chord, lowest zone first. */
export function strumNotes(chord: Chord): number[] {
  const pcs = STRUM_TONES[chord.quality].map((s) => (ROOT_PITCH_CLASS[chord.root] + s) % 12);
  const notes: number[] = [];
  for (let m = LOWEST_STRUM_NOTE; notes.length < STRUM_ZONES; m++) {
    if (pcs.includes(m % 12)) notes.push(m);
  }
  return notes;
}

export const QUALITY_SUFFIX: Readonly<Record<Quality, string>> = {
  major: '',
  minor: 'm',
  seventh: '7',
  major7: 'maj7',
  minor7: 'm7',
  augmented: 'aug',
};

/** Names of the 12 keys, spelled as players usually name the chords. */
const KEY_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

/** Wraps any semitone count to a pitch class, 0..11. */
export function pitchClass(semitones: number): number {
  return ((semitones % 12) + 12) % 12;
}

/** The pitch class a button root sounds at, `transpose` semitones away. */
export function soundingPitchClass(root: Root, transpose = 0): number {
  return pitchClass(ROOT_PITCH_CLASS[root] + transpose);
}

/** The name of a key or chord root from its pitch class, e.g. "E♭" for 3. */
export function keyName(pc: number): string {
  return KEY_NAMES[pitchClass(pc)] ?? '?';
}

/** The key a button root sounds in, e.g. "E♭", or "E" when transposed up a semitone. */
export function displayRoot(root: Root, transpose = 0): string {
  return keyName(soundingPitchClass(root, transpose));
}

/** A transpose amount for display: "0", "+2", "−3" (with a real minus sign). */
export function formatTranspose(semitones: number): string {
  if (semitones > 0) return `+${semitones}`;
  if (semitones < 0) return `−${-semitones}`;
  return '0';
}

/** The chord as it sounds, e.g. "B♭m7", or "Bm7" when transposed up a semitone. */
export function chordName(chord: Chord, transpose = 0): string {
  return `${displayRoot(chord.root, transpose)}${QUALITY_SUFFIX[chord.quality]}`;
}

export function chordEquals(a: Chord | null, b: Chord | null): boolean {
  return a === b || (a !== null && b !== null && a.root === b.root && a.quality === b.quality);
}

export function buttonId(button: ChordButton): string {
  return `${button.root}:${button.row}`;
}

export const ROW_LABEL: Readonly<Record<Row, string>> = { major: 'Major', minor: 'Minor', seventh: '7th' };

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export function noteName(midi: number): string {
  return `${NOTE_NAMES[midi % 12] ?? '?'}${Math.floor(midi / 12) - 1}`;
}

/** Which button rows make up a chord quality (inverse of `qualityForRows`), for lighting buttons. */
export function rowsForQuality(quality: Quality): readonly Row[] {
  switch (quality) {
    case 'major':
      return ['major'];
    case 'minor':
      return ['minor'];
    case 'seventh':
      return ['seventh'];
    case 'major7':
      return ['major', 'seventh'];
    case 'minor7':
      return ['minor', 'seventh'];
    case 'augmented':
      return ['major', 'minor', 'seventh'];
  }
}
