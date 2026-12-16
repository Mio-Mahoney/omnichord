// The learning library: chord progressions to practise freestyling over, and songs to cover. The
// data lives in progressions.ts and songs.ts as plain objects with text charts (see chart.ts for the
// syntax), so adding an entry is a matter of writing one object. library.test.ts checks every entry.

import { pitchClass } from '../music/theory';
import {
  keySpelling,
  parseChordSymbol,
  parseNumeralChart,
  parseSymbolChart,
  shiftChord,
  type ChartStep,
  type Spelling,
} from './chart';
import { PROGRESSIONS } from './progressions';
import { SONGS } from './songs';

/** A suggested rhythm pattern (an id from the rhythm manifest) and tempo to play along with. */
export interface Feel {
  readonly rhythm: string;
  readonly tempo: number;
}

export interface Progression {
  /** Stable id used in links: lower case words joined by hyphens. */
  readonly id: string;
  /** Roman numeral name, e.g. "I–V–vi–IV". */
  readonly name: string;
  /** What it is usually called, e.g. "The pop progression". */
  readonly nickname: string;
  /** Key it is shown in by default, as a chord symbol of the tonic: "C" (major) or "Am" (minor). */
  readonly key: string;
  /** Roman numeral chart relative to the key (see chart.ts). */
  readonly chart: string;
  readonly feel: Feel;
  /** One or two sentences on what it is and where it is heard. */
  readonly summary: string;
  /**
   * Why it works: in plain words, and in music theory terms for the theory view. Notes and chords are
   * named with key-relative placeholders, `{5}` or `{vi}` (see explanation.ts).
   */
  readonly why: { readonly plain: string; readonly theory: string };
  /** Ideas for freestyling over it on the omnichord. */
  readonly tips: readonly string[];
}

/**
 * Whether lyrics may be shown. Only public-domain songs carry lyrics; for any other song the
 * library holds just the facts (title, artist, key) and a chord chart, never lyrics or melody.
 */
export type Rights = 'public-domain' | 'copyrighted';

export interface SongLine {
  /** Chord symbol chart (see chart.ts). */
  readonly chords: string;
  /** Words sung over this line; only allowed for public-domain songs. */
  readonly lyric?: string;
}

export interface SongSection {
  readonly name: string;
  readonly lines: readonly SongLine[];
}

export interface Song {
  readonly id: string;
  readonly title: string;
  /** Performer or writer; "Traditional" for folk songs with no known author. */
  readonly artist: string;
  readonly year?: number;
  /** Key of the chart, as a chord symbol of the tonic: "G" or "Em". */
  readonly key: string;
  readonly feel: Feel;
  readonly rights: Rights;
  /** Id of the progression it is built on, if it is one from the library. */
  readonly progression?: string;
  /**
   * How the chart was simplified for the omnichord, or anything else worth knowing. Chord names go in
   * braces, `{E/G#}`, so they move with the key (see explanation.ts).
   */
  readonly note?: string;
  readonly sections: readonly SongSection[];
}

export type PieceKind = 'progression' | 'song';

/** A line of a chart, parsed. */
export interface PieceLine {
  readonly steps: readonly ChartStep[];
  readonly lyric?: string;
}

/** A progression or a song, parsed and in a chosen key, ready to show and to guide play. */
export interface Piece {
  readonly kind: PieceKind;
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  /** Tonic pitch class of the key the piece is in now. */
  readonly tonic: number;
  readonly minor: boolean;
  /** How chord names are spelled in this key. */
  readonly spelling: Spelling;
  /** Semitones from the library's key. */
  readonly shift: number;
  readonly feel: Feel;
  readonly sections: readonly { readonly name: string; readonly lines: readonly PieceLine[] }[];
}

export { PROGRESSIONS, SONGS };

export function findProgression(id: string): Progression | undefined {
  return PROGRESSIONS.find((p) => p.id === id);
}

export function findSong(id: string): Song | undefined {
  return SONGS.find((s) => s.id === id);
}

/** Songs in the library built on a progression. */
export function songsUsing(progressionId: string): Song[] {
  return SONGS.filter((s) => s.progression === progressionId);
}

function keyOf(symbol: string): { tonic: number; minor: boolean } {
  const chord = parseChordSymbol(symbol);
  return { tonic: chord.pitchClass, minor: chord.quality === 'minor' };
}

/** A progression in its own key moved by `shift` semitones. */
export function progressionPiece(p: Progression, shift = 0): Piece {
  const key = keyOf(p.key);
  const tonic = pitchClass(key.tonic + shift);
  return {
    kind: 'progression',
    id: p.id,
    title: p.name,
    subtitle: p.nickname,
    tonic,
    minor: key.minor,
    spelling: keySpelling(tonic, key.minor),
    shift: pitchClass(shift),
    feel: p.feel,
    sections: [{ name: 'Progression', lines: [{ steps: parseNumeralChart(p.chart, tonic) }] }],
  };
}

/** A song in its chart key moved by `shift` semitones. */
export function songPiece(song: Song, shift = 0): Piece {
  const key = keyOf(song.key);
  const tonic = pitchClass(key.tonic + shift);
  return {
    kind: 'song',
    id: song.id,
    title: song.title,
    subtitle: song.year ? `${song.artist}, ${song.year}` : song.artist,
    tonic,
    minor: key.minor,
    spelling: keySpelling(tonic, key.minor),
    shift: pitchClass(shift),
    feel: song.feel,
    sections: song.sections.map((section) => ({
      name: section.name,
      lines: section.lines.map((line) => ({
        steps: parseSymbolChart(line.chords).map((s) => ({ ...s, chord: shiftChord(s.chord, shift) })),
        ...(line.lyric === undefined ? {} : { lyric: line.lyric }),
      })),
    })),
  };
}

export function findPiece(kind: PieceKind, id: string, shift = 0): Piece | undefined {
  if (kind === 'progression') {
    const p = findProgression(id);
    return p && progressionPiece(p, shift);
  }
  const s = findSong(id);
  return s && songPiece(s, shift);
}

/** Every step of a piece in order, across sections and lines. */
export function pieceSteps(piece: Piece): ChartStep[] {
  return piece.sections.flatMap((section) => section.lines.flatMap((line) => line.steps));
}
