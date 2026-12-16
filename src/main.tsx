import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WebAudioEngine } from './audio/engine';
import { Instrument } from './instrument/Instrument';
import { loadSettings, saveSettings } from './instrument/settings';
import { Looper } from './loop/Looper';
import { RecordingEngine } from './loop/recordingEngine';
import { TakeStorage } from './loop/storage';
import { registerServiceWorker } from './pwa';
import { App } from './ui/App';
import { ServicesContext } from './ui/context';
import { whenScreenSupported } from './ui/smallScreen';
import './styles.css';

const engine = new WebAudioEngine();
const takes = new TakeStorage();
// The looper records what the instrument plays, so the instrument plays through a recording wrapper.
const looper = new Looper(engine, {
  onTakeChange: (take) => {
    takes.saveWorking(take);
  },
});
const instrument = new Instrument(new RecordingEngine(engine, looper), {
  settings: loadSettings(),
  onSettingsChange: saveSettings,
});
looper.connect(instrument);
const workingTake = takes.loadWorking();
if (workingTake) looper.restore(workingTake);

// Audio stays locked until the first gesture anywhere on the page.
for (const type of ['pointerdown', 'keydown'] as const) {
  window.addEventListener(
    type,
    () => {
      engine.unlock();
    },
    { capture: true },
  );
}

// A random pastel backdrop on every visit, as in the original.
document.documentElement.style.setProperty('--backdrop-hue', String(Math.floor(Math.random() * 360)));

// Read-only handle for diagnostics and end-to-end tests.
Object.defineProperty(window, '__omnichord', { value: { engine, instrument, looper } });

// The sounds (82 files, about 4.5 MB) and the offline cache are for visitors who get the instrument.
whenScreenSupported(() => {
  void engine.load(new URL('samples/', document.baseURI).href);
  registerServiceWorker();
});

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');
createRoot(root).render(
  <StrictMode>
    <ServicesContext.Provider value={{ engine, instrument, looper, takes }}>
      <App />
    </ServicesContext.Provider>
  </StrictMode>,
);
