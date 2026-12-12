import { createContext, useContext, useSyncExternalStore } from 'react';
import type { LoadStatus, WebAudioEngine } from '../audio/engine';
import type { Instrument, InstrumentState } from '../instrument/Instrument';
import type { Looper, LooperState } from '../loop/Looper';
import type { TakeStorage } from '../loop/storage';
import { pwaStore, type PwaState } from '../pwa';

export interface Services {
  readonly instrument: Instrument;
  readonly engine: WebAudioEngine;
  readonly looper: Looper;
  readonly takes: TakeStorage;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('ServicesContext is missing');
  return services;
}

export function useInstrumentState(): InstrumentState {
  const { instrument } = useServices();
  return useSyncExternalStore(instrument.subscribe, instrument.getState);
}

export function useLooperState(): LooperState {
  const { looper } = useServices();
  return useSyncExternalStore(looper.subscribe, looper.getState);
}

/** Silences everything: the loop (keeping what was recorded) and the instrument. */
export function stopAll({ looper, instrument }: Services): void {
  looper.stop();
  instrument.stop();
}

export function useLoadStatus(): LoadStatus {
  const { engine } = useServices();
  return useSyncExternalStore(engine.subscribeStatus, engine.getStatus);
}

export function usePwaState(): PwaState {
  return useSyncExternalStore(pwaStore.subscribe, pwaStore.getState);
}
