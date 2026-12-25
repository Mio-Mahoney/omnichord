import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSettings, saveSettings } from '../instrument/settings';
import { DEFAULT_SETTINGS } from '../instrument/Instrument';
import { explainInKey } from '../library/explanation';
import { PROGRESSIONS, SONGS, progressionPiece, songPiece } from '../library/library';
import { App } from './App';
import { progressionCopy } from './progressions.pt-BR';
import { portuguese } from './pt-BR';

// Open instructions directly, without starting an audio engine in jsdom.
vi.mock('./context', () => ({
  useServices: () => ({}),
  stopAll: vi.fn(),
  usePwaState: () => ({ offlineReady: false }),
}));

describe('language settings', () => {
  let root: Root;
  const mount = () => {
    root = createRoot(document.body.appendChild(document.createElement('div')));
    act(() => {
      root.render(<App />);
    });
  };
  const select = () => document.querySelector('select') as HTMLSelectElement;
  const choose = (value: string) => {
    act(() => {
      select().value = value;
      select().dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  beforeEach(() => {
    window.history.replaceState(null, '', '#/info');
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(() => {
    act(() => {
      root.unmount();
    });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('switches the page and accessibility language, remembers it and switches back', () => {
    mount();
    expect(select().value).toBe('en');
    expect(select().labels[0]?.textContent).toContain('Language');
    choose('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(document.title).toContain('instruções');
    expect(document.querySelector('h1')?.textContent).toBe('Como tocar');
    expect(select().labels[0]?.textContent).toContain('Idioma');
    act(() => {
      root.unmount();
    });
    mount();
    expect(select().value).toBe('pt-BR');
    choose('en');
    expect(document.querySelector('h1')?.textContent).toBe('How to play');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem('online-omnichord:language:v1')).toBe('en');
  });

  it('falls back to English for an unsupported saved language', () => {
    localStorage.setItem('online-omnichord:language:v1', 'invalid');
    mount();
    expect(select().value).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('keeps working in memory if the browser denies storage access', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
    mount();
    choose('pt-BR');
    expect(document.documentElement.lang).toBe('pt-BR');
    expect(select().value).toBe('pt-BR');
  });
});

it('translates all lesson explanations and resolves their placeholders in every key', () => {
  for (const progression of PROGRESSIONS) {
    const copy = progressionCopy(progression);
    expect(copy.nickname, progression.id).not.toBe(progression.nickname);
    expect(copy.tips).toHaveLength(progression.tips.length);
    for (const text of [copy.summary, copy.why.plain, copy.why.theory, ...copy.tips]) {
      for (let shift = 0; shift < 12; shift++) {
        expect(explainInKey(text, progressionPiece(progression, shift))).not.toMatch(/[{}]/);
      }
    }
  }
  for (const song of SONGS) {
    for (const section of song.sections) expect(portuguese(section.name)).not.toBe(section.name);
    if (!song.note) continue;
    const note = portuguese(song.note);
    expect(note, song.id).not.toBe(song.note);
    for (let shift = 0; shift < 12; shift++) {
      expect(explainInKey(note, songPiece(song, shift))).not.toMatch(/[{}]/);
    }
  }
});
