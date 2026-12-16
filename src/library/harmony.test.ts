import { describe, expect, it } from 'vitest';
import { keySpelling, parseChordSymbol, parseToken, type Spelling } from './chart';
import { analyse, chordTones, isBlues, numeral } from './harmony';
import { PROGRESSIONS, progressionPiece, pieceSteps } from './library';

const C = 0;
const chord = (symbol: string) => parseChordSymbol(symbol);

describe('numeral', () => {
  it('names the chords of C major', () => {
    expect(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'].map((s) => numeral(chord(s), C))).toEqual([
      'I',
      'ii',
      'iii',
      'IV',
      'V',
      'vi',
      'vii°',
    ]);
  });

  it('marks sevenths and chords from outside the scale', () => {
    expect(numeral(chord('G7'), C)).toBe('V7');
    expect(numeral(chord('Dm7'), C)).toBe('ii7');
    expect(numeral(chord('Cmaj7'), C)).toBe('Imaj7');
    expect(numeral(chord('Bb'), C)).toBe('♭VII');
    expect(numeral(chord('Caug'), C)).toBe('I+');
  });

  it('gives back the numerals every progression is written in, in every key', () => {
    for (const p of PROGRESSIONS) {
      const written = p.chart
        .split(/\s+/)
        .filter((t) => t !== '' && t !== '|')
        .map((t) => parseToken(t).chord.replace(/^b/, '♭').replace(/dim$/, '°'));
      for (let shift = 0; shift < 12; shift++) {
        const piece = progressionPiece(p, shift);
        expect(pieceSteps(piece).map((s) => numeral(s.chord, piece.tonic))).toEqual(written);
      }
    }
  });
});

describe('analyse', () => {
  it('gives the three main chords of a major key their roles', () => {
    expect(analyse(chord('C'), C, false)).toMatchObject({ role: 'home', inKey: true, degree: 'tonic' });
    expect(analyse(chord('F'), C, false)).toMatchObject({ role: 'away', degree: 'subdominant' });
    expect(analyse(chord('G7'), C, false)).toMatchObject({ role: 'tension', degree: 'dominant' });
    expect(analyse(chord('Am'), C, false)).toMatchObject({ role: 'home', degree: 'submediant' });
  });

  it('explains chords from outside the key', () => {
    // I-bVII-IV: the bVII comes from C minor.
    expect(analyse(chord('Bb'), C, false)).toMatchObject({
      role: 'colour',
      inKey: false,
      degree: 'borrowed from the minor key',
    });
    // I-III-IV-iv in G: B major leads to E minor, the vi.
    expect(analyse(chord('B'), 7, false)).toMatchObject({ numeral: 'III', degree: 'V of vi' });
    expect(analyse(chord('Cm'), 7, false)).toMatchObject({
      numeral: 'iv',
      degree: 'borrowed from the minor key',
    });
  });

  it('hears I7 as home in the blues and as the V7 of IV anywhere else', () => {
    const blues = ['A7', 'D7', 'E7'].map(chord);
    expect(isBlues(blues, 9)).toBe(true);
    expect(analyse(chord('A7'), 9, false, true)).toMatchObject({ role: 'home', inKey: true });
    // Amazing Grace: G G7 C.
    expect(isBlues(['G', 'G7', 'C', 'D'].map(chord), 7)).toBe(false);
    expect(analyse(chord('G7'), 7, false)).toMatchObject({ role: 'colour', degree: 'V7 of IV' });
  });

  it('reads minor keys from their own tonic', () => {
    const A = 9;
    expect(analyse(chord('Am'), A, true)).toMatchObject({ numeral: 'i', role: 'home' });
    expect(analyse(chord('G'), A, true)).toMatchObject({ numeral: '♭VII', inKey: true });
    expect(analyse(chord('F'), A, true)).toMatchObject({ numeral: '♭VI', role: 'away' });
    expect(analyse(chord('E'), A, true)).toMatchObject({ numeral: 'V', role: 'tension' });
  });
});

describe('chordTones', () => {
  const names = (symbol: string, spelling?: Spelling) =>
    chordTones(chord(symbol), spelling).map((t) => t.name);

  it('spells each chord by letter', () => {
    expect(names('C')).toEqual(['C', 'E', 'G']);
    expect(names('E', keySpelling(4, false))).toEqual(['E', 'G♯', 'B']);
    expect(names('Ebm7', keySpelling(1, false))).toEqual(['E♭', 'G♭', 'B♭', 'D♭']);
    expect(names('Bdim')).toEqual(['B', 'D', 'F']);
    expect(names('Caug')).toEqual(['C', 'E', 'G♯']);
    expect(names('F#m', keySpelling(9, false))).toEqual(['F♯', 'A', 'C♯']);
  });

  it('names each tone plainly and as an interval', () => {
    expect(chordTones(chord('G7')).map((t) => [t.plain, t.interval])).toEqual([
      ['root', 'root'],
      ['3rd', 'major 3rd'],
      ['5th', 'perfect 5th'],
      ['7th', 'minor 7th'],
    ]);
  });
});
