import { reloadWithUpdate } from '../pwa';
import { ChordButtons } from './ChordButtons';
import { Controls } from './Controls';
import { Display } from './Display';
import { Strumplate } from './Strumplate';
import { stopAll, usePwaState, useServices } from './context';
import { useKeyboard } from './useKeyboard';
import { useTrackpad } from './useTrackpad';

export function Omnichord() {
  const services = useServices();
  const pwa = usePwaState();
  useKeyboard();
  useTrackpad();

  return (
    <main className="page">
      <div className="instrument">
        <section className="panel panel-controls" aria-label="Controls">
          <Controls />
        </section>
        <section className="panel panel-chords" aria-label="Chords">
          <header className="brand">
            <span className="brand-name">online omnichord</span>
            <Display />
          </header>
          <ChordButtons />
        </section>
        <section className="panel panel-strum" aria-label="Strumplate">
          <Strumplate />
          <button
            type="button"
            className="stop-button"
            onClick={() => {
              stopAll(services);
            }}
          >
            Stop <kbd>Esc</kbd>
          </button>
        </section>
      </div>
      <footer className="footer">
        <span className="hint">
          Chords <kbd>Q</kbd>-<kbd>O</kbd> <kbd>A</kbd>-<kbd>L</kbd> <kbd>Z</kbd>-<kbd>.</kbd> · Strum{' '}
          <kbd>1</kbd>-<kbd>=</kbd> · Rhythm <kbd>Space</kbd> · Loop <kbd>Enter</kbd> · Vibrato and tone:
          two-finger scroll
        </span>
        {pwa.updateAvailable ? (
          <button type="button" className="link-button" onClick={reloadWithUpdate}>
            New version: reload
          </button>
        ) : (
          pwa.offlineReady && <span className="offline">Works offline</span>
        )}
        <a href="#/info">Instructions &amp; info</a>
      </footer>
    </main>
  );
}
