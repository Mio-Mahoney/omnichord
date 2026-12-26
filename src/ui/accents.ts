/**
 * The colour of the instrument's lines, wordmark, grille, sliders and selected rhythm. One is picked
 * on every visit; the cream case and grey page never change. Amber stays reserved for what sounds.
 * accents.test.ts checks each one against the surfaces it is drawn on.
 */
export const ACCENTS = {
  navy: '#2b3f73',
  teal: '#17595a',
  burgundy: '#7d2338',
  plum: '#5b3270',
  forest: '#2f5a34',
} as const;

export type AccentName = keyof typeof ACCENTS;

const NAMES = Object.keys(ACCENTS) as AccentName[];
const LAST_KEY = 'online-omnichord:accent:v1';

/** A random accent other than `last`, so a reload always shows a change. */
export function pickAccent(last: string | null, random: () => number = Math.random): AccentName {
  const choices = NAMES.filter((name) => name !== last);
  return choices[Math.floor(random() * choices.length)] ?? 'navy';
}

/** Picks this visit's accent and sets it on the page as `--trim`. */
export function applyAccent(): void {
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_KEY);
  } catch {
    // Storage is blocked: any accent will do.
  }
  const name = pickAccent(last);
  document.documentElement.style.setProperty('--trim', ACCENTS[name]);
  document.documentElement.dataset.accent = name;
  try {
    localStorage.setItem(LAST_KEY, name);
  } catch {
    // The next visit may repeat this accent.
  }
}
