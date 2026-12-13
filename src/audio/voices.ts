// Building blocks for sounds: chord pads (sampled, layered for combination chords), bass notes and
// envelopes. All functions take a BaseAudioContext so they also work with an OfflineAudioContext.

import {
  ROOT_PITCH_CLASS,
  ROOTS,
  pitchClass,
  soundingPitchClass,
  type Chord,
  type Quality,
} from '../music/theory';
import type { SampleBank } from './loader';
import { midiToHz } from './pitch';
import { startChordSynth, synthChordNotes, type ChordVoiceId, type Modulate } from './synthVoices';
import { slicePlayTime, type LoopEvent } from './rhythm';

export interface Voice {
  /**
   * Fades out over `fade` seconds starting at `when`, then frees its nodes. Calling it again with
   * an earlier time moves the stop earlier; a later time is ignored.
   */
  stop(when: number, fade: number): void;
}

type SampleKind = '' | 'm' | '7';

/** Sample folder id for each recorded root pitch class, e.g. 0 -> "c", 3 -> "eb". */
const SAMPLE_ROOT = new Map<number, string>(ROOTS.map((r) => [ROOT_PITCH_CLASS[r], r.toLowerCase()]));

/**
 * The recorded chord loop for a pitch class and kind. Pitch classes without a recording (C#, F#,
 * G#) use the recording a semitone below, played a semitone higher. Transposing therefore plays the
 * instrument's own recording of the new key whenever there is one.
 */
export function chordSample(bank: SampleBank, semitones: number, kind: SampleKind) {
  const pc = pitchClass(semitones);
  for (const shift of [0, 1]) {
    const root = SAMPLE_ROOT.get((pc - shift + 12) % 12);
    const buffer = root ? bank.chords.get(`${root}${kind}`) : undefined;
    if (buffer) return { buffer, rate: 2 ** (shift / 12) };
  }
  throw new Error(`No chord sample for pitch class ${pc}${kind}`);
}

interface Layer {
  readonly pitchClass: number;
  readonly kind: SampleKind;
  readonly gain: number;
  readonly highpass?: number;
  readonly lowpass?: number;
}

/**
 * How each chord quality is voiced. Major, minor and 7th are the recordings. Major 7th and minor 7th
 * add the upper part of a second recording that supplies the 7th (C maj7 = C + Em, Cm7 = Cm + Eb).
 * Diminished and augmented cannot be built from recordings, so they keep the recorded bass and add
 * a synthesized upper part (see `SYNTH_TONES`).
 */
const LAYERS: Readonly<Record<Quality, (pc: number) => Layer[]>> = {
  major: (pc) => [{ pitchClass: pc, kind: '', gain: 1 }],
  minor: (pc) => [{ pitchClass: pc, kind: 'm', gain: 1 }],
  seventh: (pc) => [{ pitchClass: pc, kind: '7', gain: 1 }],
  major7: (pc) => [
    { pitchClass: pc, kind: '', gain: 0.85 },
    { pitchClass: pc + 4, kind: 'm', gain: 0.5, highpass: 260 },
  ],
  minor7: (pc) => [
    { pitchClass: pc, kind: 'm', gain: 0.85 },
    { pitchClass: pc + 3, kind: '', gain: 0.5, highpass: 260 },
  ],
  diminished: (pc) => [{ pitchClass: pc, kind: 'm', gain: 0.8, lowpass: 170 }],
  augmented: (pc) => [{ pitchClass: pc, kind: '', gain: 0.8, lowpass: 170 }],
};

const SYNTH_TONES: Partial<Readonly<Record<Quality, readonly number[]>>> = {
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
};

export interface ChordVoiceOptions {
  readonly when: number;
  /** Seconds into the loop to start from (chord stabs use a point in the steady part). */
  readonly offset?: number;
  readonly attack: number;
  /** Removes the bass, for chord stabs played over the accompaniment bass. */
  readonly highpass?: number;
  /** The recorded sound (default) or a synthesized one. */
  readonly voice?: ChordVoiceId;
  /** Vibrato, connected to every source's detune. */
  readonly modulate?: Modulate | null;
  /** Semitones to shift the chord by (the transpose setting). */
  readonly transpose?: number;
}

export function startChordVoice(
  ctx: BaseAudioContext,
  bank: SampleBank,
  chord: Chord,
  destination: AudioNode,
  opts: ChordVoiceOptions,
): Voice {
  const { when } = opts;
  let { attack } = opts;
  const output = ctx.createGain();
  output.gain.setValueAtTime(0, when);
  output.gain.linearRampToValueAtTime(1, when + attack);
  let tail: AudioNode = output;
  if (opts.highpass) {
    const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: opts.highpass, Q: 0.5 });
    output.connect(hp);
    tail = hp;
  }
  tail.connect(destination);

  const pc = soundingPitchClass(chord.root, opts.transpose);
  const sources: AudioScheduledSourceNode[] = [];
  const detach: (() => void)[] = [];
  const modulate = (param: AudioParam) => {
    if (opts.modulate) detach.push(opts.modulate(param));
  };
  const voice = opts.voice ?? 'omnichord';
  if (voice === 'omnichord') {
    for (const layer of LAYERS[chord.quality](pc)) {
      const { buffer, rate } = chordSample(bank, layer.pitchClass, layer.kind);
      const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, playbackRate: rate });
      let node: AudioNode = source;
      if (layer.highpass)
        node = node.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: layer.highpass }));
      if (layer.lowpass)
        node = node.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: layer.lowpass }));
      node.connect(new GainNode(ctx, { gain: layer.gain })).connect(output);
      modulate(source.detune);
      source.start(when, (opts.offset ?? 0) % buffer.duration);
      sources.push(source);
    }
    const synthTones = SYNTH_TONES[chord.quality];
    if (synthTones) {
      const pad = startSynthPad(ctx, pc, synthTones, output, when);
      for (const osc of pad) modulate(osc.detune);
      sources.push(...pad);
    }
  } else {
    const synth = startChordSynth(
      ctx,
      voice,
      synthChordNotes(pc, chord.quality),
      output,
      when,
      opts.modulate ?? null,
    );
    sources.push(...synth.sources);
    detach.push(synth.release);
    // A slow-speaking voice (strings) swells in over its own attack.
    if (synth.attack > attack) {
      output.gain.cancelScheduledValues(when);
      output.gain.setValueAtTime(0, when);
      output.gain.linearRampToValueAtTime(1, when + synth.attack);
      attack = synth.attack;
    }
  }

  let stopTime: number | null = null;
  sources[0]?.addEventListener('ended', () => {
    for (const d of detach) d();
    tail.disconnect();
  });
  return {
    stop(at, fade) {
      const t = Math.max(at, ctx.currentTime);
      // A later stop than one already scheduled changes nothing; an earlier one replaces it.
      if (stopTime !== null && t >= stopTime) return;
      stopTime = t;
      // Level of the attack envelope at t, computed rather than read: reading the parameter gives
      // its value now, which is wrong for a stop scheduled in the future.
      const level = attack > 0 ? Math.min(1, Math.max(0, (t - when) / attack)) : 1;
      output.gain.cancelScheduledValues(t);
      output.gain.setValueAtTime(level, t);
      output.gain.linearRampToValueAtTime(0, t + fade);
      for (const s of sources) {
        try {
          s.stop(t + fade + 0.02);
        } catch {
          // Browsers that allow only one stop() keep the earlier stop time.
        }
      }
    },
  };
}

/**
 * A buzzy organ-like voice for chord tones without a recording: two slightly detuned pulse waves
 * per note through a lowpass, voiced in the same register as the recorded chords.
 */
function startSynthPad(
  ctx: BaseAudioContext,
  rootPc: number,
  tones: readonly number[],
  destination: AudioNode,
  when: number,
): OscillatorNode[] {
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1500, Q: 0.6 });
  filter.connect(destination);
  const sources: OscillatorNode[] = [];
  for (const tone of tones) {
    // Notes between G3 and F#4, plus the octave above at a lower level.
    const midi = 55 + ((((rootPc + tone - 7) % 12) + 12) % 12);
    for (const [octave, level] of [
      [0, 0.024],
      [12, 0.013],
    ] as const) {
      for (const detune of [-5, 5]) {
        const osc = new OscillatorNode(ctx, { type: 'square', frequency: midiToHz(midi + octave), detune });
        osc.connect(new GainNode(ctx, { gain: level })).connect(filter);
        osc.start(when);
        sources.push(osc);
      }
    }
  }
  return sources;
}

/** The lowest and highest strumplate notes recorded. */
function harpRange(bank: SampleBank): { low: number; high: number } | null {
  let low = Infinity;
  let high = -Infinity;
  for (const midi of bank.harp.keys()) {
    low = Math.min(low, midi);
    high = Math.max(high, midi);
  }
  return low <= high ? { low, high } : null;
}

/**
 * The strumplate recording for a MIDI note and the playback rate that tunes it. Notes inside the
 * recorded range play their own recording; a transposed note beyond either end replays the nearest
 * recorded note, shifted by at most the transpose amount.
 */
export function harpSample(bank: SampleBank, midi: number): { buffer: AudioBuffer; rate: number } | null {
  const exact = bank.harp.get(midi);
  if (exact) return { buffer: exact, rate: 1 };
  const range = harpRange(bank);
  if (!range) return null;
  const nearest = Math.min(range.high, Math.max(range.low, midi));
  const buffer = bank.harp.get(nearest);
  return buffer ? { buffer, rate: 2 ** ((midi - nearest) / 12) } : null;
}

/** Silences a sound scheduled to start later, so it never plays. */
export type Cancel = () => void;

/** A plucked synth bass note for the auto accompaniment. */
export function playBass(
  ctx: BaseAudioContext,
  destination: AudioNode,
  midi: number,
  when: number,
  length: number,
): Cancel {
  const frequency = midiToHz(midi);
  const env = new GainNode(ctx, { gain: 0 });
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700, Q: 0.8 });
  env.connect(filter);
  filter.connect(destination);
  const release = 0.05;
  const end = when + Math.max(0.08, length);
  // Levels measured to sit at the loudness of the recorded chords (RMS about 0.1).
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(0.16, when + 0.005);
  env.gain.setTargetAtTime(0.09, when + 0.005, 0.12);
  env.gain.setValueAtTime(0.09, end - release);
  env.gain.linearRampToValueAtTime(0, end);
  for (const [type, gain] of [
    ['triangle', 0.9],
    ['sine', 0.6],
  ] as const) {
    const osc = new OscillatorNode(ctx, { type, frequency });
    osc.connect(new GainNode(ctx, { gain })).connect(env);
    osc.start(when);
    osc.stop(end + 0.02);
  }
  return () => {
    filter.disconnect();
  };
}

const SLICE_FADE = 0.002;

/**
 * Plays one slice of a drum loop at its recorded speed; only the spacing between slices follows
 * the tempo. Short ramps at both ends: at the recorded tempo neighbouring slices overlap by exactly
 * the ramp, which reconstructs the original recording.
 */
export function playSlice(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  destination: AudioNode,
  event: Extract<LoopEvent, { kind: 'slice' }>,
  when: number,
  bpm: number,
): Cancel {
  // Start and offset on whole frames: between frames, browsers interpolate the buffer, which
  // blurs drum transients.
  const sr = ctx.sampleRate;
  when = Math.round(when * sr) / sr;
  const offset = Math.round(event.offset * sr) / sr;
  const length = slicePlayTime(event, bpm);
  const gain = new GainNode(ctx, { gain: 0 });
  const source = new AudioBufferSourceNode(ctx, { buffer });
  source.connect(gain).connect(destination);
  if (offset > 0) {
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + SLICE_FADE);
  } else {
    // The loop's first slice starts on the downbeat: nothing precedes it to crossfade with, and a
    // ramp would soften the attack.
    gain.gain.setValueAtTime(1, when);
  }
  gain.gain.setValueAtTime(1, when + length);
  gain.gain.linearRampToValueAtTime(0, when + length + SLICE_FADE);
  source.start(when, offset);
  source.stop(when + length + SLICE_FADE + 0.005);
  return () => {
    gain.disconnect();
  };
}
