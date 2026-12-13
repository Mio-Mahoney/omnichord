import { describe, expect, it } from 'vitest';
import { extract, makeSeamlessLoop, measureDecoderDelay } from './dsp';

function burstAt(length: number, sampleRate: number, centreSeconds: number): Float32Array {
  const data = new Float32Array(length);
  const width = Math.round(0.004 * sampleRate);
  const start = Math.round(centreSeconds * sampleRate) - width / 2;
  for (let i = 0; i < width; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (width - 1));
    data[start + i] = 0.9 * w * Math.sin((2 * Math.PI * 2000 * i) / sampleRate);
  }
  return data;
}

describe('measureDecoderDelay', () => {
  it('is zero when the decoder removed the encoder delay', () => {
    const delay = measureDecoderDelay(burstAt(48000, 48000, 0.25), 48000, 0.25);
    expect(Math.abs(delay)).toBeLessThanOrEqual(1);
  });

  it('measures a typical MP3 delay of 1105 frames', () => {
    const delay = measureDecoderDelay(burstAt(48000, 44100, 0.25 + 1105 / 44100), 44100, 0.25);
    expect(Math.abs(delay - 1105)).toBeLessThanOrEqual(1);
  });

  it('handles silence', () => {
    expect(measureDecoderDelay(new Float32Array(100), 44100, 0.25)).toBe(0);
  });
});

describe('extract', () => {
  it('pads with silence past the end', () => {
    expect([...extract(new Float32Array([1, 2, 3]), 1, 4)]).toEqual([2, 3, 0, 0]);
  });
});

describe('makeSeamlessLoop', () => {
  const sr = 8000;
  const tone = (n: number, f: number, phase = 0) =>
    Float32Array.from({ length: n }, (_, i) => Math.sin(phase + (2 * Math.PI * f * i) / sr));

  it('removes the jump at the loop point', () => {
    // 1.03 s of a 200 Hz tone: the end does not line up with the start.
    const data = tone(Math.round(1.03 * sr), 200, 0.3);
    const rawJump = Math.abs((data[0] ?? 0) - (data.at(-1) ?? 0));
    const loop = makeSeamlessLoop(data, 400);
    const loopJump = Math.abs((loop[0] ?? 0) - (loop.at(-1) ?? 0));
    expect(rawJump).toBeGreaterThan(0.1);
    // Largest step between neighbouring samples of the tone itself is 2*pi*f/sr ~ 0.157.
    expect(loopJump).toBeLessThan(0.16);
    expect(loop.length).toBe(data.length - 400);
  });

  it('keeps the level constant through the crossfade', () => {
    let seed = 1;
    const noise = Float32Array.from({ length: 16000 }, () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    });
    const loop = makeSeamlessLoop(noise, 2000);
    const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
    const middle = rms(loop.subarray(4000, 8000));
    const join = rms(loop.subarray(loop.length - 1500, loop.length - 500));
    expect(join / middle).toBeGreaterThan(0.9);
    expect(join / middle).toBeLessThan(1.1);
  });
});
