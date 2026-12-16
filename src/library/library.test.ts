import { explainInKey } from './explanation';
import { describe, expect, it } from 'vitest';
import { RHYTHMS } from '../audio/rhythm';
import { TEMPO_RANGE } from '../instrument/Instrument';
import { fitTranspose, soundingName, toButtonChord } from './chart';
import {
  PROGRESSIONS,
  SONGS,
  findPiece,
  pieceSteps,
  progressionPiece,
  songPiece,
  songsUsing,
  type Feel,
  type Piece,
} from './library';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function checkFeel(feel: Feel) {
  expect(RHYTHMS.map((r) => r.id)).toContain(feel.rhythm);
  expect(feel.tempo).toBeGreaterThanOrEqual(TEMPO_RANGE.min);
  expect(feel.tempo).toBeLessThanOrEqual(TEMPO_RANGE.max);
}

/** Every chord of the piece is on a button at the transpose it fits with. */
function checkPlayable(piece: Piece) {
  const chords = pieceSteps(piece).map((s) => s.chord);
  expect(chords.length).toBeGreaterThan(0);
  const transpose = fitTranspose(chords);
  expect(transpose, `${piece.id} does not fit the buttons`).not.toBeNull();
  for (const chord of chords) expect(toButtonChord(chord, transpose ?? 0)).not.toBeNull();
}

describe('progressions', () => {
  it('have unique, link-safe ids', () => {
    const ids = PROGRESSIONS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(ID);
  });

  it.each(PROGRESSIONS.map((p) => [p.id, p] as const))(
    '%s parses, fits the buttons in every key, and has tips',
    (_, p) => {
      checkFeel(p.feel);
      expect(p.tips.length).toBeGreaterThan(0);
      for (let shift = 0; shift < 12; shift++) checkPlayable(progressionPiece(p, shift));
    },
  );

  it.each(PROGRESSIONS.map((p) => [p.id, p] as const))('%s is explained in every key', (_, p) => {
    for (let shift = 0; shift < 12; shift++) {
      const { tonic, minor } = progressionPiece(p, shift);
      for (const text of [p.summary, p.why.plain, p.why.theory, ...p.tips])
        expect(explainInKey(text, { tonic, minor, shift })).not.toMatch(/[{}]/);
    }
  });

  it('spells the pop progression in C and in A', () => {
    const pop = PROGRESSIONS.find((p) => p.id === 'pop');
    if (!pop) throw new Error('missing');
    expect(pieceSteps(progressionPiece(pop)).map((s) => soundingName(s.chord))).toEqual([
      'C',
      'G',
      'Am',
      'F',
    ]);
    const inA = progressionPiece(pop, 9);
    expect(pieceSteps(inA).map((s) => soundingName(s.chord, inA.spelling))).toEqual(['A', 'E', 'F♯m', 'D']);
  });

  it('resolves flat degrees in minor keys', () => {
    const p = PROGRESSIONS.find((x) => x.id === 'andalusian');
    if (!p) throw new Error('missing');
    expect(pieceSteps(progressionPiece(p)).map((s) => soundingName(s.chord))).toEqual(['Am', 'G', 'F', 'E']);
  });
});

describe('songs', () => {
  it('have unique, link-safe ids', () => {
    const ids = SONGS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(ID);
  });

  it.each(SONGS.map((s) => [s.id, s] as const))('%s parses and fits the buttons in every key', (_, song) => {
    checkFeel(song.feel);
    for (let shift = 0; shift < 12; shift++) checkPlayable(songPiece(song, shift));
  });

  it('have notes that read in every key', () => {
    for (const song of SONGS) {
      if (song.note === undefined) continue;
      for (let shift = 0; shift < 12; shift++) {
        const { tonic, minor } = songPiece(song, shift);
        expect(explainInKey(song.note, { tonic, minor, shift }), song.id).not.toMatch(/[{}]/);
      }
    }
  });

  it('only carry lyrics when in the public domain', () => {
    for (const song of SONGS) {
      const hasLyrics = song.sections.some((s) => s.lines.some((l) => l.lyric !== undefined));
      if (song.rights !== 'public-domain') expect(hasLyrics, song.id).toBe(false);
    }
  });

  it('link only to progressions that exist', () => {
    const ids = new Set(PROGRESSIONS.map((p) => p.id));
    for (const song of SONGS) if (song.progression) expect(ids, song.id).toContain(song.progression);
  });

  it('are found from their progression', () => {
    expect(songsUsing('pop').map((s) => s.id)).toContain('let-it-be');
  });

  it("move to another key with the chart's chords", () => {
    const piece = findPiece('song', 'stand-by-me', -2);
    if (!piece) throw new Error('missing');
    expect(pieceSteps(piece).map((s) => soundingName(s.chord))).toEqual(['G', 'Em', 'C', 'D', 'G']);
  });
});

describe('findPiece', () => {
  it('returns undefined for unknown ids', () => {
    expect(findPiece('song', 'nope')).toBeUndefined();
    expect(findPiece('progression', 'nope')).toBeUndefined();
  });
});
