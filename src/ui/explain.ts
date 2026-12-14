// How the Learn library explains chords: in plain words (the default) or in music theory terms. The
// choice is remembered in local storage.

import { useState } from 'react';
import type { SoundingChord } from '../library/chart';
import { ROLE_PLAIN, ROLE_THEORY, type Role } from '../library/harmony';

export type Explain = 'plain' | 'theory';

const EXPLAIN_KEY = 'online-omnichord:learn-explain:v1';

function storage(): Storage | undefined {
  return typeof localStorage === 'undefined' ? undefined : localStorage;
}

function loadExplain(): Explain {
  try {
    return storage()?.getItem(EXPLAIN_KEY) === 'theory' ? 'theory' : 'plain';
  } catch {
    return 'plain';
  }
}

export function useExplain(): [Explain, (mode: Explain) => void] {
  const [mode, setMode] = useState<Explain>(loadExplain);
  return [
    mode,
    (next) => {
      setMode(next);
      try {
        storage()?.setItem(EXPLAIN_KEY, next);
      } catch {
        // Private browsing: the choice lasts until reload.
      }
    },
  ];
}

export function chordId(chord: SoundingChord): string {
  return `${chord.pitchClass}:${chord.quality}`;
}

export function roleLabel(role: Role, mode: Explain): string {
  return (mode === 'plain' ? ROLE_PLAIN : ROLE_THEORY)[role];
}
