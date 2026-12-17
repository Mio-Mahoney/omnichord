import { useEffect, type RefObject } from 'react';

/** Slack for subpixel layouts, so a panel scrolled to its end does not still count as overflowing. */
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
 * Marks the scrolling element with `data-more-below` while some of its content is out of sight below,
 * so the styles can show it (a fade at the bottom edge). Follows scrolling and every size change of
 * the element or its content.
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
