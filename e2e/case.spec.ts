import { expect, test } from '@playwright/test';
import { openInstrument } from './helpers';

test('held and resting keys follow the frame after resizing, with upright letters', async ({ page }) => {
  await openInstrument(page);
  await page.keyboard.down('r');
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const frame = document.querySelector<SVGPathElement>('.chord-frame path');
          if (!frame || !frame.getTotalLength()) return false;
          const end = frame.getPointAtLength(frame.getTotalLength());
          // The last divider ends at the bottom. Sample its last ten pixels.
          const above = frame.getPointAtLength(frame.getTotalLength() - 10);
          const slope = (end.x - above.x) / (end.y - above.y);
          const matrix = (el: Element) => new DOMMatrix(getComputedStyle(el).transform);
          return (
            !!document.querySelector('.chord-button[data-held]') &&
            [...document.querySelectorAll('.chord-button')].every((key) => {
              const cap = matrix(key);
              const label = key.querySelector('.chord-button-key');
              if (!label) return false;
              const letter = matrix(label);
              return Math.abs(cap.c - slope) < 0.001 && Math.abs(cap.multiply(letter).c) < 0.001;
            })
          );
        }),
      )
      .toBe(true);
  }
  await page.keyboard.up('r');
});
