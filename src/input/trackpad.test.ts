import { describe, expect, it } from 'vitest';
import { FULL_SWEEP_PX, expressionNudge, wheelPixels } from './trackpad';

describe('wheelPixels', () => {
  it('converts lines and pages to pixels', () => {
    expect(wheelPixels({ deltaX: 2, deltaY: -3, deltaMode: 0 }, 800)).toEqual({ x: 2, y: -3 });
    expect(wheelPixels({ deltaX: 0, deltaY: 3, deltaMode: 1 }, 800)).toEqual({ x: 0, y: 48 });
    expect(wheelPixels({ deltaX: 0, deltaY: 1, deltaMode: 2 }, 800)).toEqual({ x: 0, y: 800 });
  });
});

describe('expressionNudge', () => {
  it('maps fingers up (natural scrolling, positive deltaY) to more vibrato', () => {
    expect(expressionNudge(0, 60)).toEqual({ vibrato: 60 / FULL_SWEEP_PX, tone: 0 });
    expect(expressionNudge(0, -FULL_SWEEP_PX).vibrato).toBe(-1);
  });

  it('maps fingers right (negative deltaX) to a brighter tone', () => {
    expect(expressionNudge(-30, 0)).toEqual({ vibrato: 0, tone: 30 / FULL_SWEEP_PX });
  });

  it('keeps a mostly vertical or horizontal gesture on its own axis', () => {
    expect(expressionNudge(5, 40).tone).toBe(0);
    expect(expressionNudge(-40, 6).vibrato).toBe(0);
  });

  it('moves both for a diagonal gesture', () => {
    const n = expressionNudge(-30, 30);
    expect(n.vibrato).toBeGreaterThan(0);
    expect(n.tone).toBeGreaterThan(0);
  });
});
