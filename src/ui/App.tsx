import { useEffect, useSyncExternalStore } from 'react';
import { Info } from './Info';
import { Omnichord } from './Omnichord';
import { stopAll, useServices } from './context';

function subscribeHash(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => {
    window.removeEventListener('hashchange', listener);
  };
}

/** Two views selected by the URL hash, so any static file server can host the app. */
export function App() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  const services = useServices();
  const showInfo = hash === '#/info';

  useEffect(() => {
    document.title = showInfo ? 'Online Omnichord: instructions' : 'Online Omnichord';
    // Leaving the instrument silences it, like closing the lid.
    if (showInfo) stopAll(services);
  }, [showInfo, services]);

  return showInfo ? <Info /> : <Omnichord />;
}
