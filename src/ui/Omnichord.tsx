import { useEffect, useState } from 'react';
import type { SoundingChord } from '../library/chart';
import { learnHref, type LearnRoute } from '../library/route';
import { reloadWithUpdate } from '../pwa';
import { ChordButtons } from './ChordButtons';
import { Controls } from './Controls';
import { Display } from './Display';
import { Library, PracticeBar } from './Learn';
import { Strumplate } from './Strumplate';
import { stopAll, usePwaState, useServices } from './context';
import { useExplain } from './explain';
import { showInstrument } from './showInstrument';
import { useOverlay } from './overlay';
import { useKeyboard } from './useKeyboard';
import { usePractice } from './usePractice';
import { useTrackpad } from './useTrackpad';

/** The instrument, with the learning library under it when `learn` is set. */
export function Omnichord({ learn }: { learn: LearnRoute | null }) {
  const services = useServices();
  const pwa = usePwaState();
  const practice = usePractice(learn?.piece);
  const [explain, setExplain] = useExplain();
  const pieceKey = learn?.piece ? `${learn.piece.kind}:${learn.piece.id}` : '';
  // A chord shown from the library, kept with the piece it belongs to so it ends with that piece.
  const [shown, setShown] = useState<{ pieceKey: string; chord: SoundingChord | null }>({
    pieceKey: '',
    chord: null,
  });
  const preview = shown.pieceKey === pieceKey ? shown.chord : null;
  const overlay = useOverlay(practice, explain, preview);
  const previewChord = (chord: SoundingChord | null) => {
    setShown({ pieceKey, chord });
  };
  // Opening a piece brings the instrument into view: the piece is drawn on its buttons.
  useEffect(() => {
    if (pieceKey) showInstrument();
  }, [pieceKey]);
  useKeyboard();
  useTrackpad();

  return (
    <main className="page" data-practice={practice ? true : undefined}>
      {practice && learn && (
        <PracticeBar practice={practice} closeHref={learnHref(learn.tab)} onPreview={previewChord} />
      )}
      <div className="instrument">
        <section className="panel panel-controls" aria-label="Controls">
          <Controls />
        </section>
        <section className="panel panel-chords" aria-label="Chords">
          <header className="brand">
            <span className="brand-name">online omnichord</span>
            <Display />
          </header>
          <ChordButtons target={practice?.target ?? null} overlay={overlay.buttons} />
        </section>
        <section className="panel panel-strum" aria-label="Strumplate">
          <Strumplate guide={overlay.plate} />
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
          two-finger scroll (<kbd>⌥</kbd> + scroll moves the page)
        </span>
        {pwa.updateAvailable ? (
          <button type="button" className="link-button" onClick={reloadWithUpdate}>
            New version: reload
          </button>
        ) : (
          pwa.offlineReady && <span className="offline">Works offline</span>
        )}
        {learn ? <a href="#/">Close library</a> : <a href={learnHref()}>Learn chords &amp; songs</a>}
        <a href="#/info">Instructions &amp; info</a>
      </footer>
      {learn && (
        <Library
          route={learn}
          practice={practice}
          explain={explain}
          onExplainChange={setExplain}
          onPreview={previewChord}
        />
      )}
    </main>
  );
}
