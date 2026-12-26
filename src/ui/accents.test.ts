import { beforeEach, describe, expect, it } from 'vitest';
import { ACCENTS, applyAccent, pickAccent } from './accents';
import css from '../styles.css?raw';

/** The hex colour of a custom property in the stylesheet's :root. */
function token(name: string): string {
  const value = new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(css)?.[1];
  if (!value) throw new Error(`--${name} is not a six-digit hex colour`);
  return value;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('accents', () => {
  // WCAG AA for normal text.
  it.each(Object.entries(ACCENTS))('%s is readable on the case, the page and under white', (_, accent) => {
    for (const surface of [token('case-light'), token('case-dark'), token('backdrop'), '#ffffff']) {
      expect(contrast(accent, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the fixed colours readable too', () => {
    expect(contrast(token('ink-soft'), token('case-dark'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('ink-soft'), token('panel-inset'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('plate-ink'), token('plate'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('display-dim'), token('display-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('offline'), token('backdrop'))).toBeGreaterThanOrEqual(4.5);
    // Focus rings are not text: 3:1.
    expect(contrast(token('focus-ring'), token('case-dark'))).toBeGreaterThanOrEqual(3);
  });

  it('never repeats the last accent', () => {
    for (const last of Object.keys(ACCENTS)) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.999]) expect(pickAccent(last, () => r)).not.toBe(last);
    }
  });

  it('accepts a first visit and an unknown stored value', () => {
    expect(ACCENTS).toHaveProperty(pickAccent(null));
    expect(ACCENTS).toHaveProperty(pickAccent('mauve'));
  });
});

describe('applyAccent', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('sets a different accent on each visit', () => {
    applyAccent();
    const first = document.documentElement.style.getPropertyValue('--trim');
    applyAccent();
    const second = document.documentElement.style.getPropertyValue('--trim');
    expect(Object.values(ACCENTS)).toContain(first);
    expect(Object.values(ACCENTS)).toContain(second);
    expect(second).not.toBe(first);
  });
});
