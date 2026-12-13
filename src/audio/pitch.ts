export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
