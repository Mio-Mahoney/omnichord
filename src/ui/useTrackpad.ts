import { useEffect } from 'react';
import { expressionNudge, wheelPixels } from '../input/trackpad';
import { useInstrumentState, useServices } from './context';

/**
 * While mounted and the Trackpad setting is on, two-finger scrolling over the instrument changes
 * vibrato and tone instead of scrolling. Everything else scrolls as usual: the page outside the
 * instrument (the library, the footer), the controls panel, open dialogs, pinch-zoom (wheel events
 * with Ctrl), and any scroll with Option / Alt held, which is the way to scroll the page with the
 * pointer over the instrument.
 */
export function useTrackpad(): void {
  const { instrument } = useServices();
  const { trackpad } = useInstrumentState().settings;

  useEffect(() => {
    if (!trackpad) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (document.querySelector('dialog[open]')) return;
      if (!(e.target instanceof Element) || !e.target.closest('.instrument')) return;
      if (e.target.closest('.panel-controls')) return;
      e.preventDefault();
      const { x, y } = wheelPixels(e, window.innerHeight);
      const nudge = expressionNudge(x, y);
      instrument.nudgeExpression(nudge.vibrato, nudge.tone);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
    };
  }, [instrument, trackpad]);
}
