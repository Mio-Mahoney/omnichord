import { describe, expect, it } from 'vitest';
import {
  chartBars,
  fitTranspose,
  guideSteps,
  keySpelling,
  parseChordSymbol,
  parseNumeral,
  parseNumeralChart,
  parseSymbolChart,
  parseToken,
  soundingName,
  toButtonChord,
  toSoundingChord,
} from './chart';

describe('parseChordSymbol', () => {
  it.each([
    ['C', 0, 'major'],
    ['F#m', 6, 'minor'],
    ['Bb7', 10, 'seventh'],
    ['E♭maj7', 3, 'major7'],
    ['C♯m7', 1, 'minor7'],
    ['Bdim', 11, 'diminished'],
    ['Gaug', 7, 'augmented'],
    ['Cb', 11, 'major'],
  ] as const)('%s', (symbol, pc, quality) => {
    expect(parseChordSymbol(symbol)).toEqual({ pitchClass: pc, quality });
  });

  it.each(['H', 'Csus4', 'Cm7b5', 'c', 'C/E', ''])('rejects %s', (symbol) => {
    expect(() => parseChordSymbol(symbol)).toThrow();
  });
});

describe('parseNumeral', () => {
  it.each([
    ['I', 0, 'major'],
    ['vi', 9, 'minor'],
    ['V7', 7, 'seventh'],
    ['ii7', 2, 'minor7'],
    ['Imaj7', 0, 'major7'],
    ['vii°', 11, 'diminished'],
    ['viidim', 11, 'diminished'],
    ['III+', 4, 'augmented'],
    ['bVII', 10, 'major'],
    ['bIII', 3, 'major'],
    ['#iv', 6, 'minor'],
  ] as const)('%s in C', (numeral, pc, quality) => {
    expect(parseNumeral(numeral, 0)).toEqual({ pitchClass: pc, quality });
  });

  it('counts from the tonic', () => {
    expect(parseNumeral('IV', 7)).toEqual({ pitchClass: 0, quality: 'major' });
  });

  it.each(['VIII', 'Vsus', 'vmaj7', 'x'])('rejects %s', (numeral) => {
    expect(() => parseNumeral(numeral, 0)).toThrow();
  });
});

describe('parseToken', () => {
  it('reads lengths in bars', () => {
    expect(parseToken('G')).toEqual({ chord: 'G', bars: 1 });
    expect(parseToken('G*2')).toEqual({ chord: 'G', bars: 2 });
    expect(parseToken('D*1/2')).toEqual({ chord: 'D', bars: 0.5 });
    expect(parseToken('vii°*3/2')).toEqual({ chord: 'vii°', bars: 1.5 });
  });

  it('rejects zero lengths', () => {
    expect(() => parseToken('G*0')).toThrow();
  });
});

describe('charts', () => {
  it('ignore bar lines and extra spaces', () => {
    const steps = parseSymbolChart(' C  | G*2 |  Am ');
    expect(steps.map((s) => soundingName(s.chord))).toEqual(['C', 'G', 'Am']);
    expect(chartBars(steps)).toBe(4);
  });

  it('spell chords for their key', () => {
    const gSharpMinor = { pitchClass: 8, quality: 'minor' } as const;
    expect(soundingName(gSharpMinor, keySpelling(11, false))).toBe('G♯m'); // B major
    expect(soundingName(gSharpMinor, keySpelling(3, false))).toBe('A♭m'); // E♭ major
    expect(soundingName(gSharpMinor)).toBe('A♭m');
    expect(keySpelling(4, true)).toBe('sharps'); // E minor, like G major
    expect(keySpelling(7, true)).toBe('flats'); // G minor, like B♭ major
    expect(keySpelling(9, true)).toBe('usual'); // A minor, like C major
  });

  it('put numerals in a key', () => {
    expect(parseNumeralChart('I IV V', 2).map((s) => soundingName(s.chord))).toEqual(['D', 'G', 'A']);
  });

  it('merge repeated chords into one guide step', () => {
    const steps = parseSymbolChart('C C*2 G C Am7 Am7');
    expect(guideSteps(steps)).toEqual([
      { chord: { pitchClass: 0, quality: 'major' }, firstToken: 0 },
      { chord: { pitchClass: 7, quality: 'major' }, firstToken: 2 },
      { chord: { pitchClass: 0, quality: 'major' }, firstToken: 3 },
      { chord: { pitchClass: 9, quality: 'minor7' }, firstToken: 4 },
    ]);
  });
});

describe('fitTranspose', () => {
  const chords = (chart: string) => parseSymbolChart(chart).map((s) => s.chord);

  it('needs no transpose when every root is a button column', () => {
    expect(fitTranspose(chords('C G Am F'))).toBe(0);
  });

  it('finds the smallest shift otherwise', () => {
    // B F# G#m E: F# and G# are not columns; up a semitone they are Bb F Gm Eb.
    expect(fitTranspose(chords('B F# G#m E'))).toBe(1);
  });

  it('keeps the preferred transpose when it fits', () => {
    expect(fitTranspose(chords('C G'), 2)).toBe(2);
    expect(fitTranspose(chords('C G Am F'), 3)).toBe(0); // A would need an F♯ column
  });

  it('gives up when the roots span more than nine fifths', () => {
    // Ten roots in a row of fifths.
    expect(fitTranspose(chords('Eb Bb F C G D A E B F#'))).toBeNull();
  });
});

describe('button mapping', () => {
  it('finds the column that sounds a chord at a transpose, and back', () => {
    const fSharpMinor = { pitchClass: 6, quality: 'minor' } as const;
    expect(toButtonChord(fSharpMinor, 0)).toBeNull();
    expect(toButtonChord(fSharpMinor, 2)).toEqual({ root: 'E', quality: 'minor' });
    expect(toSoundingChord({ root: 'E', quality: 'minor' }, 2)).toEqual(fSharpMinor);
  });
});
