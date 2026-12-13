// Wraps the sound engine the instrument plays through, so the looper hears every live note and
// chord change at the time it sounds. Loop playback talks to the engine directly and is not
// recorded again.

import type { Part, SoundEngine } from '../instrument/Instrument';
import type { Chord } from '../music/theory';
import type { ChordVoiceId, HarpVoiceId } from '../audio/synthVoices';

export interface LiveRecorder {
  recordNote(midi: number, time: number): void;
  recordChord(chord: Chord | null, time: number): void;
}

export class RecordingEngine implements SoundEngine {
  private readonly engine: SoundEngine & { now(): number };
  private readonly recorder: LiveRecorder;

  constructor(engine: SoundEngine & { now(): number }, recorder: LiveRecorder) {
    this.engine = engine;
    this.recorder = recorder;
  }

  setChord(chord: Chord | null): void {
    this.engine.setChord(chord);
    this.recorder.recordChord(chord, this.engine.now());
  }

  playHarpNote(midi: number): void {
    this.engine.playHarpNote(midi);
    this.recorder.recordNote(midi, this.engine.now());
  }

  silenceHarp(): void {
    this.engine.silenceHarp();
  }

  setVolume(part: Part, value: number): void {
    this.engine.setVolume(part, value);
  }

  setSustain(value: number): void {
    this.engine.setSustain(value);
  }

  setVibrato(depth: number): void {
    this.engine.setVibrato(depth);
  }

  setVibratoSpeed(speed: number): void {
    this.engine.setVibratoSpeed(speed);
  }

  setTone(tone: number): void {
    this.engine.setTone(tone);
  }

  setChordVoice(voice: ChordVoiceId): void {
    this.engine.setChordVoice(voice);
  }

  setHarpVoice(voice: HarpVoiceId): void {
    this.engine.setHarpVoice(voice);
  }

  setTranspose(semitones: number): void {
    this.engine.setTranspose(semitones);
  }

  setRhythmPlaying(playing: boolean): void {
    this.engine.setRhythmPlaying(playing);
  }

  setRhythmPattern(index: number): void {
    this.engine.setRhythmPattern(index);
  }

  setTempo(bpm: number): void {
    this.engine.setTempo(bpm);
  }

  setAccompaniment(on: boolean): void {
    this.engine.setAccompaniment(on);
  }
}
