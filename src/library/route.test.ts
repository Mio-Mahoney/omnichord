import { describe, expect, it } from 'vitest';
import { learnHref, parseLearnRoute, pieceHref } from './route';

describe('parseLearnRoute', () => {
  it('ignores the other pages', () => {
    expect(parseLearnRoute('')).toBeNull();
    expect(parseLearnRoute('#/')).toBeNull();
    expect(parseLearnRoute('#/info')).toBeNull();
  });

  it('opens on the basics', () => {
    expect(parseLearnRoute('#/learn')).toEqual({ tab: 'basics' });
    expect(parseLearnRoute('#/learn/whatever')).toEqual({ tab: 'basics' });
  });

  it('reads tabs and pieces', () => {
    expect(parseLearnRoute('#/learn/songs')).toEqual({ tab: 'songs' });
    expect(parseLearnRoute('#/learn/songs/stand-by-me')).toEqual({
      tab: 'songs',
      piece: { kind: 'song', id: 'stand-by-me' },
    });
    expect(parseLearnRoute('#/learn/progressions/pop')).toEqual({
      tab: 'progressions',
      piece: { kind: 'progression', id: 'pop' },
    });
    expect(parseLearnRoute('#/learn/basics/pop')).toEqual({ tab: 'basics' });
  });

  it('round-trips links', () => {
    expect(parseLearnRoute(pieceHref('song', 'let-it-be'))).toEqual({
      tab: 'songs',
      piece: { kind: 'song', id: 'let-it-be' },
    });
    expect(parseLearnRoute(learnHref('progressions'))).toEqual({ tab: 'progressions' });
  });
});
