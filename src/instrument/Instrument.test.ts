import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Chord, ChordButton } from '../music/theory';
import {
  DEFAULT_SETTINGS,
  Instrument,
  RELEASE_GRACE_MS,
  type Settings,
  type SoundEngine,
} from './Instrument';

class FakeEngine implements SoundEngine {
  chords: (Chord | null)[] = [];
  notes: number[] = [];
  silenced = 0;
  rhythm: boolean[] = [];
  vibrato: number[] = [];
  tone: number[] = [];
  transposes: number[] = [];
  setChord(chord: Chord | null) {
    this.chords.push(chord);
  }
  playHarpNote(midi: number) {
    this.notes.push(midi);
  }
  silenceHarp() {
    this.silenced++;
  }
  setVolume() {}
  setSustain() {}
  setVibrato(depth: number) {
    this.vibrato.push(depth);
  }
  setVibratoSpeed() {}
  setTone(tone: number) {
    this.tone.push(tone);
  }
  setChordVoice() {}
  setHarpVoice() {}
  setTranspose(semitones: number) {
    this.transposes.push(semitones);
  }
  setRhythmPlaying(playing: boolean) {
    this.rhythm.push(playing);
  }
  setRhythmPattern() {}
  setTempo() {}
  setAccompaniment() {}
  get chord() {
    return this.chords.at(-1) ?? null;
  }
}

const C_MAJOR = [55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100];
const G7 = [55, 59, 65, 67, 71, 77, 79, 83, 89, 91, 95, 101];
const cMaj: ChordButton = { root: 'C', row: 'major' };
const cMin: ChordButton = { root: 'C', row: 'minor' };
const c7: ChordButton = { root: 'C', row: 'seventh' };
const g7: ChordButton = { root: 'G', row: 'seventh' };

function setup(settings: Partial<Settings> = {}) {
  const engine = new FakeEngine();
  const instrument = new Instrument(engine, {
    settings: { ...DEFAULT_SETTINGS, ...settings },
    timers: {
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (h) => {
        clearTimeout(h as number);
      },
    },
  });
  return { engine, instrument };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('strumplate', () => {
  it('plays C major before any chord is chosen', () => {
    const { engine, instrument } = setup();
    instrument.pressZone(0, 'k:Digit1');
    instrument.pressZone(11, 'k:Equal');
    expect(engine.notes).toEqual([C_MAJOR[0], C_MAJOR[11]]);
    expect(engine.chords).toEqual([]); // the pad stays silent
  });

  it('does not retrigger a zone held by the same input (key repeat)', () => {
    const { engine, instrument } = setup();
    for (let i = 0; i < 10; i++) instrument.pressZone(6, 'k:Digit7');
    expect(engine.notes).toEqual([C_MAJOR[6]]);
  });

  it('plays every zone of a fast roll, with all keys held together', () => {
    const { engine, instrument } = setup();
    for (let z = 0; z < 6; z++) instrument.pressZone(z, `k:z${z}`);
    expect(engine.notes).toEqual(C_MAJOR.slice(0, 6));
    expect(instrument.getState().heldZones.slice(0, 7)).toEqual([true, true, true, true, true, true, false]);
  });

  it('plucks every zone crossed by a dragged pointer, in order', () => {
    const { engine, instrument } = setup();
    instrument.movePointer('p:1', 2);
    instrument.movePointer('p:1', 7);
    instrument.movePointer('p:1', 5);
    expect(engine.notes).toEqual([2, 3, 4, 5, 6, 7, 6, 5].map((z) => C_MAJOR[z]));
    instrument.movePointer('p:1', null);
    expect(instrument.getState().heldZones.every((h) => !h)).toBe(true);
  });

  it('strums with a held chord key (memory off)', () => {
    const { engine, instrument } = setup({ memory: false });
    instrument.pressChordButton(g7, 'k:KeyB');
    for (let z = 0; z < 3; z++) instrument.pressZone(z, `k:z${z}`);
    expect(engine.notes).toEqual(G7.slice(0, 3));
    expect(engine.chord).toEqual({ root: 'G', quality: 'seventh' });
  });
});

describe('chord buttons', () => {
  it('keeps the chord after release with memory on', () => {
    const { engine, instrument } = setup({ memory: true });
    instrument.pressChordButton(cMaj, 'k');
    instrument.releaseChordButton(cMaj, 'k');
    vi.advanceTimersByTime(RELEASE_GRACE_MS * 2);
    expect(engine.chord).toEqual({ root: 'C', quality: 'major' });
  });

  it('stops the chord on release with memory off, while the harp keeps it', () => {
    const { engine, instrument } = setup({ memory: false });
    instrument.pressChordButton(g7, 'k');
    instrument.releaseChordButton(g7, 'k');
    vi.advanceTimersByTime(RELEASE_GRACE_MS);
    expect(engine.chord).toBeNull();
    instrument.pressZone(0, 'k:Digit1');
    expect(engine.notes).toEqual([G7[0]]);
  });

  it('combines two buttons of one root into a richer chord and strums its notes', () => {
    const { engine, instrument } = setup();
    instrument.pressChordButton(cMaj, 'k:a');
    instrument.pressChordButton(c7, 'k:b');
    expect(engine.chord).toEqual({ root: 'C', quality: 'major7' });
    instrument.pressZone(0, 'k:Digit1');
    instrument.pressZone(1, 'k:Digit2');
    instrument.pressZone(2, 'k:Digit3');
    expect(engine.notes).toEqual([59, 60, 64]); // B3 C4 E4
    instrument.pressChordButton(cMin, 'k:c');
    expect(engine.chord).toEqual({ root: 'C', quality: 'augmented' });
  });

  it('keeps a combination when its buttons are released a few ms apart (memory on)', () => {
    const { engine, instrument } = setup({ memory: true });
    instrument.pressChordButton(cMaj, 'k:a');
    instrument.pressChordButton(c7, 'k:b');
    instrument.releaseChordButton(cMaj, 'k:a');
    vi.advanceTimersByTime(20);
    instrument.releaseChordButton(c7, 'k:b');
    vi.advanceTimersByTime(RELEASE_GRACE_MS * 2);
    expect(engine.chords).toEqual([
      { root: 'C', quality: 'major' },
      { root: 'C', quality: 'major7' },
    ]);
  });

  it('falls back to a still-held chord when the newer one is released (memory off)', () => {
    const { engine, instrument } = setup({ memory: false });
    instrument.pressChordButton(cMaj, 'k:w');
    instrument.pressChordButton(g7, 'k:e');
    expect(engine.chord).toEqual({ root: 'G', quality: 'seventh' });
    instrument.releaseChordButton(g7, 'k:e');
    vi.advanceTimersByTime(RELEASE_GRACE_MS);
    expect(engine.chord).toEqual({ root: 'C', quality: 'major' });
    instrument.pressZone(0, 'k:Digit1');
    expect(engine.notes).toEqual([C_MAJOR[0]]);
  });

  it('switches cleanly on quick presses without leaving extra chords running', () => {
    const { engine, instrument } = setup();
    instrument.pressChordButton(cMaj, 'k:q');
    instrument.releaseChordButton(cMaj, 'k:q');
    instrument.pressChordButton(g7, 'k:w');
    instrument.releaseChordButton(g7, 'k:w');
    instrument.pressChordButton(cMaj, 'k:q');
    instrument.releaseChordButton(cMaj, 'k:q');
    vi.advanceTimersByTime(RELEASE_GRACE_MS * 2);
    // The engine is told about exactly one chord at a time; the last one is C.
    expect(engine.chord).toEqual({ root: 'C', quality: 'major' });
  });

  it('treats the same button held by a key and a finger as one press', () => {
    const { engine, instrument } = setup({ memory: false });
    instrument.pressChordButton(cMaj, 'k:KeyR');
    instrument.pressChordButton(cMaj, 'p:3');
    instrument.releaseChordButton(cMaj, 'k:KeyR');
    vi.advanceTimersByTime(RELEASE_GRACE_MS);
    expect(engine.chord).toEqual({ root: 'C', quality: 'major' });
    instrument.releaseSource('p:3');
    vi.advanceTimersByTime(RELEASE_GRACE_MS);
    expect(engine.chord).toBeNull();
  });

  it('releases everything at once (window blur) without waiting', () => {
    const { engine, instrument } = setup({ memory: false });
    instrument.pressChordButton(cMaj, 'k:a');
    instrument.pressZone(3, 'k:Digit4');
    instrument.releaseAll();
    expect(engine.chord).toBeNull();
    expect(instrument.getState().heldButtons.size).toBe(0);
    expect(instrument.getState().heldZones.some(Boolean)).toBe(false);
  });

  it('turning memory off silences a latched chord', () => {
    const { engine, instrument } = setup({ memory: true });
    instrument.pressChordButton(cMaj, 'k');
    instrument.releaseChordButton(cMaj, 'k');
    vi.advanceTimersByTime(RELEASE_GRACE_MS);
    instrument.setMemory(false);
    expect(engine.chord).toBeNull();
  });
});

describe('rhythm and stop', () => {
  it('sync start begins the rhythm with the next chord press', () => {
    const { engine, instrument } = setup({ syncStart: true });
    instrument.pressZone(0, 'k');
    expect(engine.rhythm).toEqual([]);
    instrument.pressChordButton(cMaj, 'k:r');
    expect(engine.rhythm).toEqual([true]);
    expect(instrument.getState().rhythmPlaying).toBe(true);
  });

  it('sync start tells listeners about the button and its chord in one update', () => {
    const { instrument } = setup({ syncStart: true });
    const seen: unknown[] = [];
    instrument.subscribe(() => {
      const { heldButtons, soundingChord, rhythmPlaying } = instrument.getState();
      seen.push({ held: heldButtons.size, chord: soundingChord?.root, rhythmPlaying });
    });
    instrument.pressChordButton(cMaj, 'k:r');
    expect(seen).toEqual([{ held: 1, chord: 'C', rhythmPlaying: true }]);
  });

  it('buttons held through stop stay silent until pressed again', () => {
    const { engine, instrument } = setup();
    instrument.pressChordButton(cMaj, 'k:r');
    instrument.pressChordButton(g7, 'k:b');
    instrument.stop();
    instrument.releaseChordButton(g7, 'k:b');
    vi.advanceTimersByTime(RELEASE_GRACE_MS + 1);
    expect(engine.chord).toBeNull();
    // A new press plays by itself, without the button held since before.
    instrument.pressChordButton(c7, 'k:v');
    expect(engine.chord).toEqual({ root: 'C', quality: 'seventh' });
    instrument.releaseChordButton(cMaj, 'k:r');
    instrument.pressChordButton(cMaj, 'k:r');
    expect(engine.chord).toEqual({ root: 'C', quality: 'major7' });
  });

  it('stop silences chord, harp and rhythm but keeps the harp chord', () => {
    const { engine, instrument } = setup();
    instrument.pressChordButton(g7, 'k');
    instrument.toggleRhythm();
    instrument.stop();
    expect(engine.chord).toBeNull();
    expect(engine.silenced).toBe(1);
    expect(engine.rhythm).toEqual([true, false]);
    instrument.pressZone(0, 'k:1');
    expect(engine.notes).toEqual([G7[0]]);
  });

  it('clamps tempo and volumes', () => {
    const { instrument } = setup();
    instrument.setTempo(500);
    instrument.setVolume('harp', 2);
    expect(instrument.getState().settings.tempo).toBe(200);
    expect(instrument.getState().settings.volumes.harp).toBe(1);
  });
});

describe('expression', () => {
  it('applies saved vibrato and tone on start, clamps them and nudges within range', () => {
    const { engine, instrument } = setup({ vibrato: 0.2, tone: 0.9 });
    expect(engine.vibrato).toEqual([0.2]);
    expect(engine.tone).toEqual([0.9]);
    instrument.nudgeExpression(0.3, 0.3);
    expect(instrument.getState().settings.vibrato).toBeCloseTo(0.5);
    expect(instrument.getState().settings.tone).toBe(1);
    instrument.nudgeExpression(-2, 0);
    expect(instrument.getState().settings.vibrato).toBe(0);
    // Already at the end of its range: the engine is not called again.
    instrument.nudgeExpression(-0.1, 0.1);
    expect(engine.vibrato).toEqual([0.2, 0.5, 0]);
    expect(engine.tone).toEqual([0.9, 1]);
  });
});

describe('transpose', () => {
  it('applies the saved transpose on start and clamps new values to a tritone either way', () => {
    const { engine, instrument } = setup({ transpose: -2 });
    expect(engine.transposes).toEqual([-2]);
    instrument.setTranspose(9);
    instrument.setTranspose(-7.4);
    instrument.setTranspose(1.6);
    expect(engine.transposes).toEqual([-2, 6, -6, 2]);
    expect(instrument.getState().settings.transpose).toBe(2);
  });

  it('leaves chords and strumplate notes untransposed: the engine shifts what it plays', () => {
    const { engine, instrument } = setup({ transpose: 1 });
    instrument.pressChordButton(cMaj, 'k:KeyR');
    for (let zone = 0; zone < 12; zone++) instrument.pressZone(zone, `z${zone}`);
    expect(engine.chord).toEqual({ root: 'C', quality: 'major' });
    expect(engine.notes).toEqual(C_MAJOR);
  });

  it('does not touch the engine when the value does not change', () => {
    const { engine, instrument } = setup();
    instrument.setTranspose(0);
    expect(engine.transposes).toEqual([0]);
  });
});

describe('following a loop', () => {
  it('locks the chord buttons and plays the loop chord on the strumplate', () => {
    const { engine, instrument } = setup();
    instrument.setChordsFollowLoop(true);
    instrument.followLoopChord({ root: 'G', quality: 'seventh' });
    instrument.pressChordButton(cMaj, 'k:KeyR');
    instrument.releaseChordButton(cMaj, 'k:KeyR');
    vi.advanceTimersByTime(RELEASE_GRACE_MS + 10);
    expect(engine.chords).toEqual([]); // the loop schedules its chords itself
    expect(instrument.getState().soundingChord).toEqual({ root: 'G', quality: 'seventh' });
    for (let zone = 0; zone < 12; zone++) instrument.pressZone(zone, `z${zone}`);
    expect(engine.notes).toEqual(G7);
  });

  it('gives the chord back to held buttons when the loop stops', () => {
    const { engine, instrument } = setup();
    instrument.setChordsFollowLoop(true);
    instrument.pressChordButton(cMaj, 'k:KeyR');
    instrument.followLoopChord(null);
    instrument.setChordsFollowLoop(false);
    expect(engine.chord).toEqual({ root: 'C', quality: 'major' });
  });

  it('sync start starts the rhythm before the chord sounds', () => {
    const engine = new FakeEngine();
    const order: string[] = [];
    engine.setChord = () => order.push('chord');
    engine.setRhythmPlaying = () => order.push('rhythm');
    const instrument = new Instrument(engine, { settings: { ...DEFAULT_SETTINGS, syncStart: true } });
    instrument.pressChordButton(cMaj, 'k:KeyR');
    expect(order).toEqual(['rhythm', 'chord']);
  });
});
