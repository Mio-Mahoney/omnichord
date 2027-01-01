// The instrument's state machine. It knows which inputs are held (every keyboard key, mouse button
// and touch is tracked separately, so any number of keys can be held together), turns held chord
// buttons into a chord, and tells the sound engine what to play. It holds no audio itself, so it is
// unit tested with a fake engine.

import {
  DEFAULT_CHORD,
  STRUM_ZONES,
  buttonId,
  chordEquals,
  resolveChord,
  strumNotes,
  type Chord,
  type ChordButton,
} from '../music/theory';
import type { ChordVoiceId, HarpVoiceId } from '../audio/synthVoices';

export type Part = 'chord' | 'harp' | 'rhythm';

export interface Settings {
  /** 0..1 per part. */
  readonly volumes: Readonly<Record<Part, number>>;
  /** Strumplate note length, 0 (short) .. 1 (full natural decay). */
  readonly sustain: number;
  /** On: a chord keeps sounding after its buttons are released. */
  readonly memory: boolean;
  readonly rhythmIndex: number;
  /** Quarter notes per minute. */
  readonly tempo: number;
  /** Bass and chord play in the rhythm pattern while the rhythm runs. */
  readonly accompaniment: boolean;
  /** The rhythm starts with the next chord button press. */
  readonly syncStart: boolean;
  /** Vibrato depth on chords and strumplate, 0 (none) .. 1 (wide). */
  readonly vibrato: number;
  /** Vibrato speed, 0 (slow) .. 1 (fast). */
  readonly vibratoSpeed: number;
  /** Tone, 0 (dark) .. 0.5 (as recorded) .. 1 (bright). */
  readonly tone: number;
  readonly chordVoice: ChordVoiceId;
  readonly harpVoice: HarpVoiceId;
  /** Two-finger scrolling over the instrument changes vibrato (up/down) and tone (left/right). */
  readonly trackpad: boolean;
  /** Semitones every pitched sound is shifted by, so the nine button roots reach any key. */
  readonly transpose: number;
}

export const DEFAULT_SETTINGS: Settings = {
  volumes: { chord: 0.8, harp: 0.85, rhythm: 0.7 },
  sustain: 0.7,
  memory: true,
  rhythmIndex: 0,
  tempo: 101,
  accompaniment: true,
  syncStart: false,
  vibrato: 0,
  vibratoSpeed: 0.5,
  tone: 0.5,
  chordVoice: 'omnichord',
  harpVoice: 'omnichord',
  trackpad: true,
  transpose: 0,
};

export const TEMPO_RANGE = { min: 50, max: 200 } as const;
/** A tritone either way: every key is at most six semitones from the buttons. */
export const TRANSPOSE_RANGE = { min: -6, max: 6 } as const;

/** What the instrument needs from the audio side. */
export interface SoundEngine {
  /** The chord that should sound now (as a held pad, or as accompaniment while the rhythm runs). */
  setChord(chord: Chord | null): void;
  playHarpNote(midi: number): void;
  silenceHarp(): void;
  setVolume(part: Part, value: number): void;
  setSustain(value: number): void;
  setVibrato(depth: number): void;
  setVibratoSpeed(speed: number): void;
  setTone(tone: number): void;
  setChordVoice(voice: ChordVoiceId): void;
  setHarpVoice(voice: HarpVoiceId): void;
  /** Shifts chords, strumplate and bass by a number of semitones. */
  setTranspose(semitones: number): void;
  setRhythmPlaying(playing: boolean): void;
  setRhythmPattern(index: number): void;
  setTempo(bpm: number): void;
  setAccompaniment(on: boolean): void;
}

export interface InstrumentState {
  /** buttonId of every held chord button. */
  readonly heldButtons: ReadonlySet<string>;
  /** Chord currently sounding (null when silent). */
  readonly soundingChord: Chord | null;
  /** Chord the strumplate plays: the selected chord, or the last one (C major before any press). */
  readonly harpChord: Chord;
  /** For each strumplate zone, whether any input holds it. */
  readonly heldZones: readonly boolean[];
  /** For each zone, how many times it was plucked (lets the UI restart a pluck animation). */
  readonly plucks: readonly number[];
  readonly rhythmPlaying: boolean;
  /** A playing loop sets the chord; the chord buttons do nothing meanwhile. */
  readonly chordsFollowLoop: boolean;
  readonly settings: Settings;
}

/**
 * Chord changes caused by releasing buttons wait this long, so letting go of a combination
 * (say major + 7th for a major 7th) a few milliseconds apart does not flash or latch the
 * intermediate chord.
 */
export const RELEASE_GRACE_MS = 70;

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const browserTimers: Timers = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (handle) => {
    globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

interface HeldButton {
  readonly button: ChordButton;
  readonly sources: Set<string>;
  readonly order: number;
}

export class Instrument {
  private readonly engine: SoundEngine;
  private readonly timers: Timers;
  private readonly onSettingsChange: (settings: Settings) => void;
  private readonly listeners = new Set<() => void>();

  private readonly buttons = new Map<string, HeldButton>();
  private readonly zoneHolders: Set<string>[] = Array.from({ length: STRUM_ZONES }, () => new Set());
  private readonly pointerZones = new Map<string, number>();
  private plucks: number[] = new Array<number>(STRUM_ZONES).fill(0);
  private pressCounter = 0;
  /** The last press before Stop: buttons held since then no longer count towards the chord. */
  private stoppedAt = 0;
  private pendingRelease: unknown = null;

  private soundingChord: Chord | null = null;
  private harpChord: Chord = DEFAULT_CHORD;
  private harpNotes: number[] = strumNotes(DEFAULT_CHORD);
  private rhythmPlaying = false;
  private chordsFollowLoop = false;
  private settings: Settings;
  private snapshot: InstrumentState;

  constructor(
    engine: SoundEngine,
    options: { settings?: Settings; timers?: Timers; onSettingsChange?: (s: Settings) => void } = {},
  ) {
    this.engine = engine;
    this.timers = options.timers ?? browserTimers;
    this.onSettingsChange = options.onSettingsChange ?? (() => undefined);
    this.settings = options.settings ?? DEFAULT_SETTINGS;
    this.snapshot = this.buildSnapshot();
    this.applyAllSettings();
  }

  // ---- Store interface (for React's useSyncExternalStore) ------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): InstrumentState => this.snapshot;

  // ---- Chord buttons -----------------------------------------------------------------------------

  pressChordButton(button: ChordButton, source: string): void {
    const id = buttonId(button);
    const held = this.buttons.get(id);
    if (held) {
      // Already down through another input (say a key and a finger): nothing changes musically.
      held.sources.add(source);
      return;
    }
    this.buttons.set(id, { button, sources: new Set([source]), order: ++this.pressCounter });
    if (this.chordsFollowLoop) {
      this.emit();
      return;
    }
    this.cancelPendingRelease();
    // Sync start: the rhythm starts with this chord. It starts first, so a looper waiting to record
    // starts on the rhythm's first beat, with this chord.
    if (this.settings.syncStart && !this.rhythmPlaying && resolveChord(this.heldInOrder()))
      this.applyRhythmPlaying(true);
    // One update for listeners, with the button and its chord together.
    this.updateChord();
    this.emit();
  }

  releaseChordButton(button: ChordButton, source: string): void {
    const id = buttonId(button);
    const held = this.buttons.get(id);
    if (!held?.sources.delete(source)) return;
    if (held.sources.size > 0) return;
    this.buttons.delete(id);
    if (!this.chordsFollowLoop) this.scheduleReleaseUpdate();
    this.emit();
  }

  // ---- Strumplate ------------------------------------------------------------------------------

  /** Plucks a zone and holds it until released. A source that already holds the zone is ignored. */
  pressZone(zone: number, source: string): void {
    const holders = this.zoneHolders[zone];
    if (!holders || holders.has(source)) return;
    holders.add(source);
    this.pluck(zone);
    this.emit();
  }

  releaseZone(zone: number, source: string): void {
    if (this.zoneHolders[zone]?.delete(source)) this.emit();
  }

  /**
   * Moves a dragging pointer (mouse or finger) to a zone, or off the strumplate (null). Every zone
   * between the previous and the new position is plucked in order, so a fast strum never skips
   * strings even when pointer events arrive far apart.
   */
  movePointer(source: string, zone: number | null): void {
    const previous = this.pointerZones.get(source);
    if (previous === zone) return;
    if (previous !== undefined) this.zoneHolders[previous]?.delete(source);
    if (zone === null) {
      this.pointerZones.delete(source);
      this.emit();
      return;
    }
    if (previous !== undefined) {
      const step = zone > previous ? 1 : -1;
      for (let z = previous + step; z !== zone; z += step) this.pluck(z);
    }
    this.pointerZones.set(source, zone);
    this.zoneHolders[zone]?.add(source);
    this.pluck(zone);
    this.emit();
  }

  // ---- Inputs going away ------------------------------------------------------------------------

  /** Releases everything a single input holds (a lifted finger, a cancelled pointer). */
  releaseSource(source: string): void {
    for (const held of [...this.buttons.values()]) {
      if (held.sources.has(source)) this.releaseChordButton(held.button, source);
    }
    for (const holders of this.zoneHolders) holders.delete(source);
    this.pointerZones.delete(source);
    this.emit();
  }

  /** Releases every input whose source id starts with `prefix` (e.g. all keyboard keys, "k:"). */
  releaseSourcesWithPrefix(prefix: string): void {
    const sources = new Set<string>();
    for (const held of this.buttons.values())
      for (const s of held.sources) if (s.startsWith(prefix)) sources.add(s);
    for (const holders of this.zoneHolders) for (const s of holders) if (s.startsWith(prefix)) sources.add(s);
    for (const s of sources) this.releaseSource(s);
  }

  /** Releases every held input at once, e.g. when the window loses focus and key-ups would be lost. */
  releaseAll(): void {
    if (this.buttons.size === 0 && this.zoneHolders.every((h) => h.size === 0)) return;
    this.buttons.clear();
    for (const holders of this.zoneHolders) holders.clear();
    this.pointerZones.clear();
    this.cancelPendingRelease();
    if (!this.chordsFollowLoop) this.updateChord();
    this.emit();
  }

  /**
   * The Stop button: silences chord, strumplate and rhythm. The harp keeps its chord. Chord buttons
   * still held stay silent until they are pressed again.
   */
  stop(): void {
    this.cancelPendingRelease();
    this.stoppedAt = this.pressCounter;
    this.setSoundingChord(null);
    this.engine.silenceHarp();
    this.applyRhythmPlaying(false);
    this.emit();
  }

  // ---- Controls ---------------------------------------------------------------------------------

  setVolume(part: Part, value: number): void {
    const v = clamp(value, 0, 1);
    this.updateSettings({ volumes: { ...this.settings.volumes, [part]: v } });
    this.engine.setVolume(part, v);
  }

  setSustain(value: number): void {
    const v = clamp(value, 0, 1);
    this.updateSettings({ sustain: v });
    this.engine.setSustain(v);
  }

  setVibrato(value: number): void {
    const v = clamp(value, 0, 1);
    if (v === this.settings.vibrato) return;
    this.updateSettings({ vibrato: v });
    this.engine.setVibrato(v);
  }

  setVibratoSpeed(value: number): void {
    const v = clamp(value, 0, 1);
    this.updateSettings({ vibratoSpeed: v });
    this.engine.setVibratoSpeed(v);
  }

  setTone(value: number): void {
    const v = clamp(value, 0, 1);
    if (v === this.settings.tone) return;
    this.updateSettings({ tone: v });
    this.engine.setTone(v);
  }

  /** Moves vibrato and tone by the given amounts (a trackpad gesture), within their ranges. */
  nudgeExpression(vibrato: number, tone: number): void {
    if (vibrato !== 0) this.setVibrato(this.settings.vibrato + vibrato);
    if (tone !== 0) this.setTone(this.settings.tone + tone);
  }

  setChordVoice(voice: ChordVoiceId): void {
    this.updateSettings({ chordVoice: voice });
    this.engine.setChordVoice(voice);
  }

  setHarpVoice(voice: HarpVoiceId): void {
    this.updateSettings({ harpVoice: voice });
    this.engine.setHarpVoice(voice);
  }

  setTrackpad(on: boolean): void {
    this.updateSettings({ trackpad: on });
  }

  setTranspose(semitones: number): void {
    const v = Math.round(clamp(semitones, TRANSPOSE_RANGE.min, TRANSPOSE_RANGE.max));
    if (v === this.settings.transpose) return;
    this.updateSettings({ transpose: v });
    this.engine.setTranspose(v);
  }

  setMemory(on: boolean): void {
    this.updateSettings({ memory: on });
    // Turning memory off silences a latched chord that is no longer held.
    if (!on && this.buttons.size === 0 && !this.chordsFollowLoop) this.setSoundingChord(null);
    this.emit();
  }

  toggleRhythm(): void {
    this.setRhythmPlaying(!this.rhythmPlaying);
  }

  setRhythmPlaying(playing: boolean): void {
    if (this.rhythmPlaying === playing) return;
    this.applyRhythmPlaying(playing);
    this.emit();
  }

  selectRhythm(index: number): void {
    this.updateSettings({ rhythmIndex: index });
    this.engine.setRhythmPattern(index);
  }

  setTempo(bpm: number): void {
    const v = Math.round(clamp(bpm, TEMPO_RANGE.min, TEMPO_RANGE.max));
    this.updateSettings({ tempo: v });
    this.engine.setTempo(v);
  }

  setAccompaniment(on: boolean): void {
    this.updateSettings({ accompaniment: on });
    this.engine.setAccompaniment(on);
  }

  setSyncStart(on: boolean): void {
    this.updateSettings({ syncStart: on });
  }

  // ---- Looper (see LoopHost) -----------------------------------------------------------------------

  setChordsFollowLoop(on: boolean): void {
    if (this.chordsFollowLoop === on) return;
    this.chordsFollowLoop = on;
    this.cancelPendingRelease();
    // Back in charge: buttons still held set the chord.
    if (!on) this.updateChord();
    this.emit();
  }

  /** The loop's chord (already scheduled in the engine): what the display shows and the harp plays. */
  followLoopChord(chord: Chord | null): void {
    if (chord) this.setHarpChord(chord);
    if (chordEquals(this.soundingChord, chord)) return;
    this.soundingChord = chord;
    this.emit();
  }

  isRhythmPlaying(): boolean {
    return this.rhythmPlaying;
  }

  rhythmSettings(): { index: number; tempo: number; accompaniment: boolean } {
    const s = this.settings;
    return { index: s.rhythmIndex, tempo: s.tempo, accompaniment: s.accompaniment };
  }

  applyRhythmSettings(r: { index: number; tempo: number; accompaniment: boolean }): void {
    this.selectRhythm(r.index);
    this.setTempo(r.tempo);
    this.setAccompaniment(r.accompaniment);
  }

  /** Releases timers; the instance must not be used afterwards. */
  dispose(): void {
    this.cancelPendingRelease();
    this.listeners.clear();
  }

  // ---- Internals --------------------------------------------------------------------------------

  private pluck(zone: number): void {
    const midi = this.harpNotes[zone];
    if (midi === undefined) return;
    this.engine.playHarpNote(midi);
    this.plucks = this.plucks.map((count, z) => (z === zone ? count + 1 : count));
  }

  private heldInOrder(): ChordButton[] {
    return [...this.buttons.values()]
      .filter((h) => h.order > this.stoppedAt)
      .sort((a, b) => a.order - b.order)
      .map((h) => h.button);
  }

  /** Starts or stops the rhythm without telling listeners, for changes that come with others. */
  private applyRhythmPlaying(playing: boolean): void {
    if (this.rhythmPlaying === playing) return;
    this.rhythmPlaying = playing;
    this.engine.setRhythmPlaying(playing);
  }

  private updateChord(): void {
    const selected = resolveChord(this.heldInOrder());
    if (selected) {
      this.setHarpChord(selected);
      this.setSoundingChord(selected);
    } else if (!this.settings.memory) {
      this.setSoundingChord(null);
    }
  }

  private scheduleReleaseUpdate(): void {
    this.cancelPendingRelease();
    this.pendingRelease = this.timers.setTimeout(() => {
      this.pendingRelease = null;
      this.updateChord();
      this.emit();
    }, RELEASE_GRACE_MS);
  }

  private cancelPendingRelease(): void {
    if (this.pendingRelease !== null) {
      this.timers.clearTimeout(this.pendingRelease);
      this.pendingRelease = null;
    }
  }

  private setHarpChord(chord: Chord): void {
    if (chordEquals(this.harpChord, chord)) return;
    this.harpChord = chord;
    this.harpNotes = strumNotes(chord);
  }

  private setSoundingChord(chord: Chord | null): void {
    if (chordEquals(this.soundingChord, chord)) return;
    this.soundingChord = chord;
    this.engine.setChord(chord);
  }

  private updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.onSettingsChange(this.settings);
    this.emit();
  }

  private applyAllSettings(): void {
    const s = this.settings;
    for (const part of ['chord', 'harp', 'rhythm'] as const) this.engine.setVolume(part, s.volumes[part]);
    this.engine.setSustain(s.sustain);
    this.engine.setVibrato(s.vibrato);
    this.engine.setVibratoSpeed(s.vibratoSpeed);
    this.engine.setTone(s.tone);
    this.engine.setChordVoice(s.chordVoice);
    this.engine.setHarpVoice(s.harpVoice);
    this.engine.setTranspose(s.transpose);
    this.engine.setRhythmPattern(s.rhythmIndex);
    this.engine.setTempo(s.tempo);
    this.engine.setAccompaniment(s.accompaniment);
  }

  private buildSnapshot(): InstrumentState {
    return {
      heldButtons: new Set(this.buttons.keys()),
      soundingChord: this.soundingChord,
      harpChord: this.harpChord,
      heldZones: this.zoneHolders.map((h) => h.size > 0),
      plucks: this.plucks,
      rhythmPlaying: this.rhythmPlaying,
      chordsFollowLoop: this.chordsFollowLoop,
      settings: this.settings,
    };
  }

  private emit(): void {
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) listener();
  }
}

function clamp(v: number, min: number, max: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
}
