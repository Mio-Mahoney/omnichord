import { useLanguage } from './language';
import { RHYTHMS } from '../audio/rhythm';
import { USUAL_SPELLING, soundingName, toSoundingChord, type Spelling } from '../library/chart';
import { formatTranspose } from '../music/theory';
import type { LoopPhase } from '../loop/Looper';
import { useInstrumentState, useLoadStatus, useLooperState, useServices } from './context';

const LOOP_LABEL: Readonly<Record<LoopPhase, string>> = {
  empty: 'LOOP',
  stopped: 'LOOP',
  playing: 'LOOP',
  armed: 'REC',
  recording: 'REC',
  overdubbing: 'DUB',
};

/**
 * The little screen: current chord, memory, transpose, rhythm and loading state. `spelling` names the
 * chord as the piece open in the library does.
 */
export function Display({ spelling = USUAL_SPELLING }: { spelling?: Spelling }) {
  const { engine } = useServices();
  const state = useInstrumentState();
  const { t } = useLanguage();
  const status = useLoadStatus();
  const { phase } = useLooperState();
  const { settings } = state;
  const sounding = state.soundingChord;
  const rhythm = RHYTHMS[settings.rhythmIndex];

  return (
    <div className="display" role="status" aria-live="polite">
      <div className="display-chord" data-dim={!sounding || undefined}>
        {soundingName(toSoundingChord(sounding ?? state.harpChord, settings.transpose), spelling)}
      </div>
      {/* Reserve space for dimmed indicators so the display never resizes. */}
      <div className="display-info">
        <div className="display-line">
          <span data-on={settings.memory || undefined}>MEM</span>
          <span data-on={settings.transpose !== 0 || undefined} title={t('Transpose')}>
            TR{formatTranspose(settings.transpose)}
          </span>
          <span
            className="display-loop"
            data-on={(phase !== 'empty' && phase !== 'stopped') || undefined}
            data-blink={phase === 'armed' || undefined}
            data-rec={phase === 'recording' || phase === 'overdubbing' || undefined}
          >
            {LOOP_LABEL[phase]}
          </span>
        </div>
        <div className="display-line">
          <span>
            {t(rhythm?.name ?? '')} {settings.tempo}
          </span>
          <span data-on={state.rhythmPlaying || undefined}>{state.rhythmPlaying ? '▶' : '■'}</span>
        </div>
      </div>
      {status.state === 'loading' && (
        <div className="display-loading">
          {t('Loading sounds')} {Math.round((status.loaded / status.total) * 100)}%
          <progress value={status.loaded} max={status.total} />
        </div>
      )}
      {status.state === 'error' && (
        <div className="display-error">
          <span>
            {t('Could not load sounds')}: {status.message}
          </span>
          <button
            type="button"
            onClick={() => {
              engine.retryLoad();
            }}
          >
            {t('Try again')}
          </button>
        </div>
      )}
    </div>
  );
}
