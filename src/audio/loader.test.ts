import { afterEach, expect, it, vi } from 'vitest';
import { loadSamples } from './loader';

afterEach(() => {
  vi.unstubAllGlobals();
});

const ctx = {
  sampleRate: 100,
  decodeAudioData: () => Promise.resolve({ getChannelData: () => new Float32Array(10) }),
  createBuffer: () => ({ copyToChannel: () => undefined }),
} as unknown as BaseAudioContext;

/** Lets everything already under way finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

function load(failing?: string) {
  const requested: string[] = [];
  vi.stubGlobal('fetch', async (url: URL) => {
    requested.push(url.pathname);
    const ok = !failing || !url.pathname.endsWith(failing);
    // The others are still under way when one fails.
    if (ok) await new Promise((resolve) => setTimeout(resolve, 1));
    return { ok, status: ok ? 200 : 500, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) };
  });
  const progress: number[] = [];
  let total = 0;
  const result = loadSamples(ctx, 'http://localhost/samples/', (loaded, all) => {
    progress.push(loaded);
    total = all;
  });
  return { requested, progress, result, total: () => total };
}

it('loads every sample and reports progress up to the total', async () => {
  const { progress, result, total } = load();
  const bank = await result;
  expect(bank.chords.size).toBe(27);
  expect(bank.rhythms).toHaveLength(6);
  expect(progress.at(-1)).toBe(total());
});

it('stops loading and reports no more progress once a sample fails', async () => {
  const { requested, progress, result } = load('/chords/c.mp3');
  await expect(result).rejects.toThrow('chords/c.mp3: HTTP 500');
  const before = { requests: requested.length, reports: progress.length };
  await settle();
  expect({ requests: requested.length, reports: progress.length }).toEqual(before);
});
