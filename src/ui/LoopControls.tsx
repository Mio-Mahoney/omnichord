import { useEffect, useId, useRef, useState } from 'react';
import { useLanguage, type Translate } from './language';
import { createPortal } from 'react-dom';
import type { LoopProgress, LooperState } from '../loop/Looper';
import type { Take } from '../loop/take';
import { TakesDialog } from './TakesDialog';
import { useInstrumentState, useLooperState, useServices } from './context';

const CLEAR_CONFIRM_MS = 3000;

/** Keep the looper under the chord buttons so it stays visible when the controls scroll. */
export function LoopControls() {
  const { looper } = useServices();
  const { t } = useLanguage();
  const state = useLooperState();
  const { phase } = state;
  const [confirmClear, setConfirmClear] = useState(false);
  const [takesOpen, setTakesOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!confirmClear) return;
    const id = setTimeout(() => {
      setConfirmClear(false);
    }, CLEAR_CONFIRM_MS);
    return () => {
      clearTimeout(id);
    };
  }, [confirmClear]);

  const recording = phase === 'recording' || phase === 'overdubbing';
  const firstPass = phase === 'empty' || phase === 'armed' || phase === 'recording';
  const running = phase !== 'empty' && phase !== 'stopped';
  const sounding = phase === 'playing' || phase === 'overdubbing';

  return (
    <section className="loop-deck" aria-labelledby={titleId}>
      <h2 id={titleId} className="loop-deck-title">
        Loop
      </h2>
      <div className="loop-buttons">
        <button
          type="button"
          className="transport-button loop-rec"
          aria-pressed={phase === 'armed' || recording}
          aria-keyshortcuts="Enter"
          title={t(recTitle(state))}
          onClick={() => {
            looper.rec();
          }}
        >
          <span
            className="led"
            data-on={recording || undefined}
            data-blink={phase === 'armed' || undefined}
            aria-hidden="true"
          />
          {t(firstPass ? 'Rec' : 'Dub')}
        </button>
        <button
          type="button"
          className="transport-button"
          disabled={phase === 'empty'}
          onClick={() => {
            looper.togglePlay();
          }}
        >
          <span className="led led-green" data-on={sounding || undefined} aria-hidden="true" />
          {t(running ? 'Stop' : 'Play')}
        </button>
        <button
          type="button"
          className="transport-button"
          disabled={!state.canUndo}
          title={t('Remove the last overdub')}
          onClick={() => {
            looper.undo();
          }}
        >
          {t('Undo')}
        </button>
        <button
          type="button"
          className="transport-button"
          data-confirm={confirmClear || undefined}
          disabled={phase === 'empty'}
          title={t('Remove the loop')}
          onClick={() => {
            if (confirmClear) {
              setConfirmClear(false);
              looper.clear();
            } else {
              setConfirmClear(true);
            }
          }}
        >
          {t(confirmClear ? 'Sure?' : 'Clear')}
        </button>
      </div>
      <div className="loop-status">
        <LoopProgressBar state={state} />
        <button
          type="button"
          className="transport-button loop-takes"
          aria-haspopup="dialog"
          onClick={() => {
            setTakesOpen(true);
          }}
        >
          {t('Takes…')}
        </button>
      </div>
      {takesOpen &&
        // Outside the instrument, so it takes none of its styles (no text selection, group headings).
        createPortal(
          <TakesDialog
            onClose={() => {
              setTakesOpen(false);
            }}
          />,
          document.body,
        )}
    </section>
  );
}

function recTitle({ phase }: LooperState): string {
  switch (phase) {
    case 'empty':
      return 'Record a loop (Enter)';
    case 'armed':
      return 'Cancel (Enter)';
    case 'recording':
      return 'Close the loop and play it (Enter)';
    case 'overdubbing':
      return 'Stop adding notes (Enter)';
    default:
      return 'Add notes on top (Enter)';
  }
}

/** The bar under the loop buttons: where the loop is, redrawn every frame while it runs. */
function LoopProgressBar({ state }: { state: LooperState }) {
  const { looper } = useServices();
  const { t } = useLanguage();
  const { settings } = useInstrumentState();
  const fill = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const tempo = settings.tempo;
  const { phase, take, layers } = state;
  const animated = phase !== 'empty' && phase !== 'stopped';

  useEffect(() => {
    const draw = () => {
      const progress = looper.progress();
      if (fill.current) fill.current.style.transform = `scaleX(${progress.fraction})`;
      const text = progressText(progress, take, layers, tempo, t);
      if (label.current && label.current.textContent !== text) label.current.textContent = text;
    };
    draw();
    if (!animated) return;
    let frame = requestAnimationFrame(function loop() {
      draw();
      frame = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [looper, animated, take, layers, tempo, t]);

  return (
    <div className="loop-progress" data-phase={phase}>
      <div className="loop-progress-fill" ref={fill} />
      <span className="loop-progress-label" ref={label} />
    </div>
  );
}

function progressText(
  progress: LoopProgress,
  take: Take | null,
  layers: number,
  tempo: number,
  t: Translate,
): string {
  const seconds = (quarters: number) => `${((quarters * 60) / tempo).toFixed(1)} s`;
  const layerText = `${layers} ${t(layers === 1 ? 'layer' : 'layers')}`;
  switch (progress.phase) {
    case 'empty':
      return t('Press Rec to record a loop');
    case 'armed':
      return progress.waitingFor === 'bar' ? t('Starts on the next bar…') : t('Starts when you play…');
    case 'recording':
      return progress.bar !== null
        ? `${t('Recording bar')} ${progress.bar}`
        : `${t('Recording')} ${seconds(progress.recorded)}`;
    default:
      break;
  }
  if (!take) return '';
  const where =
    progress.bar !== null && progress.bars !== null
      ? `${t('Bar')} ${progress.bar} / ${progress.bars}`
      : progress.phase === 'stopped'
        ? seconds(take.length)
        : `${seconds(progress.fraction * take.length)} / ${seconds(take.length)}`;
  return `${progress.phase === 'overdubbing' ? `${t('Dub')} · ` : ''}${where} · ${layerText}`;
}
