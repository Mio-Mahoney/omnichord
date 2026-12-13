// Service worker registration. The app precaches everything (code and all samples), so after the
// first visit it plays fully offline. A new version is never swapped in under the player: the UI
// offers a reload instead.

import { registerSW } from 'virtual:pwa-register';

export interface PwaState {
  readonly offlineReady: boolean;
  readonly updateAvailable: boolean;
}

let state: PwaState = { offlineReady: false, updateAvailable: false };
const listeners = new Set<() => void>();
let applyUpdate: (() => Promise<void>) | null = null;

function set(patch: Partial<PwaState>): void {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function registerServiceWorker(): void {
  // Only on http(s): file:// and the desktop app's app:// scheme serve local files already.
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  applyUpdate = registerSW({
    immediate: true,
    onOfflineReady: () => {
      set({ offlineReady: true });
    },
    onNeedRefresh: () => {
      set({ updateAvailable: true });
    },
    onRegisteredSW: (_url, registration) => {
      // Already installed and in control from an earlier visit: everything is cached.
      if (registration?.active && navigator.serviceWorker.controller) set({ offlineReady: true });
    },
  });
}

export function reloadWithUpdate(): void {
  void applyUpdate?.();
}

export const pwaStore = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getState: (): PwaState => state,
};
