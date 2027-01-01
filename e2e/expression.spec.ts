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

test('the page scrolls outside the instrument, and with Option held over it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openInstrument(page);
  await page.evaluate(() => {
    window.location.hash = '#/learn';
  });
  await expect(page.getByRole('heading', { name: 'Learn to play' })).toBeVisible();

  // Over the library: an ordinary page scroll.
  const library = await page.locator('.library').boundingBox();
  if (!library) throw new Error('library is not visible');
  await page.mouse.move(library.x + 40, Math.min(library.y + 20, 700));
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect((await expression(page)).vibrato).toBe(0);

  // Over the instrument with Option (Alt) held: the page scrolls back, vibrato stays put.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await overChords(page);
  await page.keyboard.down('Alt');
  await page.mouse.wheel(0, 200);
  await page.keyboard.up('Alt');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect((await expression(page)).vibrato).toBe(0);

  // Without Option the instrument still takes the gesture. Let the page finish gliding first: aimed at
  // while it moves, the chords can end up above the window.
  const scrollY = () => page.evaluate(() => window.scrollY);
  await expect
    .poll(async () => {
      const y = await scrollY();
      await page.waitForTimeout(100);
      return (await scrollY()) === y;
    })
    .toBe(true);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect.poll(scrollY).toBe(0);
  await overChords(page);
  await page.mouse.wheel(0, 300);
  await expect.poll(async () => (await expression(page)).vibrato).toBeCloseTo(0.5);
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
  for (const [part, voice] of [
    ['Chord', 'Organ'],
    ['Harp', 'Bell'],
  ] as const) {
    const menu = page.getByRole('region', { name: part, exact: true }).getByLabel('Voice');
    await menu.focus(); // as a click on it does
    await menu.selectOption(voice);
  }
  await page.evaluate(() => {
    window.__audioLog.starts = [];
  });
  // Choosing a voice gives the keys back: R plays C major instead of picking Reed from the menu.
  await page.keyboard.press('KeyR');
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
