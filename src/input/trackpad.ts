// Two-finger scrolling on a trackpad (wheel events) as a live expression control: up and down for
// vibrato depth, left and right for tone. Pure, so the mapping is unit tested.

/** Scroll distance, in CSS pixels, that sweeps a control across its whole range. */
export const FULL_SWEEP_PX = 600;

const LINE_PX = 16;

/** Wheel deltas in pixels, whatever unit the browser reported them in. */
export function wheelPixels(
  e: Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode'>,
  pagePx: number,
): { x: number; y: number } {
  const unit = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? pagePx : 1;
  return { x: e.deltaX * unit, y: e.deltaY * unit };
}

/**
 * How much a wheel event moves vibrato and tone. With macOS natural scrolling (the default), fingers
 * moving up scroll the page down, so deltaY is positive: that raises vibrato. Fingers moving right
 * give a negative deltaX: that brightens the tone. A gesture that is mostly along one axis only
 * moves that control, so a vertical sweep does not drift the tone.
 */
export function expressionNudge(dx: number, dy: number): { vibrato: number; tone: number } {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const vertical = ay >= 2 * ax;
  const horizontal = ax >= 2 * ay;
  return {
    vibrato: vertical || !horizontal ? dy / FULL_SWEEP_PX : 0,
    tone: horizontal || !vertical ? -dx / FULL_SWEEP_PX : 0,
  };
}
