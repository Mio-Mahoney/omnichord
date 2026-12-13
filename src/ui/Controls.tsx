import { useId, type ReactNode } from 'react';
import { RHYTHMS } from '../audio/rhythm';
import { TEMPO_RANGE, TRANSPOSE_RANGE, type Part } from '../instrument/Instrument';
import { formatTranspose } from '../music/theory';
import { LoopControls } from './LoopControls';
import { useInstrumentState, useServices } from './context';

/** The left-hand panel: memory, volumes, transpose, sustain and the rhythm section. */
export function Controls() {
  const { instrument } = useServices();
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

  return (
    <div className="controls">
      <Group title="Chord">
        <Toggle
          label="Memory"
          on={settings.memory}
          onChange={(on) => {
            instrument.setMemory(on);
          }}
        />
        {volume('chord', 'Volume')}
        <Slider
          label="Transpose"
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

      <Group title="Harp">
        {volume('harp', 'Volume')}
        <Slider
          label="Sustain"
          min={0}
          max={1}
          step={0.01}
          value={settings.sustain}
          display={settings.sustain >= 0.98 ? 'max' : `${Math.round(settings.sustain * 10)}`}
          onChange={(v) => {
            instrument.setSustain(v);
          }}
        />
      </Group>

      <Group title="Rhythm">
        <div className="rhythm-patterns" role="radiogroup" aria-label="Rhythm pattern">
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
              {r.name}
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
            {rhythmPlaying ? 'Stop' : 'Start'}
          </button>
          <Toggle
            label="Sync start"
            on={settings.syncStart}
            onChange={(on) => {
              instrument.setSyncStart(on);
            }}
          />
          <Toggle
            label="Auto bass"
            on={settings.accompaniment}
            onChange={(on) => {
              instrument.setAccompaniment(on);
            }}
          />
        </div>
        <Slider
          label="Tempo"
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

      <Group title="Loop">
        <LoopControls />
      </Group>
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
