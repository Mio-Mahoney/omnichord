import { describe, expect, it } from 'vitest';
import type { Chord } from '../music/theory';
import { Transport, type Track } from '../audio/transport';
import { Looper, type LoopEngine, type LoopHost, type Timers } from './Looper';
import type { RhythmSettings, Take } from './take';

const C: Chord = { root: 'C', quality: 'major' };
const F: Chord = { root: 'F', quality: 'major' };
const G: Chord = { root: 'G', quality: 'major' };

/** 120 BPM: a quarter note is 0.5 s, a 4/4 bar 2 s. */
const BPM = 120;
const BAR = 4;

function setup() {
  let now = 100;
  const transport = new Transport({ now: () => now });
  transport.setTempo(BPM);

  const timers: { due: number; fn: () => void; id: number }[] = [];
  let nextId = 0;
  const fakeTimers: Timers = {
    setTimeout: (fn, ms) => {
      const id = ++nextId;
      timers.push({ due: now + ms / 1000, fn, id });
      return id;
    },
    clearTimeout: (id) => {
      const i = timers.findIndex((t) => t.id === id);
      if (i >= 0) timers.splice(i, 1);
    },
  };

  const harp: { midi: number; when: number }[] = [];
  const chords: { chord: Chord | null; when: number }[] = [];
  const rhythmListeners = new Set<(start: number, bar: number) => void>();
  // A stand-in for the rhythm section: a track with a 4/4 grid.
  let rhythmStart: number | null = null;
  const rhythmTrack: Track = {
    collect: () => undefined,
    grid: () => (rhythmStart === null ? null : { origin: rhythmStart, bar: BAR }),
    gridPriority: 0,
  };
  const engine: LoopEngine = {
    transport,
    scheduleHarpNote: (midi, when) => harp.push({ midi, when }),
    scheduleChord: (chord, when) => chords.push({ chord, when }),
    cancelHarpAfter: (when) => {
      for (let i = harp.length - 1; i >= 0; i--) if ((harp[i]?.when ?? 0) > when) harp.splice(i, 1);
    },
    onRhythmStart: (l) => {
      rhythmListeners.add(l);
      return () => rhythmListeners.delete(l);
    },
  };

  const followed: (Chord | null)[] = [];
  let locked = false;
  let rhythmPlaying = false;
  let rhythmSettings: RhythmSettings = { index: 0, tempo: BPM, accompaniment: true };
  const host: LoopHost = {
    followLoopChord: (c) => followed.push(c),
    setChordsFollowLoop: (on) => {
      locked = on;
    },
    isRhythmPlaying: () => rhythmPlaying,
    setRhythmPlaying: (on) => {
      if (on === rhythmPlaying) return;
      rhythmPlaying = on;
      if (on) {
        rhythmStart = transport.startPosition();
        transport.add(rhythmTrack);
        for (const l of rhythmListeners) l(rhythmStart, BAR);
      } else {
        rhythmStart = null;
        transport.remove(rhythmTrack);
      }
    },
    rhythmSettings: () => rhythmSettings,
    applyRhythmSettings: (s) => {
      rhythmSettings = s;
    },
  };

  const takes: (Take | null)[] = [];
  const looper = new Looper(engine, { timers: fakeTimers, onTakeChange: (t) => takes.push(t) });
  looper.connect(host);

  /** Advances the clock in 10 ms steps, ticking the transport and firing timers. */
  const run = (seconds: number) => {
    const end = now + seconds;
    while (now < end - 1e-9) {
      now = Math.min(end, now + 0.01);
      transport.tick();
      for (const t of [...timers].sort((a, b) => a.due - b.due)) {
        if (t.due <= now + 1e-9) {
          timers.splice(timers.indexOf(t), 1);
          t.fn();
        }
      }
    }
  };
  /** Plays a live note now (as the instrument would: sound, then record). */
  const note = (midi: number) => {
    looper.recordNote(midi, now);
  };
  const chord = (c: Chord | null) => {
    looper.recordChord(c, now);
  };
  return {
    looper,
    transport,
    host,
    harp,
    chords,
    followed,
    takes,
    run,
    note,
    chord,
    time: () => now,
    locked: () => locked,
    rhythmStart: () => rhythmStart,
    phase: () => looper.getState().phase,
  };
}

/** Times of scheduled notes relative to a reference, rounded to 0.1 ms. */
const relative = (list: { when: number }[], ref: number) =>
  list.map((x) => Math.round((x.when - ref) * 10000) / 10000);

describe('Looper without the rhythm (free loops)', () => {
  it('starts recording with the first note and loops exactly where Rec is pressed', () => {
    const { looper, run, note, harp, time, phase } = setup();
    looper.rec();
    expect(phase()).toBe('armed');
    run(1);
    const t0 = time();
    note(60);
    expect(phase()).toBe('recording');
    run(0.25);
    note(64);
    run(0.5);
    note(67);
    run(0.25);
    looper.rec(); // loop is 1 s long
    expect(phase()).toBe('playing');
    run(2.05);
    // Two more times round, each a copy of the pass, starting the moment Rec was pressed.
    expect(harp.map((h) => h.midi)).toEqual([60, 64, 67, 60, 64, 67, 60]);
    expect(relative(harp, t0)).toEqual([1, 1.25, 1.75, 2, 2.25, 2.75, 3]);
  });

  it('does not start recording when a chord is released (memory off)', () => {
    const { looper, run, chord, phase } = setup();
    chord(C);
    looper.rec();
    run(0.5);
    chord(null);
    expect(phase()).toBe('armed');
    chord(F);
    expect(phase()).toBe('recording');
  });

  it('takes a second press within 0.4 s as a double press and keeps recording', () => {
    const { looper, run, note, phase } = setup();
    looper.rec();
    note(60);
    run(0.2);
    looper.rec();
    expect(phase()).toBe('recording');
    run(0.5);
    looper.rec();
    expect(phase()).toBe('playing');
  });

  it('records chord changes and plays them with the chord buttons locked', () => {
    const { looper, run, chord, note, chords, followed, locked, time } = setup();
    chord(C); // before arming: the chord sounding when recording starts
    looper.rec();
    run(0.1);
    const t0 = time();
    note(60);
    run(0.5);
    chord(F);
    run(0.5);
    looper.rec(); // 1 s loop: C, then F from 0.5 s
    expect(locked()).toBe(true);
    run(1.2);
    expect(relative(chords, t0)).toEqual([1, 1.5, 2]);
    expect(chords.map((c) => c.chord)).toEqual([C, F, C]);
    expect(followed).toEqual([C, F, C]);
  });

  it('a take without chord changes leaves the chord buttons free', () => {
    const { looper, run, chord, note, locked } = setup();
    chord(C);
    looper.rec();
    note(60);
    run(0.6);
    looper.rec();
    expect(locked()).toBe(false);
    expect(looper.getState().take?.chords).toEqual([]);
  });

  it('stopping unlocks the chords, silences the loop chord and cancels notes scheduled ahead', () => {
    const { looper, run, chord, note, chords, harp, locked, time, phase } = setup();
    looper.rec();
    chord(C);
    note(60);
    run(1);
    looper.rec();
    run(0.95); // the next time round is scheduled ahead
    const scheduled = harp.length;
    looper.togglePlay();
    expect(phase()).toBe('stopped');
    expect(locked()).toBe(false);
    expect(chords.at(-1)).toEqual({ chord: null, when: time() });
    expect(harp.length).toBeLessThan(scheduled);
    run(3);
    expect(harp.every((h) => h.when <= time())).toBe(true);
  });
});

describe('Looper with the rhythm', () => {
  it('waits for the next bar line, then records whole bars', () => {
    const { looper, host, run, note, rhythmStart, transport, phase } = setup();
    host.setRhythmPlaying(true);
    run(0.7); // into the first bar
    looper.rec();
    expect(phase()).toBe('armed');
    note(50); // before the bar line: not recorded
    run(1.4); // past the bar line at 2 s
    expect(phase()).toBe('recording');
    const start = (rhythmStart() ?? 0) + BAR;
    expect(transport.position()).toBeGreaterThan(start);
    note(60);
    run(2 * 2 - 0.3 - 0.1); // almost two bars
    looper.rec(); // rounds to two bars
    run(0.4);
    const take = looper.getState().take;
    expect(take?.length).toBe(2 * BAR);
    expect(take?.bar).toBe(BAR);
    expect(take?.layers[0]?.map((n) => n.midi)).toEqual([60]);
  });

  it('a late press rounds back to the bar line and wraps what was played after it', () => {
    const { looper, host, run, note, harp, time } = setup();
    host.setRhythmPlaying(true);
    looper.rec(); // the first bar line is where the rhythm starts, 30 ms ahead
    run(0.03);
    expect(looper.getState().phase).toBe('recording');
    run(0.5);
    note(60); // at quarter 1
    run(1.56); // just past the end of bar 1 (quarter 4.12)
    note(72); // played after the bar line: belongs to the start of the next time round
    run(0.1);
    looper.rec(); // 0.2 s into bar 2: one bar
    const take = looper.getState().take;
    expect(take?.length).toBe(BAR);
    expect(take?.layers[0]?.map((n) => [Math.round(n.at * 100) / 100, n.midi])).toEqual([
      [0.12, 72],
      [1, 60],
    ]);
    const t = time();
    run(0.5);
    // Quarter 1 of bar 2 comes next (72 was played live already)
    expect(harp.map((h) => h.midi)).toEqual([60]);
    expect(harp[0]?.when).toBeGreaterThan(t);
  });

  it('an early press keeps recording notes until the bar line', () => {
    const { looper, host, run, note, phase } = setup();
    host.setRhythmPlaying(true);
    looper.rec();
    run(0.04 + 1.5); // three quarters into bar 1
    looper.rec(); // rounds up to one bar
    expect(phase()).toBe('recording');
    run(0.2);
    note(64); // still in bar 1: recorded
    run(0.5);
    expect(phase()).toBe('playing');
    expect(looper.getState().take?.layers[0]?.map((n) => n.midi)).toEqual([64]);
  });

  it('a late press sets the loop chord for where playback picks up', () => {
    const { looper, host, run, chord, chords, followed, locked } = setup();
    chord(C);
    host.setRhythmPlaying(true);
    looper.rec();
    run(0.03 + 1.9); // bar 1 in C
    chord(F);
    run(2); // bar 2 in F
    run(0.2); // 0.2 s into bar 3
    looper.rec(); // rounds back to two bars: C, then F
    expect(looper.getState().take?.chords).toEqual([
      { at: 0, chord: C },
      { at: BAR, chord: F },
    ]);
    expect(locked()).toBe(true);
    // The second time round starts in C, even though the C change at its start was missed.
    expect(chords.at(-1)?.chord).toEqual(C);
    expect(followed.at(-1)).toEqual(C);
  });

  it('clear while closing on a bar line unlocks the chord buttons and silences the loop chord', () => {
    const { looper, host, run, chord, chords, locked, phase, harp } = setup();
    chord(C);
    host.setRhythmPlaying(true);
    looper.rec();
    run(0.03 + 1);
    chord(F);
    run(0.5); // three quarters into bar 1
    looper.rec(); // closes on the bar line ahead
    expect(phase()).toBe('recording');
    expect(locked()).toBe(true);
    looper.clear();
    expect(phase()).toBe('empty');
    expect(locked()).toBe(false);
    expect(chords.at(-1)?.chord).toBeNull();
    const scheduled = harp.length;
    run(4);
    expect(harp.length).toBe(scheduled);
    expect(chords.at(-1)?.chord).toBeNull();
  });

  it('a tempo change while closing on a bar line switches to playing on that bar line', () => {
    const { looper, host, run, note, phase, transport } = setup();
    host.setRhythmPlaying(true);
    looper.rec();
    run(0.03 + 0.5); // a quarter into bar 1
    looper.rec(); // closes on the bar line at quarter 4
    transport.setTempo(60); // the rest of the bar now takes twice as long
    run(1.5); // the 120 BPM timer would have fired here
    expect(transport.position()).toBeLessThan(BAR);
    expect(phase()).toBe('recording');
    note(64); // still in bar 1: recorded
    run(3);
    expect(transport.position()).toBeGreaterThan(BAR);
    expect(phase()).toBe('playing');
    expect(looper.getState().take?.layers[0]?.map((n) => n.midi)).toEqual([64]);
  });

  it('snaps chord changes to eighth notes', () => {
    const { looper, host, run, chord, note } = setup();
    chord(C);
    host.setRhythmPlaying(true);
    looper.rec();
    run(0.04);
    note(60);
    run(0.93); // just before quarter 2 (1 s)
    chord(G);
    run(1.05);
    looper.rec();
    expect(looper.getState().take?.chords).toEqual([
      { at: 0, chord: C },
      { at: 2, chord: G },
    ]);
  });

  it('starts recording with the rhythm when the rhythm is started while armed', () => {
    const { looper, host, run, chord, phase } = setup();
    looper.rec();
    run(0.5);
    chord(C);
    // A first chord would start a free recording; here the rhythm starts first (sync start).
    host.setRhythmPlaying(true);
    expect(phase()).toBe('recording');
  });

  it('a take recorded with the rhythm starts it again, together, when played', () => {
    const { looper, host, run, note, rhythmStart, phase } = setup();
    host.setRhythmPlaying(true);
    looper.rec();
    run(0.1);
    note(60);
    run(1.95);
    looper.rec();
    run(0.5);
    looper.togglePlay();
    host.setRhythmPlaying(false);
    expect(phase()).toBe('stopped');
    run(1);
    looper.togglePlay();
    expect(rhythmStart()).not.toBeNull();
    // The rhythm's first bar line is the loop's start.
    run(0.1);
    const progress = looper.progress();
    expect(progress.bar).toBe(1);
    looper.togglePlay();
    expect(rhythmStart()).toBeNull(); // it started the rhythm, so it stops it
  });
});

describe('Looper overdubs', () => {
  function recordOneSecondLoop() {
    const s = setup();
    s.looper.rec();
    s.note(60);
    s.run(1);
    s.looper.rec();
    return s;
  }

  it('adds a layer that plays from the next time round', () => {
    const { looper, run, note, harp, time, phase } = recordOneSecondLoop();
    const t0 = time();
    run(0.3);
    looper.rec();
    expect(phase()).toBe('overdubbing');
    note(67); // 0.3 s into the loop
    run(0.8);
    looper.rec();
    expect(phase()).toBe('playing');
    expect(looper.getState().layers).toBe(2);
    const from = harp.length;
    run(1);
    expect(harp.slice(from).map((h) => h.midi)).toEqual([67, 60]);
    expect(relative(harp.slice(from), t0)).toEqual([1.3, 2]);
  });

  it('undo removes the overdub in progress, then the last layer, but never the first pass', () => {
    const { looper, run, note } = recordOneSecondLoop();
    looper.rec();
    note(67);
    run(0.5);
    looper.rec(); // layer 2
    looper.rec();
    note(69); // overdub in progress
    looper.undo();
    expect(looper.getState().phase).toBe('playing');
    expect(looper.getState().layers).toBe(2);
    looper.undo();
    expect(looper.getState().layers).toBe(1);
    expect(looper.getState().canUndo).toBe(false);
    looper.undo();
    expect(looper.getState().layers).toBe(1);
  });

  it('clear removes the take and reports it', () => {
    const { looper, takes } = recordOneSecondLoop();
    looper.clear();
    expect(looper.getState().phase).toBe('empty');
    expect(takes.at(-1)).toBeNull();
  });

  it('follows the tempo: positions are in quarter notes', () => {
    const { run, harp, transport } = recordOneSecondLoop(); // 2 quarters at 120
    run(0.5);
    transport.setTempo(60); // a quarter is now 1 s
    const from = harp.length;
    run(6.5);
    const whens = harp.slice(from).map((h) => h.when);
    const gaps = whens.slice(1).map((w, i) => Math.round((w - (whens[i] ?? 0)) * 1e6) / 1e6);
    expect(gaps).toEqual([2, 2]);
  });
});
