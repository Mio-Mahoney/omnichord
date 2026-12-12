import { createContext, useContext, useSyncExternalStore } from 'react';
import type { LoadStatus, WebAudioEngine } from '../audio/engine';
import type { Instrument, InstrumentState } from '../instrument/Instrument';
import { pwaStore, type PwaState } from '../pwa';

export interface Services {
  readonly instrument: Instrument;
  readonly engine: WebAudioEngine;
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

export function useLoadStatus(): LoadStatus {
  const { engine } = useServices();
  return useSyncExternalStore(engine.subscribeStatus, engine.getStatus);
}

export function usePwaState(): PwaState {
  return useSyncExternalStore(pwaStore.subscribe, pwaStore.getState);
}
