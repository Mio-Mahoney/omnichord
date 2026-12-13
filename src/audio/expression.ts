// Expression controls ("feel"): vibrato and tone. Pure mappings from the 0..1 control values to
// audio parameters, shared by live playback and offline rendering, and unit tested.

/** Widest vibrato, in cents either side of the note: a strong but still musical wobble. */
export const MAX_VIBRATO_CENTS = 40;

/** Vibrato depth in cents for a 0..1 control. Square law, so small moves near 0 stay subtle. */
export function vibratoCents(depth: number): number {
  return MAX_VIBRATO_CENTS * depth * depth;
}

/** Vibrato speed in Hz for a 0..1 control: 3 Hz (slow, singer-like) to 8 Hz (nervous). */
export function vibratoHz(speed: number): number {
  return 3 + 5 * speed;
}

export interface ToneFilter {
  /** Cutoff of the lowpass, in Hz. */
  readonly lowpass: number;
  /** Gain of the high shelf, in dB. */
  readonly shelfGain: number;
}

const OPEN_LOWPASS = 20_000;
const DARKEST_LOWPASS = 450;
const BRIGHTEST_SHELF_DB = 9;
/** Where the high shelf starts lifting. */
export const SHELF_FREQUENCY = 3000;

/**
 * Tone for a 0..1 control, 0.5 being the sound as recorded. Below the middle a lowpass closes
 * (evenly in pitch, down to 450 Hz); above it a high shelf lifts the top by up to 9 dB.
 */
export function toneFilter(tone: number): ToneFilter {
  if (tone <= 0.5) {
    const closed = (0.5 - tone) / 0.5;
    return { lowpass: OPEN_LOWPASS * (DARKEST_LOWPASS / OPEN_LOWPASS) ** closed, shelfGain: 0 };
  }
  return { lowpass: OPEN_LOWPASS, shelfGain: ((tone - 0.5) / 0.5) * BRIGHTEST_SHELF_DB };
}
