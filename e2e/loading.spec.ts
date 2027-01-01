import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('a sound that fails to load is reported, and can be tried again', async ({ page }) => {
  const broken = '**/samples/chords/c.mp3';
  await page.route(broken, (route) => route.fulfill({ status: 500 }));
  await page.goto('./');
  const display = page.locator('.display');
  await expect(display).toContainText('Could not load sounds: chords/c.mp3: HTTP 500');
  // The downloads that were still under way do not bring the progress bar back.
  await page.waitForTimeout(500);
  await expect(display).toContainText('Could not load sounds');

  await page.unroute(broken);
  await display.getByRole('button', { name: 'Try again' }).click();
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready');
  await expect(display).not.toContainText('Could not load sounds');
});
