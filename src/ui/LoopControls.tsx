import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LoopProgress, LooperState } from '../loop/Looper';
import type { Take } from '../loop/take';
import { TakesDialog } from './TakesDialog';
import { useInstrumentState, useLooperState, useServices } from './context';

const CLEAR_CONFIRM_MS = 3000;

/**
 * The looper strip under the chord buttons: Rec/Dub, Play/Stop, Undo, Clear, progress and takes. It sits
 * in the chord panel, where it is always in view, rather than at the foot of the controls panel.
 */
export function LoopControls() {
  const { looper } = useServices();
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
          title={recTitle(state)}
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
          {firstPass ? 'Rec' : 'Dub'}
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
          {running ? 'Stop' : 'Play'}
        </button>
        <button
          type="button"
          className="transport-button"
          disabled={!state.canUndo}
          title="Remove the last overdub"
          onClick={() => {
            looper.undo();
          }}
        >
          Undo
        </button>
        <button
          type="button"
          className="transport-button"
          data-confirm={confirmClear || undefined}
          disabled={phase === 'empty'}
          title="Remove the loop"
          onClick={() => {
            if (confirmClear) {
              setConfirmClear(false);
              looper.clear();
            } else {
              setConfirmClear(true);
            }
          }}
        >
          {confirmClear ? 'Sure?' : 'Clear'}
        </button>
      </div>
      <LoopProgressBar state={state} />
      <button
        type="button"
        className="transport-button loop-takes"
        aria-haspopup="dialog"
        onClick={() => {
          setTakesOpen(true);
        }}
      >
        Takes…
      </button>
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
      const text = progressText(progress, take, layers, tempo);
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
  }, [looper, animated, take, layers, tempo]);

  return (
    <div className="loop-progress" data-phase={phase}>
      <div className="loop-progress-fill" ref={fill} />
      <span className="loop-progress-label" ref={label} />
    </div>
  );
}

function progressText(progress: LoopProgress, take: Take | null, layers: number, tempo: number): string {
  const seconds = (quarters: number) => `${((quarters * 60) / tempo).toFixed(1)} s`;
  const layerText = layers === 1 ? '1 layer' : `${layers} layers`;
  switch (progress.phase) {
    case 'empty':
      return 'Press Rec to record a loop';
    case 'armed':
      return progress.waitingFor === 'bar' ? 'Starts on the next bar…' : 'Starts when you play…';
    case 'recording':
      return progress.bar !== null
        ? `Recording bar ${progress.bar}`
        : `Recording ${seconds(progress.recorded)}`;
    default:
      break;
  }
  if (!take) return '';
  const where =
    progress.bar !== null && progress.bars !== null
      ? `Bar ${progress.bar} / ${progress.bars}`
      : progress.phase === 'stopped'
        ? seconds(take.length)
        : `${seconds(progress.fraction * take.length)} / ${seconds(take.length)}`;
  return `${progress.phase === 'overdubbing' ? 'Dub · ' : ''}${where} · ${layerText}`;
}
