// Pure sample-buffer helpers, independent of Web Audio so they can be unit tested.

/**
 * Finds where the calibration marker (a short windowed burst) landed in decoded audio and returns
 * how many frames late it is compared to where it was encoded. MP3 decoders differ in whether they
 * drop the encoder delay, so this is measured instead of assumed. Never negative.
 */
export function measureDecoderDelay(data: Float32Array, sampleRate: number, markerTime: number): number {
  let peak = 0;
  let peakIndex = 0;
  for (let i = 0; i < data.length; i++) {
    const v = Math.abs(data[i] ?? 0);
    if (v > peak) {
      peak = v;
      peakIndex = i;
    }
  }
  if (peak === 0) return 0;
  // Energy centroid around the peak is far more precise than the peak sample of an oscillating burst.
  const half = Math.round(0.01 * sampleRate);
  let weighted = 0;
  let energy = 0;
  for (let i = Math.max(0, peakIndex - half); i < Math.min(data.length, peakIndex + half); i++) {
    const e = (data[i] ?? 0) ** 2;
    weighted += i * e;
    energy += e;
  }
  const centre = weighted / energy;
  return Math.max(0, Math.round(centre - markerTime * sampleRate));
}

/** Copies `length` frames starting at `start`, padding with silence if the source is shorter. */
export function extract(data: Float32Array, start: number, length: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.max(0, length));
  out.set(data.subarray(start, Math.min(data.length, start + length)));
  return out;
}

/**
 * Turns a recording into a buffer that loops without a seam. The last `fade` frames are crossfaded
 * into the first `fade` frames, and the result starts right after the crossfaded head, so playback
 * flows from the end straight back to the start. The crossfade gains are corrected for how
 * similar the two regions are, keeping the level constant through the join whether they are
 * correlated (periodic tone) or not.
 */
export function makeSeamlessLoop(data: Float32Array, fade: number): Float32Array<ArrayBuffer> {
  const n = data.length;
  if (fade <= 0 || n < 3 * fade) return new Float32Array(data);
  const tailStart = n - fade;
  let cross = 0;
  let headEnergy = 0;
  let tailEnergy = 0;
  for (let j = 0; j < fade; j++) {
    const h = data[j] ?? 0;
    const t = data[tailStart + j] ?? 0;
    cross += h * t;
    headEnergy += h * h;
    tailEnergy += t * t;
  }
  const rho = headEnergy > 0 && tailEnergy > 0 ? cross / Math.sqrt(headEnergy * tailEnergy) : 0;

  const out = new Float32Array(n - fade);
  out.set(data.subarray(fade, tailStart));
  const base = n - 2 * fade;
  for (let j = 0; j < fade; j++) {
    const x = j / fade;
    const gOut = Math.cos((Math.PI / 2) * x);
    const gIn = Math.sin((Math.PI / 2) * x);
    const norm = Math.sqrt(Math.max(1e-6, gOut * gOut + gIn * gIn + 2 * rho * gOut * gIn));
    out[base + j] = ((data[tailStart + j] ?? 0) * gOut + (data[j] ?? 0) * gIn) / norm;
  }
  return out;
}
