// The live sound engine: an AudioContext playing the SoundGraph, the shared transport, and the
// rhythm section on it.
//
// The engine keeps the "desired" musical state (chord, rhythm on/off, pattern, tempo ...) even before
// the samples are loaded, and applies it as soon as they are, so input during loading is not lost.

import type { Chord } from '../music/theory';
import type { Part, SoundEngine } from '../instrument/Instrument';
import { SoundGraph, type Diagnostics } from './graph';
import { loadSamples, type SampleBank } from './loader';
import { RhythmTrack, rhythmPattern, type Pattern } from './rhythmTrack';
import type { ChordVoiceId, HarpVoiceId } from './synthVoices';
import type { MixSettings } from './render';
import { taskClock } from './taskClock';
import { Transport } from './transport';

export type LoadStatus =
  | { readonly state: 'loading'; readonly loaded: number; readonly total: number }
  | { readonly state: 'ready' }
  | { readonly state: 'error'; readonly message: string };

export type { Diagnostics };

const FOREGROUND_LOOKAHEAD = 0.08;
// Background tabs run timers about once a second: schedule further ahead there.
const BACKGROUND_LOOKAHEAD = 1.5;

export class WebAudioEngine implements SoundEngine {
  readonly ctx: AudioContext;
  readonly graph: SoundGraph;
  readonly transport: Transport;
  private readonly clock: () => number;
  private bank: SampleBank | null = null;
  private sampleUrl: string | null = null;
  private status: LoadStatus = { state: 'loading', loaded: 0, total: 1 };
  private readonly statusListeners = new Set<(status: LoadStatus) => void>();

  private readonly rhythm: RhythmTrack;
  private readonly patternCache = new Map<string, Pattern>();
  private rhythmPlaying = false;
  private accompaniment = true;
  private patternIndex = 0;
  private readonly volumes: Record<Part, number> = { chord: 0.8, harp: 0.85, rhythm: 0.7 };
  private readonly sound = {
    vibrato: 0,
    vibratoSpeed: 0.5,
    tone: 0.5,
    chordVoice: 'omnichord' as ChordVoiceId,
    harpVoice: 'omnichord' as HarpVoiceId,
  };
  private readonly rhythmStartListeners = new Set<(start: number, bar: number) => void>();

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const ctx = this.ctx;
    this.clock = taskClock(() => ctx.currentTime);
    this.graph = new SoundGraph(this.ctx);
    this.transport = new Transport({
      now: () => this.now(),
      interval: {
        set: (fn, ms) => setInterval(fn, ms),
        clear: (handle) => {
          clearInterval(handle as ReturnType<typeof setInterval>);
        },
      },
    });
    this.rhythm = new RhythmTrack({
      pattern: (index) => this.pattern(index),
      play: (event, when, bpm, index) => {
        this.graph.playRhythmEvent(event, when, bpm, index);
      },
    });
    document.addEventListener('visibilitychange', () => {
      this.transport.lookahead = document.hidden ? BACKGROUND_LOOKAHEAD : FOREGROUND_LOOKAHEAD;
    });
  }

  get diagnostics(): Diagnostics {
    return this.graph.diagnostics;
  }

  /** The loaded samples, or null while loading. */
  get samples(): SampleBank | null {
    return this.bank;
  }

  // ---- Loading and unlocking --------------------------------------------------------------------

  async load(baseUrl: string): Promise<void> {
    this.sampleUrl = baseUrl;
    try {
      this.bank = await loadSamples(this.ctx, baseUrl, (loaded, total) => {
        this.setStatus({ state: 'loading', loaded, total });
      });
      this.graph.diagnostics.decoderDelay = this.bank.decoderDelay;
      this.graph.setBank(this.bank);
      if (this.rhythmPlaying) this.startRhythm();
      this.setStatus({ state: 'ready' });
    } catch (error) {
      this.setStatus({ state: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  }

  /** Loads the samples again after a failure. */
  retryLoad(): void {
    if (this.status.state === 'error' && this.sampleUrl !== null) void this.load(this.sampleUrl);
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

  /** The audio clock, read once per task (see taskClock). */
  now(): number {
    return this.clock();
  }

  // ---- SoundEngine (live input: everything happens now) ------------------------------------------

  setChord(chord: Chord | null): void {
    this.graph.setChord(chord, this.now());
  }

  playHarpNote(midi: number): void {
    this.graph.playHarpNote(midi, this.now());
  }

  silenceHarp(): void {
    this.graph.silenceHarp(this.now());
  }

  setVolume(part: Part, value: number): void {
    this.volumes[part] = value;
    this.graph.setVolume(part, value, this.now());
  }

  setSustain(value: number): void {
    this.graph.sustain = value;
  }

  setVibrato(depth: number): void {
    this.sound.vibrato = depth;
    this.graph.setVibrato(depth, this.now());
  }

  setVibratoSpeed(speed: number): void {
    this.sound.vibratoSpeed = speed;
    this.graph.setVibratoSpeed(speed, this.now());
  }

  setTone(tone: number): void {
    this.sound.tone = tone;
    this.graph.setTone(tone, this.now());
  }

  setChordVoice(voice: ChordVoiceId): void {
    this.sound.chordVoice = voice;
    this.graph.setChordVoice(voice, this.now());
  }

  setHarpVoice(voice: HarpVoiceId): void {
    this.sound.harpVoice = voice;
    this.graph.setHarpVoice(voice);
  }

  setTranspose(semitones: number): void {
    this.graph.setTranspose(semitones, this.now());
  }

  setRhythmPlaying(playing: boolean): void {
    if (this.rhythmPlaying === playing) return;
    this.rhythmPlaying = playing;
    if (playing) this.startRhythm();
    else this.stopRhythm();
  }

  setRhythmPattern(index: number): void {
    this.patternIndex = index;
    if (this.transport.has(this.rhythm)) this.rhythm.change(index, this.transport.horizon);
  }

  setTempo(bpm: number): void {
    this.transport.setTempo(bpm);
  }

  setAccompaniment(on: boolean): void {
    if (this.accompaniment === on) return;
    this.accompaniment = on;
    if (!this.transport.has(this.rhythm)) return;
    // The pattern's events change from the next quarter note, and the pad with them.
    const at = this.rhythm.change(this.patternIndex, this.transport.horizon);
    this.graph.setPadMuted(on, Math.max(this.now(), this.transport.timeAt(at)));
  }

  // ---- Scheduling ahead (the looper) ---------------------------------------------------------------

  scheduleHarpNote(midi: number, when: number): void {
    this.graph.playHarpNote(midi, when);
  }

  scheduleChord(chord: Chord | null, when: number): void {
    this.graph.setChord(chord, when);
  }

  onRhythmStart(listener: (start: number, bar: number) => void): () => void {
    this.rhythmStartListeners.add(listener);
    return () => this.rhythmStartListeners.delete(listener);
  }

  /** Cancels strumplate notes scheduled after `when`. */
  cancelHarpAfter(when: number): void {
    this.graph.cancelHarpAfter(when);
  }

  /** Current settings, for rendering a take with the same sound. */
  mixSettings(): MixSettings {
    return {
      volumes: { ...this.volumes },
      sustain: this.graph.sustain,
      transpose: this.graph.transpose,
      ...this.sound,
    };
  }

  // ---- Internals --------------------------------------------------------------------------------

  private startRhythm(): void {
    if (!this.bank || this.transport.has(this.rhythm)) return;
    // On a bar line of a playing loop, or right away.
    const start = this.transport.startPosition();
    this.rhythm.start(this.patternIndex, start);
    this.transport.add(this.rhythm);
    const bar = this.rhythm.grid()?.bar ?? 4;
    for (const listener of this.rhythmStartListeners) listener(start, bar);
    if (this.accompaniment) this.graph.setPadMuted(true, this.transport.timeAt(start));
  }

  private stopRhythm(): void {
    this.rhythm.stop();
    this.transport.remove(this.rhythm);
    // Drums and accompaniment already scheduled ahead (up to the lookahead) must not play on.
    const now = this.now();
    this.graph.cancelRhythmAfter(now);
    this.graph.setPadMuted(false, now);
  }

  private pattern(index: number): Pattern {
    const key = `${index}:${this.accompaniment}`;
    let p = this.patternCache.get(key);
    if (!p) {
      p = rhythmPattern(index, this.accompaniment);
      this.patternCache.set(key, p);
    }
    return p;
  }

  private setStatus(status: LoadStatus): void {
    this.status = status;
    for (const listener of this.statusListeners) listener(status);
  }
}
