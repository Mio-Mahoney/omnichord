// Lesson explanations that stay true in every key. The copy in progressions.ts names notes and chords
// with placeholders relative to the key, which are filled in for the key the learner chose:
//   - `{1}` .. `{7}` is the note on that degree of the tonic's major scale, and `{b6}` / `{#4}` a
//     lowered or raised one, the same way the charts count degrees (so in A minor `{b7}` is G).
//   - `{vi}`, `{IV}`, `{V7}` is the chord with that Roman numeral (chart.ts syntax).
//   - `{E/G#}`, `{Am7b5}` is a chord symbol written in the piece's own key (a song's chart key), moved
//     with the piece. Any symbol works, playable on the buttons or not: only its roots are renamed.
// Everything here is pure and unit tested; library.test.ts checks every placeholder in the library.

import { pitchClass } from '../music/theory';
import { keySpelling, parseChordSymbol, parseNumeral, pitchName, soundingName } from './chart';
import { noteAbove } from './harmony';

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11] as const;
const NOTE = /^([b#♭♯]?)([1-7])$/;
const PLACEHOLDER = /\{([^{}]*)\}/g;

/** The note on a scale degree ("5", "b7", "#4") of a key, spelled by letter from the tonic. */
export function scaleNote(degree: string, tonic: number, minor: boolean): string {
  const match = NOTE.exec(degree);
  if (!match) throw new Error(`Not a scale degree: "${degree}"`);
  const steps = Number(match[2]) - 1;
  const accidental = match[1] === '' ? 0 : match[1] === 'b' || match[1] === '♭' ? -1 : 1;
  const tonicName = pitchName(tonic, keySpelling(tonic, minor));
  return noteAbove(tonicName, steps, pitchClass(tonic + (MAJOR_SCALE[steps] ?? 0) + accidental));
}

/** The key an explanation is read in. */
export interface ExplainKey {
  readonly tonic: number;
  readonly minor: boolean;
  /** Semitones the piece was moved from the key its copy was written in. */
  readonly shift: number;
}

const SYMBOL_ROOT = /[A-G][#♯b♭]?/g;

/** Fills the `{...}` placeholders of an explanation for a key. Throws on a placeholder it cannot read. */
export function explainInKey(text: string, key: ExplainKey): string {
  const spelling = keySpelling(key.tonic, key.minor);
  return text.replace(PLACEHOLDER, (_, token: string) => {
    if (NOTE.test(token)) return scaleNote(token, key.tonic, key.minor);
    if (/^[A-G]/.test(token))
      return token.replace(SYMBOL_ROOT, (root) =>
        pitchName(parseChordSymbol(root).pitchClass + key.shift, spelling),
      );
    return soundingName(parseNumeral(token, key.tonic), spelling);
  });
}
