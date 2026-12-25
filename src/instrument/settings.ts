// Settings survive reloads in local storage. Anything missing or invalid falls back to the default,
// so older or hand-edited data can never break the instrument.

import { RHYTHMS } from '../audio/rhythm';
import { CHORD_VOICES, HARP_VOICES } from '../audio/synthVoices';
import { DEFAULT_SETTINGS, TEMPO_RANGE, TRANSPOSE_RANGE, type Settings } from './Instrument';

const KEY = 'online-omnichord:settings:v1';

function defaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadSettings(storage: Storage | undefined = defaultStorage()): Settings {
  try {
    const raw = storage?.getItem(KEY);
    return raw ? parseSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage full or disabled (private mode): settings just are not remembered.
  }
}

export function parseSettings(value: unknown): Settings {
  const v = isRecord(value) ? value : {};
  const volumes = isRecord(v.volumes) ? v.volumes : {};
  const d = DEFAULT_SETTINGS;
  return {
    volumes: {
      chord: unit(volumes.chord, d.volumes.chord),
      harp: unit(volumes.harp, d.volumes.harp),
      rhythm: unit(volumes.rhythm, d.volumes.rhythm),
    },
    sustain: unit(v.sustain, d.sustain),
    memory: typeof v.memory === 'boolean' ? v.memory : d.memory,
    rhythmIndex:
      Number.isInteger(v.rhythmIndex) &&
      (v.rhythmIndex as number) >= 0 &&
      (v.rhythmIndex as number) < RHYTHMS.length
        ? (v.rhythmIndex as number)
        : d.rhythmIndex,
    tempo:
      typeof v.tempo === 'number' && v.tempo >= TEMPO_RANGE.min && v.tempo <= TEMPO_RANGE.max
        ? Math.round(v.tempo)
        : d.tempo,
    accompaniment: typeof v.accompaniment === 'boolean' ? v.accompaniment : d.accompaniment,
    syncStart: typeof v.syncStart === 'boolean' ? v.syncStart : d.syncStart,
    vibrato: unit(v.vibrato, d.vibrato),
    vibratoSpeed: unit(v.vibratoSpeed, d.vibratoSpeed),
    tone: unit(v.tone, d.tone),
    chordVoice: oneOf(CHORD_VOICES, v.chordVoice, d.chordVoice),
    harpVoice: oneOf(HARP_VOICES, v.harpVoice, d.harpVoice),
    trackpad: typeof v.trackpad === 'boolean' ? v.trackpad : d.trackpad,
    transpose:
      Number.isInteger(v.transpose) &&
      (v.transpose as number) >= TRANSPOSE_RANGE.min &&
      (v.transpose as number) <= TRANSPOSE_RANGE.max
        ? (v.transpose as number)
        : d.transpose,
  };
}

function unit(value: unknown, fallback: number): number {
  return typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback;
}

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return options.find((o) => o === value) ?? fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
