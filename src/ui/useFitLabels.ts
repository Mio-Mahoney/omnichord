import { useLayoutEffect, type RefObject } from 'react';

/**
 * The ways a chord button's numerals can be set, from the most to the least spread out:
 * - stack: each chord type small under its degree, each numeral on lines of its own
 * - lines: one line per numeral, chord type beside the degree
 * - row: every numeral on one line, joined by " / "
 * A tall narrow button (a desktop window) suits a stack, a wide short one (a tablet) a row.
 */
export const LAYOUTS = ['stack', 'lines', 'row'] as const;
export type LabelLayout = (typeof LAYOUTS)[number];

/**
 * Where a progression's step numbers go: under the numerals, beside them (a short wide button), or
 * nowhere when no room is left for a readable numeral. The step strip in the practice bar lists
 * every step anyway.
 */
export type StepsPlacement = 'below' | 'beside' | 'hidden';

/** The font size the numerals are measured at; their size scales from it. */
const REFERENCE = 20;

/** The numerals' largest size, in rem: the size a big desktop button sets them at. */
const LARGEST = 1.3;

/**
 * The smallest numeral worth keeping its extras for, in px. When a numeral would be smaller, the
 * steps give way on every button, then the theory view's function letters: the colour of a button
 * still tells its role.
 */
export const SMALLEST_READABLE = 9;

export interface Box {
  readonly width: number;
  readonly height: number;
}

export interface Fit {
  readonly layout: LabelLayout;
  readonly placement: StepsPlacement;
  /** The numerals' font size, in px. */
  readonly size: number;
}

/**
 * The layout and steps placement that set a button's numerals biggest inside `face`, and that size,
 * no bigger than `largest`. `numerals` is the numerals' size in each layout at the reference font
 * size; `steps`, the steps' size under and beside them (null when the button shows none); `gap`, the
 * space between the two. Earlier layouts win a near tie, so a label keeps its usual look when
 * another is barely bigger. The steps are only dropped when they would leave too small a numeral.
 */
export function bestFit(
  face: Box,
  numerals: Readonly<Record<LabelLayout, Box>>,
  steps: { readonly below: Box; readonly beside: Box } | null,
  gap: number,
  largest: number,
): Fit {
  const fitIn = (room: Box, placement: StepsPlacement): Fit =>
    LAYOUTS.reduce<Fit | null>((best, layout) => {
      const { width, height } = numerals[layout];
      const scale = Math.min(room.width / Math.max(width, 1), room.height / Math.max(height, 1));
      const size = Math.max(0, Math.min(largest, REFERENCE * scale));
      return !best || size > best.size + 0.5 ? { layout, placement, size } : best;
    }, null) ?? { layout: 'stack', placement, size: 0 };
  let fit = fitIn(face, 'hidden');
  if (steps) {
    const below = fitIn({ width: face.width, height: face.height - steps.below.height - gap }, 'below');
    const beside = fitIn({ width: face.width - steps.beside.width - gap, height: face.height }, 'beside');
    const shown = beside.size > below.size + 0.5 ? beside : below;
    if (shown.size >= SMALLEST_READABLE) fit = shown;
  }
  // Rounded down to a quarter pixel: measured text does not scale exactly.
  return { ...fit, size: Math.floor(fit.size * 4) / 4 };
}

interface Button {
  readonly face: HTMLElement;
  readonly mark: HTMLElement;
  readonly steps: HTMLElement | null;
  /** The numerals' size in each layout, at the reference font size. */
  readonly numerals: Record<LabelLayout, Box>;
  /** The steps' size under and beside the numerals. */
  readonly stepBoxes: Record<'below' | 'beside', Box>;
  size: number;
}

const NO_BOX: Box = { width: 0, height: 0 };

const boxOf = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect();
  return { width: r.width, height: r.height };
};

/** Whether the labels set in a button's face stay inside it. */
function fits({ face, mark, steps }: Button): boolean {
  const f = face.getBoundingClientRect();
  return [mark, steps].every((el) => {
    if (!el || getComputedStyle(el).display === 'none') return true;
    const r = el.getBoundingClientRect();
    return (
      r.left >= f.left - 0.01 &&
      r.right <= f.right + 0.01 &&
      r.top >= f.top - 0.01 &&
      r.bottom <= f.bottom + 0.01
    );
  });
}

/** Measures the numerals of `buttons` in every layout, at the reference size. */
function measureNumerals(buttons: readonly Button[]): void {
  // Each read follows a write to every button, so the page is laid out once per layout, not per button.
  for (const layout of LAYOUTS) {
    for (const { face, mark } of buttons) {
      face.dataset.layout = layout;
      mark.style.fontSize = `${REFERENCE}px`;
    }
    for (const b of buttons) b.numerals[layout] = boxOf(b.mark);
  }
}

function apply(b: Button, fit: Fit): void {
  b.face.dataset.layout = fit.layout;
  b.face.dataset.steps = fit.placement;
  b.size = fit.size;
  b.mark.style.fontSize = `${b.size}px`;
}

/** Fits the labels of every marked chord button under `root`. */
function fitAll(root: HTMLElement): void {
  const buttons: Button[] = [];
  for (const face of root.querySelectorAll<HTMLElement>('.chord-button-face')) {
    const mark = face.querySelector<HTMLElement>('.chord-button-mark');
    if (!mark) continue;
    delete face.dataset.letters;
    buttons.push({
      face,
      mark,
      steps: face.querySelector<HTMLElement>('.chord-button-steps'),
      numerals: { stack: NO_BOX, lines: NO_BOX, row: NO_BOX },
      stepBoxes: { below: NO_BOX, beside: NO_BOX },
      size: 0,
    });
  }
  measureNumerals(buttons);
  for (const placement of ['below', 'beside'] as const) {
    for (const { face } of buttons) face.dataset.steps = placement;
    for (const b of buttons) if (b.steps) b.stepBoxes[placement] = boxOf(b.steps);
  }
  const largest = LARGEST * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const room = (b: Button): Box => ({ width: b.face.clientWidth, height: b.face.clientHeight });
  const gaps = buttons.map((b) => parseFloat(getComputedStyle(b.face).rowGap) || 0);
  const fitted = buttons.map((b, i) =>
    bestFit(room(b), b.numerals, b.steps ? b.stepBoxes : null, gaps[i] ?? 0, largest),
  );
  buttons.forEach((b, i) => {
    apply(b, fitted[i] ?? { layout: 'stack', placement: 'hidden', size: 0 });
  });
  shrinkToFit(buttons);

  const withSteps = buttons.filter((b) => b.steps);
  // When one button has no room for its steps, every button gives them up (the same on all of them,
  // so none looks to be missing its own), and the numerals grow again...
  const dropSteps = () => {
    if (!withSteps.some((b) => b.face.dataset.steps === 'hidden' || b.size < SMALLEST_READABLE)) return;
    const shown = withSteps.filter((b) => b.face.dataset.steps !== 'hidden');
    const regrown = shown.map((b) => bestFit(room(b), b.numerals, null, 0, largest));
    shown.forEach((b, i) => {
      apply(b, regrown[i] ?? { layout: 'stack', placement: 'hidden', size: 0 });
    });
    shrinkToFit(shown);
  };
  dropSteps();

  // ...and then, the same way, their function letters.
  const lettered = buttons.filter((b) => b.mark.querySelector('sup'));
  if (!lettered.some((b) => b.size < SMALLEST_READABLE)) return;
  for (const { face } of lettered) face.dataset.letters = 'hidden';
  measureNumerals(lettered);
  const unlettered = lettered.map((b) =>
    bestFit(
      room(b),
      b.numerals,
      b.face.dataset.steps === 'hidden' ? null : b.stepBoxes,
      gaps[buttons.indexOf(b)] ?? 0,
      largest,
    ),
  );
  lettered.forEach((b, i) => {
    apply(b, unlettered[i] ?? { layout: 'stack', placement: 'hidden', size: 0 });
  });
  shrinkToFit(lettered);
  dropSteps();
}

/** Text does not scale exactly with its font size: a label still a hair too big steps down. */
function shrinkToFit(buttons: readonly Button[]): void {
  for (let round = 0; round < 8; round++) {
    const over = buttons.filter((b) => !fits(b));
    if (over.length === 0) return;
    for (const b of over) {
      b.size = Math.max(0, b.size - 0.25);
      b.mark.style.fontSize = `${b.size}px`;
    }
  }
}

/**
 * Sets the numerals on every marked chord button inside `ref` to the largest size that fits the
 * button, in the layout that allows it, and again whenever the buttons change size. `labels` names
 * what is drawn, so new labels are fitted too.
 */
export function useFitLabels(ref: RefObject<HTMLElement | null>, labels: string): void {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !labels) return;
    fitAll(root);
    const observer = new ResizeObserver(() => {
      fitAll(root);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
    };
  }, [ref, labels]);
}
