import { useEffect, type RefObject } from 'react';

/** Allow for fractional scroll positions at the bottom of the panel. */
const EPSILON = 2;

/** Whether a scrolling box has content below what it shows. */
export function hasMoreBelow(box: {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
}): boolean {
  return box.scrollTop + box.clientHeight < box.scrollHeight - EPSILON;
}

/**
 * Toggle `data-more-below` to show a fade when more controls are below the fold.
 * Recheck on scroll and whenever the panel or its children resize.
 */
export function useScrollHint(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      el.toggleAttribute('data-more-below', hasMoreBelow(el));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [ref]);
}
