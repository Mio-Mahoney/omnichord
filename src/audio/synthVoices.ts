// Synthesized voices: alternatives to the recorded chord and strumplate sounds, built from
// oscillators so they need no extra downloads and work offline. Each is a small table of partials;
// levels were measured to sit at the loudness of the recordings.

import { midiToHz } from './pitch';

export const CHORD_VOICES = ['omnichord', 'organ', 'strings', 'reed'] as const;
export type ChordVoiceId = (typeof CHORD_VOICES)[number];

export const HARP_VOICES = ['omnichord', 'musicbox', 'pluck', 'bell'] as const;
export type HarpVoiceId = (typeof HARP_VOICES)[number];

export const CHORD_VOICE_NAMES: Readonly<Record<ChordVoiceId, string>> = {
  omnichord: 'Omnichord',
  organ: 'Organ',
  strings: 'Strings',
  reed: 'Reed',
};

export const HARP_VOICE_NAMES: Readonly<Record<HarpVoiceId, string>> = {
  omnichord: 'Omnichord',
  musicbox: 'Music box',
  pluck: 'Pluck',
  bell: 'Bell',
};

/** Connects a pitch modulation (the vibrato) to a source's detune; returns the disconnect. */
export type Modulate = (detune: AudioParam) => () => void;

type Wave = OscillatorType | 'drawbar';

interface Partial {
  readonly wave: Wave;
  /** Frequency as a multiple of the note's. */
  readonly ratio: number;
  /** Cents. */
  readonly detune: number;
  readonly gain: number;
  /** For strumplate voices: decay time constant as a multiple of the voice's. */
  readonly decay?: number;
}

interface ChordSynthDef {
  readonly partials: readonly Partial[];
  readonly lowpass: number;
  readonly attack: number;
  /** Level of each chord tone. */
  readonly level: number;
}

const CHORD_SYNTHS: Readonly<Record<Exclude<ChordVoiceId, 'omnichord'>, ChordSynthDef>> = {
  organ: {
    partials: [{ wave: 'drawbar', ratio: 1, detune: 0, gain: 1 }],
    lowpass: 5000,
    attack: 0.012,
    level: 0.088,
  },
  strings: {
    partials: [
      { wave: 'sawtooth', ratio: 1, detune: -8, gain: 1 },
      { wave: 'sawtooth', ratio: 1, detune: 7, gain: 1 },
      { wave: 'sawtooth', ratio: 2, detune: 3, gain: 0.35 },
    ],
    lowpass: 2400,
    attack: 0.16,
    level: 0.078,
  },
  reed: {
    partials: [
      { wave: 'square', ratio: 1, detune: -10, gain: 1 },
      { wave: 'square', ratio: 1, detune: 10, gain: 1 },
    ],
    lowpass: 1700,
    attack: 0.03,
    level: 0.0465,
  },
};

interface HarpSynthDef {
  readonly partials: readonly Partial[];
  readonly lowpass: number;
  readonly attack: number;
  /** Natural decay time constant in seconds (the Sustain control shortens it further). */
  readonly decay: number;
  readonly level: number;
}

const HARP_SYNTHS: Readonly<Record<Exclude<HarpVoiceId, 'omnichord'>, HarpSynthDef>> = {
  musicbox: {
    partials: [
      { wave: 'sine', ratio: 1, detune: 0, gain: 1 },
      { wave: 'sine', ratio: 4, detune: 2, gain: 0.3, decay: 0.25 },
    ],
    lowpass: 9000,
    attack: 0.002,
    decay: 0.7,
    level: 0.097,
  },
  pluck: {
    partials: [
      { wave: 'triangle', ratio: 1, detune: 0, gain: 1 },
      { wave: 'sawtooth', ratio: 1, detune: 4, gain: 0.45, decay: 0.3 },
    ],
    lowpass: 3200,
    attack: 0.003,
    decay: 0.45,
    level: 0.12,
  },
  bell: {
    partials: [
      { wave: 'sine', ratio: 1, detune: 0, gain: 1 },
      { wave: 'sine', ratio: 2.76, detune: 0, gain: 0.4, decay: 0.45 },
      { wave: 'sine', ratio: 5.4, detune: 0, gain: 0.18, decay: 0.2 },
    ],
    lowpass: 10000,
    attack: 0.004,
    decay: 1.3,
    level: 0.084,
  },
};

/** Full chord tones of each quality, in semitones above the root. */
const CHORD_TONES = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  seventh: [0, 4, 7, 10],
  major7: [0, 4, 7, 11],
  minor7: [0, 3, 7, 10],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
} as const;

export type ChordQuality = keyof typeof CHORD_TONES;

/**
 * MIDI notes a synthesized chord plays: the root between G2 and F#3, then every chord tone between
 * G3 and F#4, the register of the recorded chords.
 */
export function synthChordNotes(rootPitchClass: number, quality: ChordQuality): number[] {
  const fold = (pc: number) => (((pc - 7) % 12) + 12) % 12;
  return [43 + fold(rootPitchClass), ...CHORD_TONES[quality].map((t) => 55 + fold(rootPitchClass + t))];
}

/** Seconds a synthesized strumplate note rings at most before it is silent. */
export function harpSynthLength(voice: Exclude<HarpVoiceId, 'omnichord'>): number {
  return HARP_SYNTHS[voice].decay * 8;
}

const drawbars = new WeakMap<BaseAudioContext, PeriodicWave>();

/** An organ tone: fundamental with a few drawbar harmonics (2, 3, 4, 6, 8). */
function drawbarWave(ctx: BaseAudioContext): PeriodicWave {
  let wave = drawbars.get(ctx);
  if (!wave) {
    const real = new Float32Array(9);
    const imag = new Float32Array([0, 1, 0.6, 0.35, 0.3, 0, 0.15, 0, 0.1]);
    wave = ctx.createPeriodicWave(real, imag);
    drawbars.set(ctx, wave);
  }
  return wave;
}

function oscillator(ctx: BaseAudioContext, p: Partial, midi: number): OscillatorNode {
  const frequency = midiToHz(midi) * p.ratio;
  if (p.wave === 'drawbar') {
    const osc = new OscillatorNode(ctx, { frequency, detune: p.detune });
    osc.setPeriodicWave(drawbarWave(ctx));
    return osc;
  }
  return new OscillatorNode(ctx, { type: p.wave, frequency, detune: p.detune });
}

/**
 * Starts the oscillators of a synthesized chord into `destination` (which carries the envelope)
 * and returns them; the caller stops them. Its own attack is at least `attack`.
 */
export function startChordSynth(
  ctx: BaseAudioContext,
  voice: Exclude<ChordVoiceId, 'omnichord'>,
  notes: readonly number[],
  destination: AudioNode,
  when: number,
  modulate: Modulate | null,
): { sources: OscillatorNode[]; attack: number; release: () => void } {
  const def = CHORD_SYNTHS[voice];
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: def.lowpass, Q: 0.6 });
  filter.connect(destination);
  const sources: OscillatorNode[] = [];
  const detach: (() => void)[] = [];
  for (const midi of notes) {
    for (const p of def.partials) {
      const osc = oscillator(ctx, p, midi);
      osc.connect(new GainNode(ctx, { gain: def.level * p.gain })).connect(filter);
      if (modulate) detach.push(modulate(osc.detune));
      osc.start(when);
      sources.push(osc);
    }
  }
  return {
    sources,
    attack: def.attack,
    release: () => {
      for (const d of detach) d();
      filter.disconnect();
    },
  };
}

/**
 * Starts a synthesized strumplate note at `when` into `destination`, ringing out by itself, and
 * returns its oscillators (scheduled to stop at `end`).
 */
export function startHarpSynth(
  ctx: BaseAudioContext,
  voice: Exclude<HarpVoiceId, 'omnichord'>,
  midi: number,
  destination: AudioNode,
  when: number,
  end: number,
  modulate: Modulate | null,
): OscillatorNode[] {
  const def = HARP_SYNTHS[voice];
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: def.lowpass, Q: 0.5 });
  filter.connect(destination);
  const sources: OscillatorNode[] = [];
  const detach: (() => void)[] = [];
  for (const p of def.partials) {
    const osc = oscillator(ctx, p, midi);
    const env = new GainNode(ctx, { gain: 0 });
    const peak = def.level * p.gain;
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(peak, when + def.attack);
    env.gain.setTargetAtTime(0, when + def.attack, def.decay * (p.decay ?? 1));
    osc.connect(env).connect(filter);
    if (modulate) detach.push(modulate(osc.detune));
    osc.start(when);
    osc.stop(end);
    sources.push(osc);
  }
  sources[0]?.addEventListener('ended', () => {
    for (const d of detach) d();
    filter.disconnect();
  });
  return sources;
}
