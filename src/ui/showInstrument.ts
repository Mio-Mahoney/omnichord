/** Scrolls the instrument into view, below the sticky practice bar, gently unless motion is reduced. */
export function showInstrument(): void {
  const instrument = document.querySelector('.instrument');
  if (!instrument) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  instrument.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
