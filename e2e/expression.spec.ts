import { expect, test, type Page } from '@playwright/test';
import { harpNotes, openInstrument, padChords } from './helpers';

const expression = (page: Page) =>
  page.evaluate(() => {
    const { vibrato, tone } = window.__omnichord.instrument.getState().settings;
    return { vibrato, tone };
  });

async function overChords(page: Page): Promise<void> {
  const box = await page.locator('.chord-buttons').boundingBox();
  if (!box) throw new Error('chord buttons are not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

test('two-finger scrolling over the instrument plays vibrato and tone', async ({ page }) => {
  await openInstrument(page);
  await overChords(page);
  await page.mouse.wheel(0, 300); // fingers up, natural scrolling
  await expect.poll(async () => (await expression(page)).vibrato).toBeCloseTo(0.5);
  await expect(page.getByLabel('Vibrato')).toHaveValue('0.5');
  await page.mouse.wheel(-120, 0); // fingers right
  await expect.poll(async () => (await expression(page)).tone).toBeCloseTo(0.7);
  await page.mouse.wheel(0, -2000); // all the way down, and past it
  await expect.poll(async () => (await expression(page)).vibrato).toBe(0);
  // The page itself did not scroll.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('scrolling over the controls panel scrolls it instead', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await openInstrument(page);
  const panel = page.locator('.panel-controls');
  const box = await panel.boundingBox();
  if (!box) throw new Error('controls are not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await expression(page)).vibrato).toBe(0);
});

test('with Trackpad off, scrolling leaves vibrato and tone alone', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('button', { name: 'Trackpad' }).click();
  await overChords(page);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(200);
  expect(await expression(page)).toEqual({ vibrato: 0, tone: 0.5 });
});

test('synthesized voices replace the recordings and are remembered', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('region', { name: 'Chord', exact: true }).getByLabel('Voice').selectOption('Organ');
  await page.getByRole('region', { name: 'Harp', exact: true }).getByLabel('Voice').selectOption('Bell');
  await page.evaluate(() => {
    window.__audioLog.starts = [];
  });
  await page.keyboard.press('KeyR'); // C major
  for (const k of ['Digit1', 'Digit2']) await page.keyboard.press(k);
  await expect.poll(() => padChords(page)).toEqual(['C']);
  expect(await harpNotes(page)).toEqual([55, 60]);
  // Nothing came from a recording: chord and notes are oscillators.
  expect(await page.evaluate(() => window.__audioLog.starts.length)).toBe(0);

  await page.reload();
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready');
  await expect(page.getByRole('region', { name: 'Chord', exact: true }).getByLabel('Voice')).toHaveValue(
    'organ',
  );
  await expect(page.getByRole('region', { name: 'Harp', exact: true }).getByLabel('Voice')).toHaveValue(
    'bell',
  );
});
