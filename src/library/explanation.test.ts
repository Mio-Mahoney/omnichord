import { describe, expect, it } from 'vitest';
import { explainInKey, scaleNote } from './explanation';
import { PROGRESSIONS, progressionPiece } from './library';

const C = { tonic: 0, minor: false, shift: 0 };
const G = { tonic: 7, minor: false, shift: 7 };
const E_FLAT = { tonic: 3, minor: false, shift: 3 };

describe('scaleNote', () => {
  it('names the degrees of a major scale by letter', () => {
    const scale = (tonic: number) =>
      ['1', '2', '3', '4', '5', '6', '7'].map((d) => scaleNote(d, tonic, false));
    expect(scale(0)).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(scale(7)).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F♯']);
    expect(scale(3)).toEqual(['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D']);
    expect(scale(6)).toEqual(['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
  });

  it('lowers and raises degrees, in minor keys too', () => {
    expect(scaleNote('b6', 7, false)).toBe('E♭');
    expect(scaleNote('#4', 0, false)).toBe('F♯');
    // A minor: the natural 7th is G, the leading tone G♯.
    expect(['1', 'b7', 'b6', '5', '7'].map((d) => scaleNote(d, 9, true))).toEqual(['A', 'G', 'F', 'E', 'G♯']);
    expect(scaleNote('b7', 4, true)).toBe('D'); // E minor
  });

  it('rejects anything else', () => {
    expect(() => scaleNote('8', 0, false)).toThrow();
    expect(() => scaleNote('x', 0, false)).toThrow();
  });
});

describe('explainInKey', () => {
  it('fills notes and chords for the key', () => {
    const text = '{vi} and {IV} share {6} and {1}; {V7} leans home.';
    expect(explainInKey(text, C)).toBe('Am and F share A and C; G7 leans home.');
    expect(explainInKey(text, G)).toBe('Em and C share E and G; D7 leans home.');
    expect(explainInKey(text, E_FLAT)).toBe('Cm and A♭ share C and E♭; B♭7 leans home.');
  });

  it('moves chord symbols written in the chart key, whatever their type', () => {
    const text = '{E/G#} is played as plain {E}, {Am7b5} as {Adim}.';
    expect(explainInKey(text, { tonic: 4, minor: false, shift: 0 })).toBe(
      'E/G♯ is played as plain E, Am7b5 as Adim.',
    );
    expect(explainInKey(text, { tonic: 7, minor: false, shift: 3 })).toBe(
      'G/B is played as plain G, Cm7b5 as Cdim.',
    );
  });

  it('leaves copy without placeholders alone and rejects unreadable ones', () => {
    expect(explainInKey('I, IV and V are neighbours.', G)).toBe('I, IV and V are neighbours.');
    expect(() => explainInKey('{nonsense}', C)).toThrow();
  });
});

describe('the corrected lessons', () => {
  const why = (id: string, mode: 'plain' | 'theory', shift = 0) => {
    const p = PROGRESSIONS.find((x) => x.id === id);
    if (!p) throw new Error('missing');
    const { tonic, minor } = progressionPiece(p, shift);
    return explainInKey(p.why[mode], { tonic, minor, shift });
  };

  it('name the notes two chords really share', () => {
    expect(why('pop', 'plain')).toContain('Am and F have two notes in common (A and C)');
    expect(why('pop', 'plain', 7)).toContain('Em and C have two notes in common (E and G)');
    expect(why('canon', 'plain')).toContain('(D and A, Bm and F♯m, G and D)');
  });

  it('follow the key in the theory view', () => {
    expect(why('pop', 'theory', 7)).toContain('the roots G-D-E-C');
    expect(why('ii-v-i', 'theory')).toContain('(C to B, F to E)');
    expect(why('ii-v-i', 'theory', 10)).toContain('(B♭ to A, E♭ to D)');
    expect(why('andalusian', 'theory')).toContain('(A-G-F-E)');
    expect(why('andalusian', 'theory')).toContain('its G♯ leading tone resolves up to A');
    expect(why('turnaround', 'theory', 2)).toContain('(B-E-A-D)');
  });
});
