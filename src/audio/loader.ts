// Loads every sample once, at startup: fetch, decode, remove decoder delay, and prepare chord loops.
// After this, playing any sound is just starting an AudioBufferSourceNode on a ready buffer.

import { extract, makeSeamlessLoop, measureDecoderDelay } from './dsp';
import manifest from './sampleManifest.json';
import { RHYTHMS } from './rhythm';

export interface SampleBank {
  /** Seamless chord loops by sample id ("c", "cm", "c7", "eb" ...). */
  readonly chords: ReadonlyMap<string, AudioBuffer>;
  /** One-shot strumplate notes by MIDI note. */
  readonly harp: ReadonlyMap<number, AudioBuffer>;
  /** Drum loops in RHYTHMS order. */
  readonly rhythms: readonly AudioBuffer[];
  /** Decoder delay measured on this browser, in frames at the context rate (for diagnostics). */
  readonly decoderDelay: number;
}

const CHORD_LOOP_CROSSFADE_SECONDS = 0.3;
const CONCURRENCY = 8;

interface Entry {
  readonly file: string;
  readonly frames: number;
}

export async function loadSamples(
  ctx: BaseAudioContext,
  baseUrl: string,
  onProgress: (loaded: number, total: number) => void,
): Promise<SampleBank> {
  const chordEntries = Object.entries(manifest.chords);
  const harpEntries = Object.entries(manifest.harp).map(([midi, e]) => [Number(midi), e] as const);
  const total = 1 + chordEntries.length + harpEntries.length + RHYTHMS.length;
  let loaded = 0;
  // One failure ends the whole load: downloads under way are dropped and report no more progress.
  const abort = new AbortController();
  const { signal } = abort;
  const tick = () => {
    if (signal.aborted) return;
    loaded++;
    onProgress(loaded, total);
  };
  onProgress(0, total);

  const decode = async (file: string): Promise<AudioBuffer> => {
    const response = await fetch(new URL(file, baseUrl), { signal });
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    return ctx.decodeAudioData(await response.arrayBuffer());
  };

  // 1. Calibrate: how many frames does this browser's MP3 decoder put before the audio?
  const calibration = await decode(manifest.calibration.file);
  const delay = measureDecoderDelay(
    calibration.getChannelData(0),
    ctx.sampleRate,
    manifest.calibration.markerTime,
  );
  tick();

  const rateRatio = ctx.sampleRate / manifest.sampleRate;
  const toBuffer = (decoded: AudioBuffer, entry: Entry, loop: boolean): AudioBuffer => {
    const frames = Math.round(entry.frames * rateRatio);
    let data = extract(decoded.getChannelData(0), delay, frames);
    if (loop) data = makeSeamlessLoop(data, Math.round(CHORD_LOOP_CROSSFADE_SECONDS * ctx.sampleRate));
    const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    return buffer;
  };

  const chords = new Map<string, AudioBuffer>();
  const harp = new Map<number, AudioBuffer>();
  const rhythms: AudioBuffer[] = [];

  const jobs: (() => Promise<void>)[] = [
    ...chordEntries.map(([id, entry]) => async () => {
      chords.set(id, toBuffer(await decode(entry.file), entry, true));
      tick();
    }),
    ...harpEntries.map(([midi, entry]) => async () => {
      harp.set(midi, toBuffer(await decode(entry.file), entry, false));
      tick();
    }),
    ...RHYTHMS.map((rhythm, i) => async () => {
      rhythms[i] = toBuffer(await decode(rhythm.file), rhythm, false);
      tick();
    }),
  ];
  try {
    await runPool(jobs, CONCURRENCY, signal);
  } catch (error) {
    abort.abort();
    throw error;
  }
  return { chords, harp, rhythms, decoderDelay: delay };
}

async function runPool(
  jobs: readonly (() => Promise<void>)[],
  concurrency: number,
  signal: AbortSignal,
): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < jobs.length && !signal.aborted) {
      const job = jobs[next++];
      if (job) await job();
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
}
