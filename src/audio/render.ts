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
/** Longest render, to keep memory in check (mono float32: about 115 MB at 48 kHz). */
export const MAX_RENDER_SECONDS = 600;

export function renderSeconds(take: Take, repeats: number, tempo: number): number {
  return (take.length * repeats * 60) / tempo;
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

  const timeAt = (q: number) => (q * 60) / tempo;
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
  for (const e of events) e.play(timeAt(e.at), tempo);
  graph.setChord(null, seconds);

  const rendered = await ctx.startRendering();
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
