import { expect, test, type Locator } from '@playwright/test';
import { openInstrument } from './helpers';

/** Desktop windows, from a big monitor down to a short laptop browser window. */
const WINDOWS = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
];

/** Whether the element is drawn whole: inside the window and not cut by a scrolling panel. */
async function fullyShown(target: Locator): Promise<boolean> {
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.left < 0 || r.bottom > window.innerHeight || r.right > window.innerWidth) return false;
    for (let p = el.parentElement; p; p = p.parentElement) {
      const overflow = getComputedStyle(p).overflowY;
      if (overflow !== 'auto' && overflow !== 'scroll' && overflow !== 'hidden') continue;
      const box = p.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) return false;
    }
    return true;
  });
}

for (const size of WINDOWS) {
  test(`the looper and the rhythm transport are in view at ${size.width}×${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openInstrument(page);
    for (const name of ['Rec', 'Play', 'Undo', 'Clear', 'Takes…', 'Start']) {
      expect(await fullyShown(page.getByRole('button', { name, exact: true })), name).toBe(true);
    }
    await expect(page.getByText('Press Rec to record a loop')).toBeVisible();
  });
}

test('on a large screen every control fits with no scrolling and no fade', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInstrument(page);
  const panel = page.locator('.panel-controls');
  expect(await panel.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await expect(panel).not.toHaveAttribute('data-more-below');
  expect(await fullyShown(page.getByRole('button', { name: 'Trackpad' }))).toBe(true);
});

test('a short window shows that the controls panel scrolls, until its end is reached', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await openInstrument(page);
  const panel = page.locator('.panel-controls');
  await expect(panel).toHaveAttribute('data-more-below');
  await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(panel).not.toHaveAttribute('data-more-below');
  expect(await fullyShown(page.getByRole('button', { name: 'Trackpad' }))).toBe(true);
  await panel.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(panel).toHaveAttribute('data-more-below');
});

test('the display keeps one size whatever it shows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInstrument(page);
  const display = page.locator('.display');
  const size = async () => {
    const box = await display.boundingBox();
    if (!box) throw new Error('the display is not visible');
    return { width: Math.round(box.width), height: Math.round(box.height) };
  };
  const first = await size();

  await page.keyboard.press('KeyR'); // C, held by memory
  await expect(page.locator('.display-chord')).toHaveText('C');
  expect(await size()).toEqual(first);

  // The longest names: F♯maj7 (C + C7 moved up 6) with the transpose marker lit.
  await page.getByLabel('Transpose').fill('6');
  await page.keyboard.down('KeyR');
  await page.keyboard.down('KeyV');
  await expect(page.locator('.display-chord')).toHaveText('F♯maj7');
  await expect(page.locator('.display-info')).toContainText('TR+6');
  expect(await size()).toEqual(first);
  await page.keyboard.up('KeyV');
  await page.keyboard.up('KeyR');

  // The longest rhythm name at the top tempo, playing.
  await page.getByRole('radio', { name: 'Slow Rock' }).click();
  await page.getByLabel('Tempo').fill('200');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.display-info')).toContainText('Slow Rock 200');
  expect(await size()).toEqual(first);
  // Nothing in the screen is cut off.
  expect(
    await page
      .locator('.display-chord, .display-line')
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth)),
  ).toBe(true);
});

/** The labels on `.chord-button`s that are not drawn whole inside their own button. */
function spilledLabels(): string[] {
  const spilled: string[] = [];
  for (const button of document.querySelectorAll('.chord-button[data-marked]')) {
    const b = button.getBoundingClientRect();
    const key = button.querySelector('.chord-button-key');
    const k = key && getComputedStyle(key).display !== 'none' ? key.getBoundingClientRect() : null;
    for (const label of button.querySelectorAll('.chord-button-mark, .chord-button-steps')) {
      // The boxes of the text as drawn, which a label's own box does not bound when it overflows.
      const range = document.createRange();
      range.selectNodeContents(label);
      const boxes = [...range.getClientRects()].filter((r) => r.width > 0);
      const outside = boxes.some(
        (r) => r.left < b.left + 1 || r.right > b.right - 1 || r.top < b.top + 1 || r.bottom > b.bottom - 1,
      );
      const onKey =
        k && boxes.some((r) => r.left < k.right && r.right > k.left && r.top < k.bottom && r.bottom > k.top);
      if (outside || onKey) {
        spilled.push(
          `${label.textContent} on ${button.getAttribute('aria-label')}${onKey ? ' (over its key)' : ''}`,
        );
      }
    }
  }
  return spilled;
}

for (const size of [WINDOWS[0], WINDOWS[2], WINDOWS[4]]) {
  test(`every library piece's labels fit inside their chord buttons at ${size.width}×${size.height}`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize(size);
    await openInstrument(page);
    const spilled: string[] = [];
    let labelled = 0;
    for (const tab of ['songs', 'progressions']) {
      await page.evaluate((h) => {
        window.location.hash = h;
      }, `#/learn/${tab}`);
      const links = page.locator('.library-list a');
      await expect(links.first()).toBeVisible();
      const pieces = await links.evaluateAll((as) =>
        as.map((a) => ({
          href: a.getAttribute('href') ?? '',
          title: a.querySelector('b')?.textContent ?? '',
        })),
      );
      expect(pieces.length).toBeGreaterThan(10);
      for (const piece of pieces) {
        await page.evaluate((h) => {
          window.location.hash = h;
        }, piece.href);
        await expect(page.locator('.practice-title b')).toHaveText(piece.title);
        for (const mode of ['Plain words', 'Music theory']) {
          const toggle = page.locator('.explain-switch button', { hasText: mode });
          await toggle.click();
          await expect(toggle).toHaveAttribute('aria-pressed', 'true');
          labelled += await page.locator('.chord-button[data-marked]').count();
          for (const label of await page.evaluate(spilledLabels))
            spilled.push(`${piece.title}, ${mode}: ${label}`);
        }
      }
    }
    expect(labelled).toBeGreaterThan(200); // every piece was opened and drawn
    expect(spilled).toEqual([]);
  });
}
