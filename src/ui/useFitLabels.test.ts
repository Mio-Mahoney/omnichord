import { describe, expect, it } from 'vitest';
import { bestFit, SMALLEST_READABLE } from './useFitLabels';

// "♭VImaj7" measured at 20px: stacked it is narrow and tall, on one line wide and short.
const VI_MAJ7 = {
  stack: { width: 29, height: 34 },
  lines: { width: 58, height: 20 },
  row: { width: 58, height: 20 },
};

// "1 3 5 7 9": wrapped under a numeral, and on one line beside it.
const FIVE_STEPS = { below: { width: 27, height: 40 }, beside: { width: 50, height: 15 } };

describe('bestFit', () => {
  it('stacks the chord type under the degree on a tall narrow button', () => {
    expect(bestFit({ width: 27, height: 73 }, VI_MAJ7, null, 3, 20.8)).toEqual({
      layout: 'stack',
      placement: 'hidden',
      size: 18.5,
    });
  });

  it('puts the numeral on one line on a short wide button', () => {
    expect(bestFit({ width: 46, height: 23 }, VI_MAJ7, null, 3, 20.8)).toMatchObject({
      layout: 'lines',
      size: 15.75,
    });
  });

  it('never sets the numerals bigger than the largest size', () => {
    expect(bestFit({ width: 200, height: 200 }, VI_MAJ7, null, 3, 20.8)).toMatchObject({
      layout: 'stack',
      size: 20.75,
    });
  });

  it('keeps the earlier layout in a near tie', () => {
    const tie = {
      stack: { width: 20, height: 20 },
      lines: { width: 19.8, height: 20 },
      row: { width: 40, height: 10 },
    };
    expect(bestFit({ width: 20, height: 20 }, tie, null, 3, 30).layout).toBe('stack');
  });

  it('sets two numerals side by side when a button is too short for two lines', () => {
    const two = {
      stack: { width: 22, height: 56 },
      lines: { width: 30, height: 43 },
      row: { width: 70, height: 20 },
    };
    expect(bestFit({ width: 46, height: 23 }, two, null, 3, 20.8).layout).toBe('row');
  });

  it('shows the steps under the numeral on a tall button', () => {
    const i = {
      stack: { width: 6, height: 20 },
      lines: { width: 6, height: 20 },
      row: { width: 6, height: 20 },
    };
    expect(bestFit({ width: 27, height: 73 }, i, FIVE_STEPS, 3, 20.8)).toMatchObject({
      placement: 'below',
      size: 20.75,
    });
  });

  it('shows the steps beside the numeral on a wide short button', () => {
    const i = {
      stack: { width: 6, height: 20 },
      lines: { width: 6, height: 20 },
      row: { width: 6, height: 20 },
    };
    const short = { below: { width: 60, height: 15 }, beside: { width: 50, height: 15 } };
    expect(bestFit({ width: 62, height: 23 }, i, short, 3, 20.8).placement).toBe('beside');
  });

  it('drops the steps when they would leave the numeral unreadable', () => {
    const fit = bestFit({ width: 18, height: 25 }, VI_MAJ7, FIVE_STEPS, 2, 20.8);
    expect(fit.placement).toBe('hidden');
    expect(fit.size).toBeGreaterThanOrEqual(SMALLEST_READABLE);
  });
});
