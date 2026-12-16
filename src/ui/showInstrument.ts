/**
 * Scrolls the instrument into view, gently unless motion is reduced. With a piece open the practice
 * bar is pinned above it, as tall as its contents make it (several lines on a phone), so the
 * instrument stops just under the bar instead of behind it.
 */
export function showInstrument(): void {
  const instrument = document.querySelector('.instrument');
  if (!instrument) return;
  const bar = document.querySelector('.practice-bar');
  const pinned = bar ? bar.getBoundingClientRect().height + parseFloat(getComputedStyle(bar).top || '0') : 0;
  const top = instrument.getBoundingClientRect().top + window.scrollY - pinned - 10;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: Math.max(0, top), behavior: reduce ? 'auto' : 'smooth' });
}
