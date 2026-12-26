import { useLayoutEffect, useRef, useState } from 'react';

/** Space between the frame and the letters above, the labels beside and the buttons below. */
const MARGIN = 12;

/**
 * The slanted frame printed round the chord buttons, with a line between each pair of columns. It is
 * measured from the buttons, which stagger by a share of the width while their height varies.
 */
export function ChordFrame() {
  const ref = useRef<SVGSVGElement>(null);
  const [path, setPath] = useState('');

  useLayoutEffect(() => {
    const group = ref.current?.parentElement;
    if (!group) return;
    const measure = () => {
      setPath(layoutFrame(group));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(group);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <svg ref={ref} className="chord-frame" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

/** Offsets, not client rects: a held button is drawn lower than its place in the layout. */
function layoutFrame(group: HTMLElement): string {
  const roots = group.querySelector<HTMLElement>('.chord-roots');
  const rows = [...group.querySelectorAll<HTMLElement>('.chord-row')].map((row) => [
    ...row.querySelectorAll<HTMLElement>('.chord-button'),
  ]);
  const label = group.querySelector<HTMLElement>('.chord-row-label');
  const first = rows[0];
  const last = rows.at(-1);
  const [a, b] = first ?? [];
  const below = last?.[0];
  if (!roots || !label || !first || !a || !b || !below || below.offsetTop === a.offsetTop) return '';

  const slope = (below.offsetLeft - a.offsetLeft) / (below.offsetTop - a.offsetTop);
  const gap = b.offsetLeft - a.offsetLeft - a.offsetWidth;
  const middle = a.offsetTop + a.offsetHeight / 2;
  // Keep the key edges parallel to the rules and centre each root in its slanted column.
  group.style.setProperty('--chord-angle', `${Math.atan(slope)}rad`);
  const rootMiddle = roots.offsetTop + roots.offsetHeight / 2;
  roots.style.setProperty('--root-shift', `${(rootMiddle - middle) * slope}px`);
  const top = roots.offsetTop - MARGIN;
  const bottom = below.offsetTop + below.offsetHeight + MARGIN;
  // The x of a line, given where it crosses the middle of the first row.
  const at = (x: number, y: number) => (x + (y - middle) * slope).toFixed(1);

  const left = label.offsetLeft - MARGIN;
  const columns = first.map((button) => button.offsetLeft - gap / 2);
  const end = first.at(-1);
  const right = end ? end.offsetLeft + end.offsetWidth + gap / 2 : left;
  return [
    `M${at(left, top)} ${top}L${at(right, top)} ${top}L${at(right, bottom)} ${bottom}L${at(left, bottom)} ${bottom}Z`,
    ...columns.map((x) => `M${at(x, top)} ${top}L${at(x, bottom)} ${bottom}`),
  ].join('');
}
