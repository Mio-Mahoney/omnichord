// The Web Audio implementation of the instrument's sound engine.
//
// Signal flow:  voices -> part bus (chord | harp | rhythm) -> master -> limiter -> speakers
//
// The engine keeps the "desired" musical state (chord, rhythm on/off, pattern, tempo ...) even before
// the samples are loaded, and applies it as soon as they are, so input during loading is not lost.

import { ROOT_PITCH_CLASS, chordEquals, chordName, type Chord } from '../music/theory';
import type { Part, SoundEngine } from '../instrument/Instrument';
import { loadSamples, type SampleBank } from './loader';
import { RHYTHMS, bassNote, loopEvents, type LoopEvent } from './rhythm';
import { RhythmScheduler } from './scheduler';
import { playBass, playSlice, startChordVoice, type Voice } from './voices';
import manifest from './sampleManifest.json';

export type LoadStatus =
  | { readonly state: 'loading'; readonly loaded: number; readonly total: number }
  | { readonly state: 'ready' }
  | { readonly state: 'error'; readonly message: string };

interface HarpVoice {
  readonly midi: number;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly end: number;
}

const PAD_ATTACK = 0.012;
const PAD_RELEASE = 0.06;
const HARP_CHOKE = 0.015;
const MAX_HARP_VOICES = 36;
const STAB_OFFSET = 1.3; // seconds into a chord loop: past any onset, in the steady part

export interface Diagnostics {
  harpNotes: number[];
  padChords: string[];
  rhythmEvents: number;
  decoderDelay: number | null;
}

export class WebAudioEngine implements SoundEngine {
  readonly ctx: AudioContext;
  readonly diagnostics: Diagnostics = { harpNotes: [], padChords: [], rhythmEvents: 0, decoderDelay: null };
  private readonly buses: Record<Part, GainNode>;
  private bank: SampleBank | null = null;
  private status: LoadStatus = { state: 'loading', loaded: 0, total: 1 };
  private readonly statusListeners = new Set<(status: LoadStatus) => void>();

  private chord: Chord | null = null;
  private pad: { chord: Chord; voice: Voice } | null = null;
  private accompaniment = true;
  private rhythmPlaying = false;
  private patternIndex = 0;
  private tempo = 101;
  private sustain = 0.7;
  private harpVoices: HarpVoice[] = [];
  private readonly scheduler: RhythmScheduler;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly patternCache = new Map<string, { events: LoopEvent[]; quarters: number }>();

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const limiter = new DynamicsCompressorNode(this.ctx, {
      threshold: -3,
      knee: 3,
      ratio: 12,
      attack: 0.002,
      release: 0.15,
    });
    limiter.connect(this.ctx.destination);
    const master = new GainNode(this.ctx, { gain: 0.9 });
    master.connect(limiter);
    this.buses = {
      chord: new GainNode(this.ctx),
      harp: new GainNode(this.ctx),
      rhythm: new GainNode(this.ctx),
    };
    for (const bus of Object.values(this.buses)) bus.connect(master);

    this.scheduler = new RhythmScheduler({
      now: () => this.ctx.currentTime,
      pattern: (index) => this.pattern(index),
      play: (event, when, bpm, index) => {
        this.playRhythmEvent(event, when, bpm, index);
      },
    });
    document.addEventListener('visibilitychange', () => {
      // Background tabs run timers about once a second: schedule further ahead there.
      this.scheduler.lookahead = document.hidden ? 1.5 : 0.08;
    });
  }

  // ---- Loading and unlocking --------------------------------------------------------------------

  async load(baseUrl: string): Promise<void> {
    try {
      this.bank = await loadSamples(this.ctx, baseUrl, (loaded, total) => {
        this.setStatus({ state: 'loading', loaded, total });
      });
      this.diagnostics.decoderDelay = this.bank.decoderDelay;
      this.setStatus({ state: 'ready' });
      this.updatePad();
      if (this.rhythmPlaying) this.startScheduler();
    } catch (error) {
      this.setStatus({ state: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  }

  /** Must be called from a user gesture (key press, tap): browsers keep audio locked until then. */
  unlock(): void {
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  getStatus = (): LoadStatus => this.status;

  subscribeStatus = (listener: (status: LoadStatus) => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  // ---- SoundEngine ------------------------------------------------------------------------------

  setChord(chord: Chord | null): void {
    this.chord = chord;
    this.updatePad();
  }

  playHarpNote(midi: number): void {
    const buffer = this.bank?.harp.get(midi);
    if (!buffer) return;
    const t = this.ctx.currentTime;
    // A string plucked again cuts its previous sound, like on the instrument.
    for (const v of this.harpVoices) if (v.midi === midi) this.fadeHarpVoice(v, t, HARP_CHOKE);
    this.harpVoices = this.harpVoices.filter((v) => v.midi !== midi && v.end > t);
    while (this.harpVoices.length >= MAX_HARP_VOICES) {
      const oldest = this.harpVoices.shift();
      if (oldest) this.fadeHarpVoice(oldest, t, HARP_CHOKE);
    }

    const gain = new GainNode(this.ctx, { gain: 1 });
    const source = new AudioBufferSourceNode(this.ctx, { buffer });
    source.connect(gain).connect(this.buses.harp);
    let end = t + buffer.duration;
    if (this.sustain < 0.98) {
      // Sustain sets how fast the note dies away: 60 ms at 0, about 1.4 s near the top.
      const tau = 0.06 * 25 ** this.sustain;
      gain.gain.setTargetAtTime(0, t + 0.02, tau);
      end = Math.min(end, t + 0.02 + tau * 7);
    }
    source.start(t);
    source.stop(end);
    this.harpVoices.push({ midi, source, gain, end });
    this.diagnostics.harpNotes.push(midi);
    if (this.diagnostics.harpNotes.length > 256) this.diagnostics.harpNotes.shift();
  }

  silenceHarp(): void {
    const t = this.ctx.currentTime;
    for (const v of this.harpVoices) this.fadeHarpVoice(v, t, 0.03);
    this.harpVoices = [];
  }

  setVolume(part: Part, value: number): void {
    // Square law feels even across the control's range; 0.8 is about unity.
    const gain = 1.5 * value * value;
    this.buses[part].gain.setTargetAtTime(gain, this.ctx.currentTime, 0.015);
  }

  setSustain(value: number): void {
    this.sustain = value;
  }

  setRhythmPlaying(playing: boolean): void {
    if (this.rhythmPlaying === playing) return;
    this.rhythmPlaying = playing;
    if (playing) this.startScheduler();
    else this.stopScheduler();
    this.updatePad();
  }

  setRhythmPattern(index: number): void {
    this.patternIndex = index;
    this.scheduler.setPattern(index);
  }

  setTempo(bpm: number): void {
    this.tempo = bpm;
    this.scheduler.setTempo(bpm);
  }

  setAccompaniment(on: boolean): void {
    this.accompaniment = on;
    this.patternCache.clear();
    if (this.scheduler.isPlaying) {
      // Pick up the new event list from the next quarter note.
      this.scheduler.setPattern(this.patternIndex);
    }
    this.updatePad();
  }

  // ---- Internals --------------------------------------------------------------------------------

  /** The held chord sounds as a sustained pad, unless the rhythm is playing it as accompaniment. */
  private updatePad(): void {
    const target = this.rhythmPlaying && this.accompaniment ? null : this.chord;
    if (chordEquals(this.pad?.chord ?? null, target)) return;
    const t = this.ctx.currentTime;
    this.pad?.voice.stop(t, PAD_RELEASE);
    this.pad = null;
    if (!target || !this.bank) return;
    const voice = startChordVoice(this.ctx, this.bank, target, this.buses.chord, {
      when: t,
      attack: PAD_ATTACK,
    });
    this.pad = { chord: target, voice };
    this.diagnostics.padChords.push(chordName(target));
    if (this.diagnostics.padChords.length > 256) this.diagnostics.padChords.shift();
  }

  private fadeHarpVoice(v: HarpVoice, t: number, fade: number): void {
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.linearRampToValueAtTime(0, t + fade);
    try {
      v.source.stop(t + fade + 0.005);
    } catch {
      // Already stopped.
    }
  }

  private startScheduler(): void {
    if (!this.bank || this.scheduler.isPlaying) return;
    this.scheduler.start(this.patternIndex, this.tempo);
    this.timer = setInterval(() => {
      this.scheduler.tick();
    }, 20);
  }

  private stopScheduler(): void {
    this.scheduler.stop();
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private pattern(index: number) {
    const key = `${index}:${this.accompaniment}`;
    let p = this.patternCache.get(key);
    const rhythm = RHYTHMS[index];
    if (!p && rhythm) {
      p = { events: loopEvents(rhythm, manifest.sampleRate, this.accompaniment), quarters: rhythm.quarters };
      this.patternCache.set(key, p);
    }
    return p ?? { events: [], quarters: 4 };
  }

  private playRhythmEvent(event: LoopEvent, when: number, bpm: number, patternIndex: number): void {
    const bank = this.bank;
    if (!bank) return;
    this.diagnostics.rhythmEvents++;
    const quarter = 60 / bpm;
    switch (event.kind) {
      case 'slice': {
        const buffer = bank.rhythms[patternIndex];
        if (!buffer) return;
        playSlice(this.ctx, buffer, this.buses.rhythm, event, when, bpm);
        return;
      }
      case 'bass': {
        if (!this.chord) return;
        const midi = bassNote(ROOT_PITCH_CLASS[this.chord.root], event.degree);
        playBass(this.ctx, this.buses.chord, midi, when, event.length * quarter);
        return;
      }
      case 'chord': {
        if (!this.chord) return;
        const voice = startChordVoice(this.ctx, bank, this.chord, this.buses.chord, {
          when,
          offset: STAB_OFFSET,
          attack: 0.006,
          highpass: 180,
        });
        voice.stop(when + event.length * quarter, 0.05);
        return;
      }
    }
  }

  private setStatus(status: LoadStatus): void {
    this.status = status;
    for (const listener of this.statusListeners) listener(status);
  }
}
