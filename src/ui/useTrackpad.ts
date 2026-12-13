import { useEffect } from 'react';
import { expressionNudge, wheelPixels } from '../input/trackpad';
import { useInstrumentState, useServices } from './context';

/**
 * While mounted and the Trackpad setting is on, two-finger scrolling over the instrument changes
 * vibrato and tone instead of scrolling. The controls panel (which can scroll), open dialogs and
 * pinch-zoom (wheel events with Ctrl) keep their usual behavior.
 */
export function useTrackpad(): void {
  const { instrument } = useServices();
  const { trackpad } = useInstrumentState().settings;

  useEffect(() => {
    if (!trackpad) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.target instanceof Element && e.target.closest('.panel-controls')) return;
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
