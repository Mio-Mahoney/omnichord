import { describe, expect, it } from 'vitest';
import { hasMoreBelow } from './useScrollHint';

describe('hasMoreBelow', () => {
  it('is false when everything fits', () => {
    expect(hasMoreBelow({ scrollTop: 0, clientHeight: 600, scrollHeight: 600 })).toBe(false);
  });

  it('is true while content is hidden below', () => {
    expect(hasMoreBelow({ scrollTop: 0, clientHeight: 500, scrollHeight: 667 })).toBe(true);
    expect(hasMoreBelow({ scrollTop: 100, clientHeight: 500, scrollHeight: 667 })).toBe(true);
  });

  it('is false once scrolled to the end, subpixel leftovers included', () => {
    expect(hasMoreBelow({ scrollTop: 167, clientHeight: 500, scrollHeight: 667 })).toBe(false);
    expect(hasMoreBelow({ scrollTop: 165.5, clientHeight: 500, scrollHeight: 667 })).toBe(false);
  });
});
