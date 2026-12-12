#!/usr/bin/env node
// Converts the original Ogg Vorbis recordings in samples/masters into the files the app ships:
//
//   public/samples/chords/<chord>.mp3   27 chord loops (major, minor, 7th for 9 roots)
//   public/samples/harp/<midi>.mp3      one strumplate note per semitone (F#3..F7)
//   public/samples/rhythm/<name>.mp3    6 drum loops
//   public/samples/calibration.mp3      a click at a known time, used to measure decoder delay
//   src/audio/sampleManifest.json       generated metadata (do not edit by hand)
//
// Requirements: ffmpeg with libmp3lame on PATH. Run with `npm run samples`.
//
// Why MP3: it is the one compressed format that Chrome, Firefox (all platforms) and Safari all
// decode with decodeAudioData. All masters are mono content (left == right), so the output is mono.
// Every harp note exists in several chord folders as separate, near-identical recordings of the same
// tone; one recording per pitch is kept (the one with median loudness), which also gives the app a
// full chromatic set to build combination chords (maj7, m7, dim, aug) from real recordings.

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MASTERS = join(ROOT, 'samples', 'masters');
const OUT = join(ROOT, 'public', 'samples');
const MANIFEST = join(ROOT, 'src', 'audio', 'sampleManifest.json');
const SR = 44100;
const MP3_ARGS = ['-c:a', 'libmp3lame', '-q:a', '0']; // LAME VBR V0, the highest VBR quality

const ROOTS = ['eb', 'bb', 'f', 'c', 'g', 'd', 'a', 'e', 'b'];
const PITCH_CLASS = { c: 0, eb: 3, e: 4, f: 5, g: 7, a: 9, bb: 10, b: 11, d: 2 };
// Strumplate tones per quality, as semitones above the root. 7th chords use root, 3rd, 7th
// (no 5th): that is what the recorded 7th-chord harp notes contain.
const QUALITY_TONES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10] };
const LOWEST_STRUM_NOTE = 54; // F#3: every recorded strumplate starts at the first chord tone >= F#3
const ZONES = 12;

// Meter of each rhythm loop in quarter notes. All loops were recorded at about 101 BPM.
const RHYTHMS = [
  { id: 'rock', name: 'Rock', quarters: 4 },
  { id: 'waltz', name: 'Waltz', quarters: 6 },
  { id: 'slowrock', name: 'Slow Rock', quarters: 6 },
  { id: 'latin', name: 'Latin', quarters: 4 },
  { id: 'foxtrot', name: 'Foxtrot', quarters: 8 },
  { id: 'swing', name: 'Swing', quarters: 3 },
];

// ---------------------------------------------------------------------------------------------
// Audio I/O through ffmpeg

function decodeMono(file) {
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-af', 'pan=mono|c0=0.5*c0+0.5*c1', '-ar', String(SR), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  );
  return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
}

function encodeMp3(samples, file) {
  mkdirSync(dirname(file), { recursive: true });
  const input = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  execFileSync(
    'ffmpeg',
    ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', ...MP3_ARGS, file],
    { input, maxBuffer: 1 << 28 },
  );
}

// ---------------------------------------------------------------------------------------------
// Analysis helpers

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Fundamental frequency of a plucked note, by harmonic product spectrum after the attack. */
function detectMidi(x) {
  const start = Math.round(0.08 * SR);
  const len = Math.round(0.62 * SR);
  const n = 1 << 18;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < len && start + i < x.length; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1));
    re[i] = x[start + i] * w;
  }
  fft(re, im);
  const half = n / 2;
  const mag = new Float64Array(half);
  for (let i = 0; i < half; i++) mag[i] = Math.hypot(re[i], im[i]);
  const binHz = SR / n;
  let best = 0;
  let bestBin = 0;
  for (let b = Math.ceil(60 / binHz); b < 5000 / binHz; b++) {
    const v = mag[b] * mag[2 * b] * mag[3 * b];
    if (v > best) {
      best = v;
      bestBin = b;
    }
  }
  return 69 + 12 * Math.log2((bestBin * binHz) / 440);
}

function rms(x) {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / x.length);
}

function peakAbs(x) {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
}

/** Onset times (seconds) by positive log-energy flux; always includes 0. */
function detectOnsets(x) {
  const hop = 256;
  const frames = Math.floor(x.length / hop);
  const logE = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let e = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) e += x[i] * x[i];
    logE[f] = Math.log(e + 1e-9);
  }
  const flux = new Float64Array(frames);
  for (let f = 1; f < frames; f++) flux[f] = Math.max(0, logE[f] - logE[f - 1]);
  const sorted = [...flux].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const mean = flux.reduce((a, b) => a + b, 0) / frames;
  const std = Math.sqrt(flux.reduce((a, b) => a + (b - mean) ** 2, 0) / frames);
  const threshold = median + 2.5 * std;
  const onsets = [0];
  for (let f = 1; f < frames - 1; f++) {
    if (flux[f] > threshold && flux[f] >= flux[f - 1] && flux[f] >= flux[f + 1]) {
      // The frame where energy jumped; start the slice a few ms earlier to keep the attack intact.
      const t = Math.max(0, (f * hop) / SR - 0.004);
      if (t - onsets[onsets.length - 1] > 0.05) onsets.push(Number(t.toFixed(4)));
    }
  }
  return onsets;
}

// ---------------------------------------------------------------------------------------------

function expectedStrumNotes(root, quality) {
  const pcs = QUALITY_TONES[quality].map((s) => (PITCH_CLASS[root] + s) % 12);
  const notes = [];
  for (let m = LOWEST_STRUM_NOTE; notes.length < ZONES; m++) if (pcs.includes(m % 12)) notes.push(m);
  return notes;
}

function noteName(m) {
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  return `${names[m % 12]}${Math.floor(m / 12) - 1}`;
}

function main() {
  if (!existsSync(MASTERS)) throw new Error(`Masters not found in ${MASTERS}`);
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const manifest = {
    note: 'Generated by scripts/build-samples.mjs. Do not edit by hand.',
    format: 'mp3',
    sampleRate: SR,
    calibration: null,
    lowestStrumNote: LOWEST_STRUM_NOTE,
    chords: {},
    harp: {},
    rhythms: [],
  };

  // Chord loops ------------------------------------------------------------------------------
  const harpCandidates = new Map(); // midi -> [{ id, samples }]
  for (const root of ROOTS) {
    for (const quality of ['', 'm', '7']) {
      const id = `${root}${quality}`;
      const loop = decodeMono(join(MASTERS, id, `${id}-chord.ogg`));
      const file = `chords/${id}.mp3`;
      encodeMp3(loop, join(OUT, file));
      manifest.chords[id] = { file, frames: loop.length };

      // Harp notes: verify every recording against theory before using it.
      const expected = expectedStrumNotes(root, quality);
      const found = [];
      for (let i = 0; i < ZONES; i++) {
        const samples = decodeMono(join(MASTERS, id, `${id}${i}.ogg`));
        const detected = detectMidi(samples);
        const midi = Math.round(detected);
        if (Math.abs(detected - midi) > 0.3)
          throw new Error(`${id}${i}: unclear pitch ${detected.toFixed(2)}`);
        found.push(midi);
        if (!harpCandidates.has(midi)) harpCandidates.set(midi, []);
        harpCandidates.get(midi).push({ id: `${id}${i}`, samples });
      }
      const sortedFound = [...found].sort((a, b) => a - b);
      if (sortedFound.join() !== expected.join()) {
        throw new Error(
          `${id}: harp notes ${sortedFound.map(noteName)} do not match the expected ${expected.map(noteName)}`,
        );
      }
      process.stdout.write(
        `${id.padEnd(4)} chord ${(loop.length / SR).toFixed(2)}s, harp ${sortedFound.map(noteName).join(' ')}\n`,
      );
    }
  }

  // Harp notes: one per pitch -----------------------------------------------------------------
  for (const [midi, candidates] of [...harpCandidates].sort((a, b) => a[0] - b[0])) {
    const ranked = candidates.map((c) => ({ ...c, level: rms(c.samples) })).sort((a, b) => a.level - b.level);
    const chosen = ranked[Math.floor((ranked.length - 1) / 2)];
    const x = chosen.samples;
    // Trim silence before the attack so every note speaks immediately (recordings had 0-11 ms).
    const threshold = 0.02 * peakAbs(x);
    let start = 0;
    while (start < x.length && Math.abs(x[start]) < threshold) start++;
    start = Math.max(0, start - Math.round(0.001 * SR));
    const trimmed = x.slice(start);
    const fade = Math.round(0.03 * SR);
    for (let i = 0; i < fade; i++) trimmed[trimmed.length - 1 - i] *= i / fade;
    const file = `harp/${midi}.mp3`;
    encodeMp3(trimmed, join(OUT, file));
    manifest.harp[midi] = { file, frames: trimmed.length, source: chosen.id };
  }
  process.stdout.write(
    `harp: ${Object.keys(manifest.harp).length} notes kept from ${[...harpCandidates.values()].flat().length} recordings\n`,
  );

  // Rhythm loops ------------------------------------------------------------------------------
  for (const r of RHYTHMS) {
    const x = decodeMono(join(MASTERS, 'rhythm', `${r.id}.ogg`));
    const file = `rhythm/${r.id}.mp3`;
    encodeMp3(x, join(OUT, file));
    const duration = x.length / SR;
    const onsets = detectOnsets(x);
    manifest.rhythms.push({
      ...r,
      file,
      frames: x.length,
      bpm: Number(((60 * r.quarters) / duration).toFixed(2)),
      onsets,
    });
    process.stdout.write(`${r.id.padEnd(9)} ${duration.toFixed(3)}s, ${onsets.length} slices\n`);
  }

  // Decoder delay calibration ------------------------------------------------------------------
  // One second of silence with a short windowed burst centred on markerTime. The app decodes it,
  // finds the burst, and shifts every sample by the measured difference (MP3 decoders differ in
  // whether they remove the encoder delay).
  const calLength = SR;
  const cal = new Float32Array(calLength);
  const markerTime = 0.25;
  const burst = Math.round(0.004 * SR);
  const burstStart = Math.round(markerTime * SR) - burst / 2;
  for (let i = 0; i < burst; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (burst - 1));
    cal[burstStart + i] = 0.9 * w * Math.sin((2 * Math.PI * 2000 * i) / SR);
  }
  encodeMp3(cal, join(OUT, 'calibration.mp3'));
  manifest.calibration = { file: 'calibration.mp3', frames: calLength, markerTime };

  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(`wrote ${MANIFEST}\n`);
}

main();
