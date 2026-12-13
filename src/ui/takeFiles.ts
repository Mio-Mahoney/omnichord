// Getting takes in and out of the app: WAV and JSON downloads, and reading a take file.

import { MAX_RENDER_SECONDS, renderSeconds, renderTakeToWav } from '../audio/render';
import { parseTakeFile, takeToFile, type Take } from '../loop/take';
import type { Services } from './context';

const SAMPLE_RATE = 44100;

/** Renders a take as it plays now (current tempo, rhythm, volumes, sustain, transpose) to a WAV file. */
export async function takeToWav(
  { engine, instrument }: Services,
  take: Take,
  repeats: number,
): Promise<Blob> {
  const bank = engine.samples;
  if (!bank) throw new Error('The sounds are still loading.');
  const { settings, soundingChord } = instrument.getState();
  const { volumes, sustain, transpose } = engine.mixSettings();
  return renderTakeToWav({
    bank,
    take,
    repeats,
    tempo: settings.tempo,
    // A take recorded with the rhythm plays with it.
    rhythm: take.bar === null ? null : { index: settings.rhythmIndex, accompaniment: settings.accompaniment },
    volumes,
    sustain,
    transpose,
    chord: soundingChord,
    sampleRate: SAMPLE_RATE,
  });
}

export function exportFits(take: Take, repeats: number, tempo: number): boolean {
  return renderSeconds(take, repeats, tempo) <= MAX_RENDER_SECONDS;
}

export function takeToJsonBlob(take: Take, name: string): Blob {
  return new Blob([JSON.stringify(takeToFile(take, name))], { type: 'application/json' });
}

export async function readTakeFile(file: File): Promise<{ take: Take; name: string }> {
  if (file.size > 5_000_000) throw new Error('That file is too large to be a take.');
  let data: unknown;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not a take file.');
  }
  const parsed = parseTakeFile(data);
  if (!parsed) throw new Error('That file is not a take file, or it is damaged.');
  return parsed;
}

export function downloadBlob(blob: Blob, name: string, extension: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileSafe(name)}.${extension}`;
  document.body.append(a);
  a.click();
  a.remove();
  // Give the download time to start before the URL goes away.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

function fileSafe(name: string): string {
  const cleaned = name
    .replace(/[\p{Cc}\\/:*?"<>|]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || 'take';
}

/** "4 bars · 2 layers" or "3.2 s · 1 layer". */
export function describeTake(take: Take, tempo: number): string {
  const layers = take.layers.length === 1 ? '1 layer' : `${take.layers.length} layers`;
  if (take.bar !== null) {
    const bars = Math.round(take.length / take.bar);
    return `${bars} ${bars === 1 ? 'bar' : 'bars'} · ${layers}`;
  }
  return `${((take.length * 60) / tempo).toFixed(1)} s · ${layers}`;
}
