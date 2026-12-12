import { describe, expect, it } from 'vitest';
import { audibleEnd, encodeWav } from './wav';

describe('encodeWav', () => {
  it('writes a 16-bit mono PCM header and the samples', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1, 2]);
    const view = new DataView(encodeWav(samples, 48000, () => 0.5)); // no dither
    const text = (o: number, n: number) =>
      String.fromCharCode(...Array.from({ length: n }, (_, i) => view.getUint8(o + i)));
    expect(text(0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + 12);
    expect(text(8, 8)).toBe('WAVEfmt ');
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(text(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(12);
    const pcm = Array.from({ length: 6 }, (_, i) => view.getInt16(44 + i * 2, true));
    expect(pcm).toEqual([0, 16384, -16383, 32767, -32767, 32767]);
  });

  it('dithers by at most one step', () => {
    let flip = 0;
    const random = () => (flip++ % 2 === 0 ? 1 : 0); // the largest positive dither
    const view = new DataView(encodeWav(new Float32Array([0]), 44100, random));
    expect(view.getInt16(44, true)).toBe(1);
  });
});

describe('audibleEnd', () => {
  it('finds the end of the sound', () => {
    expect(audibleEnd(new Float32Array([0, 0.3, 0, 0.00001, 0]))).toBe(2);
    expect(audibleEnd(new Float32Array(4))).toBe(0);
  });
});
