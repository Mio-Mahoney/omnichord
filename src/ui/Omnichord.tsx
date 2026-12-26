import { useRef, useState } from 'react';
import { USUAL_SPELLING, type SoundingChord } from '../library/chart';
import { learnHref, type LearnRoute } from '../library/route';
import { reloadWithUpdate } from '../pwa';
import { useLanguage } from './language';
import { LanguageSettings } from './LanguageSettings';
import { ChordButtons } from './ChordButtons';
import { Controls } from './Controls';
import { Display } from './Display';
import { InstrumentCase, SpeakerGrille } from './InstrumentCase';
import { Library, PracticeBar } from './Learn';
import { LoopControls } from './LoopControls';
import { Strumplate } from './Strumplate';
import { stopAll, usePwaState, useServices } from './context';
import { useExplain } from './explain';
import { useOverlay } from './overlay';
import { useKeyboard } from './useKeyboard';
import { usePractice } from './usePractice';
import { useScrollHint } from './useScrollHint';
import { useTrackpad } from './useTrackpad';

/** The instrument, with the learning library under it when `learn` is set. */
export function Omnichord({ learn }: { learn: LearnRoute | null }) {
  const services = useServices();
  const { t, pt } = useLanguage();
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
  // The instrument names its columns and chords as the open piece does, so the two can be matched.
  const spelling = practice?.piece.spelling ?? USUAL_SPELLING;
  const previewChord = (chord: SoundingChord | null) => {
    setShown({ pieceKey, chord });
  };
  const controlsRef = useRef<HTMLElement>(null);
  useScrollHint(controlsRef);
  useKeyboard();
  useTrackpad();

  return (
    <main className="page" data-practice={practice ? true : undefined}>
      {practice && learn && (
        <PracticeBar practice={practice} closeHref={learnHref(learn.tab)} onPreview={previewChord} />
      )}
      {/* Focusable from code only: where keyboard focus lands on returning to the instrument. */}
      <div className="instrument" role="group" aria-label="Omnichord" tabIndex={-1}>
        <InstrumentCase />
        <section ref={controlsRef} className="panel panel-controls" aria-label={t('Controls')}>
          <Controls />
        </section>
        <section className="panel panel-chords" aria-label={t('Chords')}>
          <ChordButtons target={practice?.target ?? null} overlay={overlay.buttons} spelling={spelling} />
          <header className="brand">
            <span className="brand-name">online omnichord</span>
            <Display spelling={spelling} />
          </header>
          <LoopControls />
        </section>
        <section className="panel panel-strum" aria-label={t('Strumplate')}>
          <Strumplate guide={overlay.plate} />
          <button
            type="button"
            className="stop-button"
            onClick={() => {
              stopAll(services);
            }}
          >
            {t('Stop')} <kbd>Esc</kbd>
          </button>
        </section>
        <SpeakerGrille />
      </div>
      <footer className="footer">
        <span className="hint">
          {t('Chords')} <kbd>Q</kbd>-<kbd>O</kbd> <kbd>A</kbd>-<kbd>L</kbd> <kbd>Z</kbd>-<kbd>.</kbd> ·{' '}
          {t('Strum')} <kbd>1</kbd>-<kbd>=</kbd> · {t('Rhythm')} <kbd>{t('Space')}</kbd> · Loop{' '}
          <kbd>Enter</kbd> ·{' '}
          {pt ? (
            <>
              Vibrato e brilho com dois dedos (<kbd>⌥</kbd> + rolagem move a página)
            </>
          ) : (
            <>
              Vibrato and tone: two-finger scroll (<kbd>⌥</kbd> + scroll moves the page)
            </>
          )}
        </span>
        {/* Always laid out, so the footer keeps its height and the lesson below it stays put. */}
        <span className="footer-status">
          <span className="offline" data-shown={pwa.offlineReady && !pwa.updateAvailable}>
            {t('Works offline')}
          </span>
          <button
            type="button"
            className="link-button"
            data-shown={pwa.updateAvailable}
            onClick={reloadWithUpdate}
          >
            {t('New version: reload')}
          </button>
        </span>
        <div className="footer-actions">
          {learn ? (
            <a href="#/">{t('Close library')}</a>
          ) : (
            <a href={learnHref()}>{t('Learn chords & songs')}</a>
          )}
          <a href="#/info">{t('Instructions & info')}</a>
          <LanguageSettings />
        </div>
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
