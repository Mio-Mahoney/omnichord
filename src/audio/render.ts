// Renders a take to audio offline, with the same sound graph as live playback: the loop played a
// number of times (with the rhythm if it was recorded with it), then the strumplate's ring-out.

import type { Chord } from '../music/theory';
import type { Part } from '../instrument/Instrument';
import { visitTakeEvents, type Take } from '../loop/take';
import { SoundGraph } from './graph';
import type { SampleBank } from './loader';
import type { ChordVoiceId, HarpVoiceId } from './synthVoices';
import { RhythmTrack, rhythmPattern } from './rhythmTrack';
import type { TrackEvent } from './transport';
import { audibleEnd, encodeWav } from './wav';

/** The sound settings a render takes over from live play. */
export interface MixSettings {
  readonly volumes: Readonly<Record<Part, number>>;
  readonly sustain: number;
  /** Semitones to shift every pitched sound by. */
  readonly transpose: number;
  readonly vibrato: number;
  readonly vibratoSpeed: number;
  readonly tone: number;
  readonly chordVoice: ChordVoiceId;
  readonly harpVoice: HarpVoiceId;
}

export interface RenderOptions extends MixSettings {
  readonly bank: SampleBank;
  readonly take: Take;
  readonly repeats: number;
  readonly tempo: number;
  /** The rhythm to play along, or null for none. */
  readonly rhythm: { readonly index: number; readonly accompaniment: boolean } | null;
  /** For a take without chord changes: the chord to hold (what is sounding live). */
  readonly chord: Chord | null;
  readonly sampleRate: number;
}

/** Time left after the last loop for notes to ring out. */
const TAIL_SECONDS = 4;
const FADE_SECONDS = 0.05;
/** How far a render goes between rounds of scheduling (see playInWindows). */
const WINDOW_SECONDS = 1;
/** Longest render, to keep memory in check (mono float32: about 115 MB at 48 kHz). */
export const MAX_RENDER_SECONDS = 600;

export function renderSeconds(take: Take, repeats: number, tempo: number): number {
  return (take.length * repeats * 60) / tempo;
}

/**
 * Plays `events` (sorted) while an offline context renders, a window at a time: the context has to
 * process every sound that exists, started or not, so creating them all up front makes the time a
 * render takes grow with the square of its length. Call it before `startRendering()`, and await the
 * returned promises with the rendering: a failure in one would leave the context suspended.
 */
export function playInWindows(
  ctx: Pick<OfflineAudioContext, 'resume'> & Partial<Pick<OfflineAudioContext, 'suspend'>>,
  events: readonly TrackEvent[],
  tempo: number,
  seconds: number,
): Promise<void>[] {
  let next = 0;
  const playUntil = (time: number) => {
    for (let e = events[next]; e; e = events[++next]) {
      const when = (e.at * 60) / tempo;
      if (when >= time) return;
      e.play(when, tempo);
    }
  };
  // Firefox cannot suspend an offline context: everything is scheduled at once there.
  if (!ctx.suspend) {
    playUntil(Infinity);
    return [];
  }
  // Each round schedules the window after the coming one, so no sound is ever late.
  playUntil(2 * WINDOW_SECONDS);
  const rounds: Promise<void>[] = [];
  for (let t = WINDOW_SECONDS; t < seconds; t += WINDOW_SECONDS) {
    rounds.push(
      ctx.suspend(t).then(() => {
        playUntil(t + 2 * WINDOW_SECONDS);
        return ctx.resume();
      }),
    );
  }
  return rounds;
}

export async function renderTake(opts: RenderOptions): Promise<Float32Array> {
  const { take, tempo, sampleRate } = opts;
  const quarters = take.length * opts.repeats;
  const seconds = renderSeconds(take, opts.repeats, tempo);
  if (seconds > MAX_RENDER_SECONDS) throw new Error('The take is too long to export that many times.');
  const ctx = new OfflineAudioContext(1, Math.ceil((seconds + TAIL_SECONDS) * sampleRate), sampleRate);
  const graph = new SoundGraph(ctx, opts.bank);
  for (const part of ['chord', 'harp', 'rhythm'] as const) graph.setVolumeNow(part, opts.volumes[part]);
  graph.sustain = opts.sustain;
  graph.setExpressionNow(opts);
  graph.setChordVoice(opts.chordVoice, 0);
  graph.setHarpVoice(opts.harpVoice);
  graph.setTranspose(opts.transpose, 0);

  const events: TrackEvent[] = [];
  if (opts.rhythm) {
    const { index, accompaniment } = opts.rhythm;
    const rhythm = new RhythmTrack({
      pattern: (i) => rhythmPattern(i, accompaniment),
      play: (event, when, bpm, i) => {
        graph.playRhythmEvent(event, when, bpm, i);
      },
    });
    rhythm.start(index, 0);
    rhythm.collect(0, quarters, events);
    if (accompaniment) graph.setPadMuted(true, 0);
  }
  if (take.chords.length === 0) graph.setChord(opts.chord, 0);
  visitTakeEvents(take, take.layers, 0, 0, quarters, {
    chord: (at, chord) =>
      events.push({
        at,
        order: 0,
        play: (when) => {
          graph.setChord(chord, when);
        },
      }),
    note: (at, midi) =>
      events.push({
        at,
        order: 1,
        play: (when) => {
          graph.playHarpNote(midi, when);
        },
      }),
  });
  events.sort((a, b) => a.at - b.at || a.order - b.order);
  // The chord ends with the last time round.
  events.push({
    at: quarters,
    order: 0,
    play: (when) => {
      graph.setChord(null, when);
    },
  });
  const rounds = playInWindows(ctx, events, tempo, seconds);
  const [rendered] = await Promise.all([ctx.startRendering(), ...rounds]);
  const samples = rendered.getChannelData(0);
  // Keep the ring-out up to where it falls silent, then a short fade.
  const end = Math.max(Math.ceil(seconds * sampleRate), Math.min(samples.length, audibleEnd(samples) + 1));
  const out = samples.slice(0, end);
  const fade = Math.min(out.length, Math.round(FADE_SECONDS * sampleRate));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] = (out[out.length - 1 - i] ?? 0) * (i / fade);
  return out;
}

/** Renders a take and encodes it as a WAV file. */
export async function renderTakeToWav(opts: RenderOptions): Promise<Blob> {
  const samples = await renderTake(opts);
  return new Blob([encodeWav(samples, opts.sampleRate)], { type: 'audio/wav' });
}
