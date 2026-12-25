import { useEffect, useSyncExternalStore } from 'react';
import { parseLearnRoute } from '../library/route';
import { LanguageContext, useLanguageSetting } from './language';
import { Info } from './Info';
import { Omnichord } from './Omnichord';
import { SmallScreenNotice } from './SmallScreenNotice';
import { useSmallScreen } from './smallScreen';
import { stopAll, useServices } from './context';
import { useViewScroll } from './useViewScroll';

function subscribeHash(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => {
    window.removeEventListener('hashchange', listener);
  };
}

/**
 * Views selected by the URL hash, so any static file server can host the app: the instrument, the
 * instrument with the learning library (#/learn...), and the instructions. A phone-sized screen gets
 * a notice in their place.
 */
export function App() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  const services = useServices();
  const setting = useLanguageSetting();
  const { language } = setting;

  const smallScreen = useSmallScreen();
  const showInfo = hash === '#/info';
  const learn = showInfo ? null : parseLearnRoute(hash);

  useEffect(() => {
    document.documentElement.lang = language;
    const instructions = language === 'pt-BR' ? 'instruções' : 'instructions';
    document.title = showInfo ? `Online Omnichord: ${instructions}` : 'Online Omnichord';
  }, [language, showInfo]);

  useEffect(() => {
    // Nothing can be playing behind the notice either.
    if (smallScreen) stopAll(services);
    // Leaving the instrument silences it, like closing the lid.
    if (showInfo) stopAll(services);
  }, [showInfo, smallScreen, services]);

  useViewScroll(showInfo, learn, !smallScreen);

  return (
    <LanguageContext.Provider value={setting}>
      {smallScreen ? <SmallScreenNotice /> : showInfo ? <Info /> : <Omnichord learn={learn} />}
    </LanguageContext.Provider>
  );
}
