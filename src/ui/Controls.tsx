import { useId, type ReactNode } from 'react';
import { useLanguage } from './language';
import { RHYTHMS } from '../audio/rhythm';
import {
  CHORD_VOICES,
  CHORD_VOICE_NAMES,
  HARP_VOICES,
  HARP_VOICE_NAMES,
  type ChordVoiceId,
  type HarpVoiceId,
} from '../audio/synthVoices';
import { TEMPO_RANGE, TRANSPOSE_RANGE, type Part } from '../instrument/Instrument';
import { formatTranspose } from '../music/theory';
import { useInstrumentState, useServices } from './context';

/** The left panel scrolls independently of the looper under the chord buttons. */
export function Controls() {
  const { instrument } = useServices();
  const { t } = useLanguage();
  const { settings, rhythmPlaying } = useInstrumentState();
  const volume = (part: Part, label: string) => (
    <Slider
      label={label}
      min={0}
      max={1}
      step={0.01}
      value={settings.volumes[part]}
      display={`${Math.round(settings.volumes[part] * 10)}`}
      onChange={(v) => {
        instrument.setVolume(part, v);
      }}
    />
  );

  // Keep rhythm controls above Expression so they stay visible in short windows.
  return (
    <div className="controls">
      <Group title={t('Chord')}>
        <Toggle
          label={t('Memory')}
          on={settings.memory}
          onChange={(on) => {
            instrument.setMemory(on);
          }}
        />
        <Select<ChordVoiceId>
          label={t('Voice')}
          options={CHORD_VOICES}
          names={CHORD_VOICE_NAMES}
          value={settings.chordVoice}
          onChange={(v) => {
            instrument.setChordVoice(v);
          }}
        />
        {volume('chord', 'Volume')}
        <Slider
          label={t('Transpose')}
          min={TRANSPOSE_RANGE.min}
          max={TRANSPOSE_RANGE.max}
          step={1}
          value={settings.transpose}
          display={formatTranspose(settings.transpose)}
          onChange={(v) => {
            instrument.setTranspose(v);
          }}
        />
      </Group>

      <Group title={t('Harp')}>
        <Select<HarpVoiceId>
          label={t('Voice')}
          options={HARP_VOICES}
          names={HARP_VOICE_NAMES}
          value={settings.harpVoice}
          onChange={(v) => {
            instrument.setHarpVoice(v);
          }}
        />
        {volume('harp', 'Volume')}
        <Slider
          label={t('Sustain')}
          min={0}
          max={1}
          step={0.01}
          value={settings.sustain}
          display={settings.sustain >= 0.98 ? t('max') : `${Math.round(settings.sustain * 10)}`}
          onChange={(v) => {
            instrument.setSustain(v);
          }}
        />
      </Group>

      <Group title={t('Rhythm')}>
        <div className="rhythm-patterns" role="radiogroup" aria-label={t('Rhythm pattern')}>
          {RHYTHMS.map((r, i) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={settings.rhythmIndex === i}
              className="pattern-button"
              onClick={() => {
                instrument.selectRhythm(i);
              }}
            >
              {t(r.name)}
            </button>
          ))}
        </div>
        <div className="rhythm-transport">
          <button
            type="button"
            className="transport-button"
            aria-pressed={rhythmPlaying}
            onClick={() => {
              instrument.toggleRhythm();
            }}
          >
            <span className="led" data-on={rhythmPlaying || undefined} aria-hidden="true" />
            {t(rhythmPlaying ? 'Stop' : 'Start')}
          </button>
          <Toggle
            label={t('Sync start')}
            on={settings.syncStart}
            onChange={(on) => {
              instrument.setSyncStart(on);
            }}
          />
          <Toggle
            label={t('Auto bass')}
            on={settings.accompaniment}
            onChange={(on) => {
              instrument.setAccompaniment(on);
            }}
          />
        </div>
        <Slider
          label={t('Tempo')}
          min={TEMPO_RANGE.min}
          max={TEMPO_RANGE.max}
          step={1}
          value={settings.tempo}
          display={`${settings.tempo}`}
          onChange={(v) => {
            instrument.setTempo(v);
          }}
        />
        {volume('rhythm', 'Volume')}
      </Group>

      <Group title={t('Expression')}>
        <Slider
          label="Vibrato"
          min={0}
          max={1}
          step={0.01}
          value={settings.vibrato}
          display={`${Math.round(settings.vibrato * 10)}`}
          onChange={(v) => {
            instrument.setVibrato(v);
          }}
        />
        <Slider
          label={t('Speed')}
          min={0}
          max={1}
          step={0.01}
          value={settings.vibratoSpeed}
          display={`${Math.round(settings.vibratoSpeed * 10)}`}
          onChange={(v) => {
            instrument.setVibratoSpeed(v);
          }}
        />
        <Slider
          label={t('Tone')}
          min={0}
          max={1}
          step={0.01}
          value={settings.tone}
          display={signed(Math.round((settings.tone - 0.5) * 10))}
          onChange={(v) => {
            instrument.setTone(v);
          }}
        />
        <Toggle
          label="Trackpad"
          on={settings.trackpad}
          onChange={(on) => {
            instrument.setTrackpad(on);
          }}
        />
      </Group>
    </div>
  );
}

/** "0", "+3", "−2" (with a real minus sign). */
function signed(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${-n}`;
  return '0';
}

interface SelectProps<T extends string> {
  readonly label: string;
  readonly options: readonly T[];
  readonly names: Readonly<Record<T, string>>;
  readonly value: T;
  readonly onChange: (value: T) => void;
}

function Select<T extends string>({ label, options, names, value, onChange }: SelectProps<T>) {
  const id = useId();
  const { t } = useLanguage();
  return (
    <div className="select">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => {
          const chosen = options.find((o) => o === e.currentTarget.value);
          if (chosen) onChange(chosen);
          // Give the keys back to the instrument.
          e.currentTarget.blur();
        }}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {t(names[o])}
          </option>
        ))}
      </select>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="control-group" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      className="toggle"
      aria-pressed={on}
      onClick={() => {
        onChange(!on);
      }}
    >
      <span className="led" data-on={on || undefined} aria-hidden="true" />
      {label}
    </button>
  );
}

interface SliderProps {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  readonly display: string;
  readonly onChange: (value: number) => void;
}

function Slider({ label, min, max, step, value, display, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          onChange(Number(e.currentTarget.value));
        }}
      />
      <output htmlFor={id}>{display}</output>
    </div>
  );
}
