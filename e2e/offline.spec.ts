import { expect, test } from '@playwright/test';
import { harpNotes } from './helpers';

test('after one visit the instrument loads and plays with no network', async ({ page, context }) => {
  await page.goto('./');
  // Wait until the service worker has precached everything and controls the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect(page.getByText('Works offline')).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready', null, {
    timeout: 30_000,
  });
  await page.keyboard.press('Digit1');
  expect(await harpNotes(page)).toEqual([55]);
  await page.goto('./#/info');
  await expect(page.getByRole('heading', { name: 'The real thing is way more fun' })).toBeVisible();
  await context.setOffline(false);
});
