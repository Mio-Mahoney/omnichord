import { expect, test } from '@playwright/test';
import { openInstrument } from './helpers';

// The drawn case is stretched to the window, so its curves could cut across a control.

for (const size of [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
]) {
  test(`everything sits inside the case at ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openInstrument(page);
    const outside = await page.evaluate(() => {
      const face = document.querySelector<SVGPathElement>('.instrument-case-face');
      const toFace = face?.getScreenCTM()?.inverse();
      if (!face || !toFace) return ['the case is not drawn'];
      const parts =
        '.control-group, .chord-frame path, .brand, .loop-deck, .strumplate, .stop-button, .speaker-grille circle';
      return [...document.querySelectorAll(parts)]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          // The controls scroll in a short window: only what their panel shows counts.
          const clip = el.closest('.panel-controls')?.getBoundingClientRect();
          const bottom = Math.min(r.bottom, clip?.bottom ?? Infinity);
          if (bottom <= r.top) return false;
          return [
            [r.left, r.top],
            [r.right, r.top],
            [r.left, bottom],
            [r.right, bottom],
          ].some(([x, y]) => !face.isPointInFill(new DOMPoint(x, y).matrixTransform(toFace)));
        })
        .map((el) => el.getAttribute('class') ?? el.tagName);
    });
    expect(outside).toEqual([]);
  });
}

for (const width of [1440, 1366, 1280, 1279, 1024, 961, 800]) {
  test(`the display and the loop message are not cut off at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await openInstrument(page);
    const fits = await page.evaluate(() => {
      const panel = document.querySelector('.panel-chords')?.getBoundingClientRect();
      const display = document.querySelector('.display')?.getBoundingClientRect();
      const message = document.querySelector('.loop-progress-label');
      return {
        display: !!panel && !!display && display.right <= panel.right && display.left >= panel.left,
        message: !!message && message.scrollWidth <= message.clientWidth,
      };
    });
    expect(fits).toEqual({ display: true, message: true });
  });
}

test('the accent changes on reload, while the case and page keep their colours', async ({ page }) => {
  await openInstrument(page);
  const colours = () =>
    page.evaluate(() => ({
      accent: getComputedStyle(document.documentElement).getPropertyValue('--trim'),
      page: getComputedStyle(document.documentElement).backgroundColor,
      face: getComputedStyle(document.documentElement).getPropertyValue('--case-light'),
    }));
  const before = await colours();
  await page.reload();
  const after = await colours();
  expect(after.accent).not.toBe(before.accent);
  expect({ ...after, accent: '' }).toEqual({ ...before, accent: '' });
});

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
