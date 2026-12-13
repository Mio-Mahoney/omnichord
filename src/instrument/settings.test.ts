import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './Instrument';
import { loadSettings, parseSettings, saveSettings } from './settings';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem'> {
  private readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

describe('settings', () => {
  it('round-trips through storage', () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const settings = {
      ...DEFAULT_SETTINGS,
      tempo: 140,
      memory: false,
      vibrato: 0.4,
      tone: 0.2,
      chordVoice: 'strings' as const,
      harpVoice: 'bell' as const,
      trackpad: false,
      transpose: -3,
      volumes: { chord: 0.1, harp: 0.2, rhythm: 0.3 },
    };
    saveSettings(settings, storage);
    expect(loadSettings(storage)).toEqual(settings);
  });

  it('falls back to defaults for missing, invalid or corrupt data', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ tempo: 9999, sustain: -1, rhythmIndex: 42, memory: 'yes' })).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(
      parseSettings({ vibrato: 2, tone: -1, chordVoice: 'kazoo', harpVoice: 3, trackpad: 'on' }),
    ).toEqual(DEFAULT_SETTINGS);
    for (const transpose of [7, -7, 1.5, '2', null])
      expect(parseSettings({ transpose })).toEqual(DEFAULT_SETTINGS);
    const storage = new MemoryStorage() as unknown as Storage;
    storage.setItem('online-omnichord:settings:v1', '{not json');
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid fields and repairs the rest', () => {
    expect(parseSettings({ volumes: { harp: 0.5, chord: 7 } }).volumes).toEqual({
      ...DEFAULT_SETTINGS.volumes,
      harp: 0.5,
    });
  });
});
