// 16-bit PCM WAV encoding, with TPDF dither so quiet tails fade into noise instead of distortion.

const HEADER_BYTES = 44;

/** Index just past the last sample louder than `threshold` (so a render's silent tail can go). */
export function audibleEnd(samples: Float32Array, threshold = 1e-4): number {
  for (let i = samples.length - 1; i >= 0; i--) if (Math.abs(samples[i] ?? 0) > threshold) return i + 1;
  return 0;
}

/**
 * Encodes mono samples (-1..1) as a 16-bit WAV file. `random` is for tests; dither needs two
 * uniform random numbers per sample.
 */
export function encodeWav(
  samples: Float32Array,
  sampleRate: number,
  random: () => number = Math.random,
): ArrayBuffer {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(HEADER_BYTES + dataBytes);
  const view = new DataView(buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // bytes per second
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  text(36, 'data');
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < samples.length; i++) {
    // Triangular dither of one least significant bit peak.
    const dither = random() - random();
    const value = Math.round((samples[i] ?? 0) * 32767 + dither);
    view.setInt16(HEADER_BYTES + i * 2, Math.max(-32768, Math.min(32767, value)), true);
  }
  return buffer;
}
