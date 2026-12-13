import { expect, test } from '@playwright/test';
import { harpNotes, openInstrument, padChords } from './helpers';

const C_MAJOR = [55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100];

test('transpose up a semitone plays D♭ from the C buttons, strumplate included', async ({ page }) => {
  await openInstrument(page);
  await page.getByLabel('Transpose').fill('1');
  await page.keyboard.press('KeyR'); // C major button
  await expect.poll(() => padChords(page)).toEqual(['D♭']);
  for (const k of ['Digit1', 'Digit2', 'Digit3', 'Equal']) await page.keyboard.press(k);
  expect(await harpNotes(page)).toEqual([C_MAJOR[0], C_MAJOR[1], C_MAJOR[2], C_MAJOR[11]].map((m) => m + 1));
  await expect(page.locator('.display-chord')).toHaveText('D♭');
  await expect(page.locator('.chord-roots')).toContainText('D♭');
  await expect(page.getByRole('button', { name: 'D♭ Major (key R)' })).toBeVisible();
});

test('changing transpose moves a sounding chord to the new key at once', async ({ page }) => {
  await openInstrument(page);
  await page.keyboard.press('KeyT'); // G major, held by memory
  await expect.poll(() => padChords(page)).toEqual(['G']);
  await page.getByLabel('Transpose').fill('-1');
  await expect.poll(() => padChords(page)).toEqual(['G', 'F♯']);
  // Only one pad loop is left running.
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(1);
});

test('auto bass follows the transpose', async ({ page }) => {
  await openInstrument(page);
  await page.getByLabel('Transpose').fill('-4');
  await page.keyboard.press('KeyR'); // C major sounds as A♭
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect
    .poll(async () => (await page.evaluate(() => window.__omnichord.engine.diagnostics.bassNotes)).length)
    .toBeGreaterThan(1);
  const bass = await page.evaluate(() => window.__omnichord.engine.diagnostics.bassNotes);
  // Root A♭ and fifth E♭ only.
  for (const midi of bass) expect([8, 3]).toContain(midi % 12);
});

test('transpose is remembered across reloads', async ({ page }) => {
  await openInstrument(page);
  await page.getByLabel('Transpose').fill('3');
  await expect(page.locator('.display-info')).toContainText('TR+3');
  await page.reload();
  await expect(page.getByLabel('Transpose')).toHaveValue('3');
  await expect(page.locator('.chord-roots')).toContainText('F♯'); // E♭ column now sounds F♯
});
