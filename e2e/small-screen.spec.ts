import { expect, test, type Page } from '@playwright/test';
import { openInstrument } from './helpers';

// Until the phone layout is redesigned, a phone-sized screen is asked to come back on a computer.

const notice = (page: Page) => page.getByRole('heading', { name: 'Not ready for phones yet' });
const instrument = (page: Page) => page.getByRole('group', { name: 'Chord buttons' });

const engineState = (page: Page) => page.evaluate(() => window.__omnichord.engine.getStatus().state);

test('a phone gets the notice instead of the instrument, and downloads none of it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const sounds: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/samples/')) sounds.push(request.url());
  });
  await page.goto('./');
  await expect(notice(page)).toBeVisible();
  await expect(page.getByText(/come back on a laptop or desktop/)).toBeVisible();
  await expect(instrument(page)).toHaveCount(0);
  // Nothing on it leads into the app.
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('link')).toHaveCount(0);

  // Keys do not play the hidden instrument.
  await page.keyboard.press('KeyT');
  await page.keyboard.press('Space');
  const state = await page.evaluate(() => {
    const s = window.__omnichord.instrument.getState();
    return { chord: s.soundingChord, rhythm: s.rhythmPlaying };
  });
  expect(state).toEqual({ chord: null, rhythm: false });

  // No sounds were fetched and nothing was cached for offline use.
  await page.waitForTimeout(1500);
  expect(sounds).toEqual([]);
  expect(await engineState(page)).toBe('loading');
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  expect(await page.evaluate(async () => (await caches.keys()).length)).toBe(0);
});

test('widening the window loads the instrument and opens the view the link asked for', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 700 });
  await page.goto('./#/learn/songs');
  await expect(notice(page)).toBeVisible();
  expect(await engineState(page)).toBe('loading');

  await page.setViewportSize({ width: 900, height: 700 });
  await expect(notice(page)).toHaveCount(0);
  await expect.poll(() => engineState(page), { timeout: 30_000 }).toBe('ready');
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length))
    .toBe(1);
  // The library the link named is on screen, not a screen or more below.
  const heading = page.getByRole('heading', { name: 'Learn to play' });
  await expect.poll(() => heading.evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(700 * 0.3);
  expect(await heading.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1);
  await expect(page.getByRole('searchbox')).toBeVisible();
});

test('the notice covers library and instructions links too, and a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const hash of ['#/learn/songs/amazing-grace', '#/info']) {
    await page.goto(`./${hash}`);
    await expect(notice(page)).toBeVisible();
    await expect(page.getByRole('heading')).toHaveCount(1);
  }
});

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 812, height: 375 }, hasTouch: true, isMobile: true });

  test('gets the notice', async ({ page }) => {
    await page.goto('./');
    await expect(notice(page)).toBeVisible();
  });
});

test('a computer or tablet gets the app, and the notice follows the window size', async ({ page }) => {
  await openInstrument(page); // the default desktop viewport
  await expect(instrument(page)).toBeVisible();
  await expect(notice(page)).toHaveCount(0);

  await page.setViewportSize({ width: 768, height: 1024 }); // a tablet upright
  await expect(instrument(page)).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 420 }); // a short desktop window, with a mouse
  await expect(instrument(page)).toBeVisible();

  await page.setViewportSize({ width: 420, height: 800 });
  await expect(notice(page)).toBeVisible();
  await page.keyboard.press('KeyT');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().soundingChord)).toBeNull();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(notice(page)).toHaveCount(0);
  await expect(instrument(page)).toBeVisible();
  // Back from the notice the page is at the instrument, and it still plays.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.keyboard.press('KeyT');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().soundingChord)).toEqual({
    root: 'G',
    quality: 'major',
  });
});
