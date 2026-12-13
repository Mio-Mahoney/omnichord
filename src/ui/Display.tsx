import { RHYTHMS } from '../audio/rhythm';
import { chordName, formatTranspose } from '../music/theory';
import type { LoopPhase } from '../loop/Looper';
import { useInstrumentState, useLoadStatus, useLooperState } from './context';

const LOOP_LABEL: Readonly<Record<LoopPhase, string>> = {
  empty: 'LOOP',
  stopped: 'LOOP',
  playing: 'LOOP',
  armed: 'REC',
  recording: 'REC',
  overdubbing: 'DUB',
};

/** The little screen: current chord, memory, transpose, rhythm and loading state. */
export function Display() {
  const state = useInstrumentState();
  const status = useLoadStatus();
  const { phase } = useLooperState();
  const { settings } = state;
  const sounding = state.soundingChord;
  const rhythm = RHYTHMS[settings.rhythmIndex];

  return (
    <div className="display" role="status" aria-live="polite">
      <div className="display-chord" data-dim={!sounding || undefined}>
        {chordName(sounding ?? state.harpChord, settings.transpose)}
      </div>
      <div className="display-info">
        <span data-on={settings.memory || undefined}>MEM</span>
        {settings.transpose !== 0 && (
          <span data-on title="Transpose">
            TR{formatTranspose(settings.transpose)}
          </span>
        )}
        <span
          className="display-loop"
          data-on={(phase !== 'empty' && phase !== 'stopped') || undefined}
          data-blink={phase === 'armed' || undefined}
          data-rec={phase === 'recording' || phase === 'overdubbing' || undefined}
        >
          {LOOP_LABEL[phase]}
        </span>
        <span>
          {rhythm?.name ?? ''} {settings.tempo}
        </span>
        <span data-on={state.rhythmPlaying || undefined}>{state.rhythmPlaying ? '▶' : '■'}</span>
      </div>
      {status.state === 'loading' && (
        <div className="display-loading">
          Loading sounds {Math.round((status.loaded / status.total) * 100)}%
          <progress value={status.loaded} max={status.total} />
        </div>
      )}
      {status.state === 'error' && (
        <div className="display-error">Could not load sounds: {status.message}</div>
      )}
    </div>
  );
}
