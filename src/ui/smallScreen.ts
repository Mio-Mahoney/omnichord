import { useSyncExternalStore } from 'react';

// The phone layout is due a redesign. Until then a small screen gets a notice asking the visitor to
// come back on a computer instead of the app (see SmallScreenNotice).

/** A phone held either way up: narrow, or short and touch-first. Tablets and laptops are let in. */
const SMALL_SCREEN = '(max-width: 600px), (max-height: 500px) and (pointer: coarse)';

/**
 * For working on the phone layout and for its tests: with this session storage key set to "1" the
 * notice is skipped. Nothing in the app sets it.
 */
export const SMALL_SCREEN_BYPASS_KEY = 'online-omnichord:small-screen-bypass:v1';

function subscribe(listener: () => void) {
  const query = window.matchMedia(SMALL_SCREEN);
  query.addEventListener('change', listener);
  return () => {
    query.removeEventListener('change', listener);
  };
}

function bypassed(): boolean {
  try {
    return sessionStorage.getItem(SMALL_SCREEN_BYPASS_KEY) === '1';
  } catch {
    return false;
  }
}

function isSmallScreen(): boolean {
  return window.matchMedia(SMALL_SCREEN).matches && !bypassed();
}

/** Whether the screen is too small for the app as it is, so the notice is shown in its place. */
export function useSmallScreen(): boolean {
  return useSyncExternalStore(subscribe, isSmallScreen);
}

/**
 * Runs `start` once the app itself is on screen: now, or when a small screen grows (a window widened,
 * a phone that turns out to be a tablet on its side). A visitor who only ever sees the notice is not
 * made to download the instrument's sounds or cache the app for offline use.
 */
export function whenScreenSupported(start: () => void): void {
  if (!isSmallScreen()) {
    start();
    return;
  }
  const unsubscribe = subscribe(() => {
    if (isSmallScreen()) return;
    unsubscribe();
    start();
  });
}
