// The instrument's sound: part buses, the chord pad, strumplate voices and rhythm events, on any
// BaseAudioContext. The live engine plays it on an AudioContext; exporting a take renders the same
// graph on an OfflineAudioContext, so a file sounds exactly like playback.
//
// Signal flow:  voices -> part bus (chord | harp | rhythm) -> master -> tone -> limiter -> destination
//
// One vibrato oscillator drives the detune of every pitched source (chords and strumplate, not the
// drums or the bass), so its depth and speed change everything that sounds at once.
//
// Every method takes the audio-clock time it applies at, so events can be scheduled ahead.

import { ROOT_PITCH_CLASS, chordName, type Chord } from '../music/theory';
import type { Part } from '../instrument/Instrument';
import type { SampleBank } from './loader';
import { PadTimeline } from './padTimeline';
import { bassNote, type LoopEvent } from './rhythm';
import { SHELF_FREQUENCY, toneFilter, vibratoCents, vibratoHz } from './expression';
import { harpSynthLength, startHarpSynth, type ChordVoiceId, type HarpVoiceId } from './synthVoices';
import { playBass, playSlice, startChordVoice, type Voice } from './voices';

interface HarpVoice {
  readonly midi: number;
  readonly sources: readonly AudioScheduledSourceNode[];
  readonly gain: GainNode;
  readonly start: number;
  /** Decay time constant, or null for the full natural decay. */
  readonly tau: number | null;
  end: number;
}

const PAD_ATTACK = 0.012;
const PAD_RELEASE = 0.06;
const HARP_CHOKE = 0.015;
const HARP_DECAY_DELAY = 0.02;
const MAX_HARP_VOICES = 36;
const STAB_OFFSET = 1.3; // seconds into a chord loop: past any onset, in the steady part
const DIAGNOSTICS_LIMIT = 256;

export interface Diagnostics {
  /** MIDI notes of the latest strumplate voices, in the order they were scheduled. */
  harpNotes: number[];
  /** Start time (audio clock) of each entry in `harpNotes`. */
  harpTimes: number[];
  /** Names of the latest pad chords started. */
  padChords: string[];
  rhythmEvents: number;
  decoderDelay: number | null;
}

/** Square law feels even across a volume control's range; 0.8 is about unity. */
export function volumeGain(value: number): number {
  return 1.5 * value * value;
}

/** How long a strumplate note rings: 60 ms at 0, about 1.4 s near the top, natural decay at max. */
export function harpDecay(sustain: number): number | null {
  return sustain >= 0.98 ? null : 0.06 * 25 ** sustain;
}

export class SoundGraph {
  readonly ctx: BaseAudioContext;
  readonly diagnostics: Diagnostics = {
    harpNotes: [],
    harpTimes: [],
    padChords: [],
    rhythmEvents: 0,
    decoderDelay: null,
  };
  private readonly buses: Record<Part, GainNode>;
  private bank: SampleBank | null;
  private harpVoices: HarpVoice[] = [];
  private readonly pad: PadTimeline<Voice>;
  private readonly lowpass: BiquadFilterNode;
  private readonly shelf: BiquadFilterNode;
  private readonly vibratoLfo: OscillatorNode;
  private readonly vibratoDepth: GainNode;
  sustain = 0.7;
  private chordVoice: ChordVoiceId = 'omnichord';
  private harpVoice: HarpVoiceId = 'omnichord';

  constructor(ctx: BaseAudioContext, bank: SampleBank | null = null) {
    this.ctx = ctx;
    this.bank = bank;
    const limiter = new DynamicsCompressorNode(ctx, {
      threshold: -3,
      knee: 3,
      ratio: 12,
      attack: 0.002,
      release: 0.15,
    });
    limiter.connect(ctx.destination);
    this.lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20_000, Q: 0.5 });
    this.shelf = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: SHELF_FREQUENCY, gain: 0 });
    this.lowpass.connect(this.shelf).connect(limiter);
    const master = new GainNode(ctx, { gain: 0.9 });
    master.connect(this.lowpass);

    this.vibratoLfo = new OscillatorNode(ctx, { frequency: vibratoHz(0.5) });
    this.vibratoDepth = new GainNode(ctx, { gain: 0 });
    this.vibratoLfo.connect(this.vibratoDepth);
    this.vibratoLfo.start(0);
    this.buses = {
      chord: new GainNode(ctx),
      harp: new GainNode(ctx),
      rhythm: new GainNode(ctx),
    };
    for (const bus of Object.values(this.buses)) bus.connect(master);

    this.pad = new PadTimeline<Voice>({
      start: (chord, when) => {
        const bank = this.bank;
        if (!bank) return { stop: () => undefined };
        log(this.diagnostics.padChords, chordName(chord));
        return startChordVoice(this.ctx, bank, chord, this.buses.chord, {
          when,
          attack: PAD_ATTACK,
          voice: this.chordVoice,
          modulate: this.modulate,
        });
      },
      stop: (voice, when) => {
        voice.stop(when, PAD_RELEASE);
      },
    });
  }

  get hasSamples(): boolean {
    return this.bank !== null;
  }

  setBank(bank: SampleBank): void {
    this.bank = bank;
    // Start the pad for a chord chosen before the samples were there.
    this.pad.restart(this.ctx.currentTime);
  }

  setVolume(part: Part, value: number, when: number): void {
    this.buses[part].gain.setTargetAtTime(volumeGain(value), when, 0.015);
  }

  /** Sets a part's volume at once (for a render that starts from fixed settings). */
  setVolumeNow(part: Part, value: number): void {
    this.buses[part].gain.value = volumeGain(value);
  }

  // ---- Expression and voices -------------------------------------------------------------------

  /** Vibrato depth (0..1) from `when`, gliding briefly so a trackpad sweep sounds continuous. */
  setVibrato(depth: number, when: number): void {
    this.vibratoDepth.gain.setTargetAtTime(vibratoCents(depth), when, 0.03);
  }

  setVibratoSpeed(speed: number, when: number): void {
    this.vibratoLfo.frequency.setTargetAtTime(vibratoHz(speed), when, 0.05);
  }

  /** Tone (0..1, 0.5 as recorded) from `when`. */
  setTone(tone: number, when: number): void {
    const { lowpass, shelfGain } = toneFilter(tone);
    this.lowpass.frequency.setTargetAtTime(lowpass, when, 0.03);
    this.shelf.gain.setTargetAtTime(shelfGain, when, 0.03);
  }

  /** Sets every expression parameter at once (for a render that starts from fixed settings). */
  setExpressionNow(e: { vibrato: number; vibratoSpeed: number; tone: number }): void {
    this.vibratoDepth.gain.value = vibratoCents(e.vibrato);
    this.vibratoLfo.frequency.value = vibratoHz(e.vibratoSpeed);
    const { lowpass, shelfGain } = toneFilter(e.tone);
    this.lowpass.frequency.value = lowpass;
    this.shelf.gain.value = shelfGain;
  }

  /** The chord sound from `when`: a sounding pad switches to it at once. */
  setChordVoice(voice: ChordVoiceId, when: number): void {
    if (voice === this.chordVoice) return;
    this.chordVoice = voice;
    this.pad.restart(when);
  }

  /** The strumplate sound for notes plucked from now on; ringing notes keep theirs. */
  setHarpVoice(voice: HarpVoiceId): void {
    this.harpVoice = voice;
  }

  private readonly modulate = (detune: AudioParam): (() => void) => {
    this.vibratoDepth.connect(detune);
    return () => {
      this.vibratoDepth.disconnect(detune);
    };
  };

  // ---- Chord pad --------------------------------------------------------------------------------

  /** The chord from `when` on: the pad plays it unless muted, and accompaniment follows it. */
  setChord(chord: Chord | null, when: number): void {
    this.pad.prune(this.ctx.currentTime);
    this.pad.setChord(chord, when);
  }

  /** Mutes the pad from `when` (the rhythm plays the chord as accompaniment instead). */
  setPadMuted(muted: boolean, when: number): void {
    this.pad.setMuted(muted, when);
  }

  chordAt(when: number): Chord | null {
    return this.pad.chordAt(when);
  }

  // ---- Strumplate -------------------------------------------------------------------------------

  playHarpNote(midi: number, when: number): void {
    const voice = this.harpVoice;
    const buffer = this.bank?.harp.get(midi);
    if (!buffer) return;
    const now = this.ctx.currentTime;
    this.harpVoices = this.harpVoices.filter((v) => v.end > now);
    const tau = harpDecay(this.sustain);
    let end = when + (voice === 'omnichord' ? buffer.duration : harpSynthLength(voice));
    if (tau !== null) end = Math.min(end, when + HARP_DECAY_DELAY + tau * 7);

    // A string plucked again cuts its previous sound, like on the instrument. Usually the earlier
    // voice is the older one; a voice already scheduled for later cuts this one when it starts.
    let cutAt: number | null = null;
    for (const v of this.harpVoices) {
      if (v.midi !== midi) continue;
      if (v.start <= when) this.fadeHarpVoice(v, when, HARP_CHOKE);
      else cutAt = Math.min(cutAt ?? Infinity, v.start);
    }
    this.harpVoices = this.harpVoices.filter((v) => v.end > when || v.start > when);
    while (this.harpVoices.length >= MAX_HARP_VOICES) {
      const oldest = this.harpVoices.shift();
      if (oldest) this.fadeHarpVoice(oldest, when, HARP_CHOKE);
    }

    const gain = new GainNode(this.ctx, { gain: 1 });
    gain.connect(this.buses.harp);
    if (tau !== null) gain.gain.setTargetAtTime(0, when + HARP_DECAY_DELAY, tau);
    let sources: AudioScheduledSourceNode[];
    if (voice === 'omnichord') {
      const source = new AudioBufferSourceNode(this.ctx, { buffer });
      source.connect(gain);
      const detach = this.modulate(source.detune);
      source.addEventListener('ended', detach);
      source.start(when);
      source.stop(end);
      sources = [source];
    } else {
      sources = startHarpSynth(this.ctx, voice, midi, gain, when, end, this.modulate);
    }
    const harpVoice: HarpVoice = { midi, sources, gain, start: when, tau, end };
    this.harpVoices.push(harpVoice);
    if (cutAt !== null) this.fadeHarpVoice(harpVoice, cutAt, HARP_CHOKE);
    log(this.diagnostics.harpNotes, midi);
    log(this.diagnostics.harpTimes, when);
  }

  /** Fades every strumplate voice from `when`; voices scheduled later never sound. */
  silenceHarp(when: number): void {
    for (const v of this.harpVoices) this.fadeHarpVoice(v, when, 0.03);
    this.harpVoices = [];
  }

  /** Cancels strumplate voices scheduled to start after `when`; sounding ones ring on. */
  cancelHarpAfter(when: number): void {
    this.harpVoices = this.harpVoices.filter((v) => {
      if (v.start <= when) return true;
      this.fadeHarpVoice(v, v.start, 0);
      return false;
    });
  }

  // ---- Rhythm -----------------------------------------------------------------------------------

  playRhythmEvent(event: LoopEvent, when: number, bpm: number, patternIndex: number): void {
    const bank = this.bank;
    if (!bank) return;
    this.diagnostics.rhythmEvents++;
    const quarter = 60 / bpm;
    switch (event.kind) {
      case 'slice': {
        const buffer = bank.rhythms[patternIndex];
        if (buffer) playSlice(this.ctx, buffer, this.buses.rhythm, event, when, bpm);
        return;
      }
      case 'bass': {
        const chord = this.chordAt(when);
        if (!chord) return;
        const midi = bassNote(ROOT_PITCH_CLASS[chord.root], event.degree);
        playBass(this.ctx, this.buses.chord, midi, when, event.length * quarter);
        return;
      }
      case 'chord': {
        const chord = this.chordAt(when);
        if (!chord) return;
        const voice = startChordVoice(this.ctx, bank, chord, this.buses.chord, {
          when,
          offset: STAB_OFFSET,
          attack: 0.006,
          highpass: 180,
          voice: this.chordVoice,
          modulate: this.modulate,
        });
        voice.stop(when + event.length * quarter, 0.05);
        return;
      }
    }
  }

  // ---- Internals --------------------------------------------------------------------------------

  private fadeHarpVoice(v: HarpVoice, t: number, fade: number): void {
    if (t >= v.end) return;
    // The envelope level at t, computed rather than read: reading the parameter gives its value
    // now, which is wrong for a fade scheduled in the future.
    const level =
      v.tau === null || t <= v.start + HARP_DECAY_DELAY
        ? 1
        : Math.exp(-(t - v.start - HARP_DECAY_DELAY) / v.tau);
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(level, t);
    v.gain.gain.linearRampToValueAtTime(0, t + fade);
    v.end = t + fade;
    for (const source of v.sources) {
      try {
        source.stop(t + fade + 0.005);
      } catch {
        // Browsers that allow only one stop() keep the earlier stop time.
      }
    }
  }
}

function log<T>(list: T[], value: T): void {
  list.push(value);
  if (list.length > DIAGNOSTICS_LIMIT) list.shift();
}
