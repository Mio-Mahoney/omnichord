import { expect, test } from '@playwright/test';
import { openInstrument } from './helpers';

const events = (page: import('@playwright/test').Page) =>
  page.evaluate(() => window.__omnichord.engine.diagnostics.rhythmEvents);

test('the rhythm starts, keeps time and stops', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect.poll(() => events(page)).toBeGreaterThan(10);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const stoppedAt = await events(page);
  await page.waitForTimeout(500);
  expect(await events(page)).toBe(stoppedAt);
});

test('sync start begins the rhythm with the first chord', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('button', { name: 'Sync start' }).click();
  expect(await events(page)).toBe(0);
  await page.keyboard.press('KeyT');
  await expect.poll(() => events(page)).toBeGreaterThan(0);
});

test('with auto bass the held chord plays in the rhythm instead of as a pad', async ({ page }) => {
  await openInstrument(page);
  await page.keyboard.press('KeyT'); // G, memory on
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(1);
  await page.keyboard.press('Space');
  await expect
    .poll(() => page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying))
    .toBe(true);
  // The pad fades out; chord stabs (short looped voices) come and go with the beat: rock has three
  // per bar (beats 2, 4 and the "and" of 4), a bar is 2.4 s at 101 BPM.
  await page.waitForTimeout(2600);
  const loops = await page.evaluate(() => window.__audioLog.starts.filter((s) => s.loop).length);
  expect(loops).toBeGreaterThanOrEqual(1 + 3); // the pad + at least one bar of stabs
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(1); // pad is back
});

test('turning Auto bass off while the rhythm runs stops the chord stabs', async ({ page }) => {
  await openInstrument(page);
  await page.keyboard.press('KeyT');
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Auto bass' }).click();
  await page.waitForTimeout(300);
  const loopStarts = () => page.evaluate(() => window.__audioLog.starts.filter((s) => s.loop).length);
  const before = await loopStarts();
  await page.waitForTimeout(2600);
  // Only the pad comes back; no more stabs.
  expect((await loopStarts()) - before).toBeLessThanOrEqual(1);
});

test('settings are remembered across reloads', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('radio', { name: 'Waltz' }).click();
  await page.getByLabel('Tempo').fill('140');
  await page.getByRole('button', { name: 'Memory' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Waltz' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Tempo')).toHaveValue('140');
  await expect(page.getByRole('button', { name: 'Memory' })).toHaveAttribute('aria-pressed', 'false');
});

test('Space toggles the rhythm even after clicking a control with the mouse', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('radio', { name: 'Latin' }).click();
  await page.keyboard.press('Space');
  await expect
    .poll(() => page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying))
    .toBe(true);
  // The radio stayed selected: Space did not re-activate it or anything else.
  await expect(page.getByRole('radio', { name: 'Latin' })).toHaveAttribute('aria-checked', 'true');
});

test('Space still activates a control reached with Tab', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('radio', { name: 'Waltz' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('radio', { name: 'Waltz' })).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying)).toBe(false);
});
