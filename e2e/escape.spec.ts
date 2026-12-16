import { expect, test, type Page } from '@playwright/test';
import { loopPhase, loopState, openInstrument } from './helpers';

// Escape is the panic button: it has to work wherever keyboard focus happens to be.

const playing = (page: Page) =>
  page.evaluate(() => {
    const s = window.__omnichord.instrument.getState();
    return { chord: s.soundingChord !== null, rhythm: s.rhythmPlaying };
  });

/** A chord, the rhythm and a loop of three notes, all sounding. */
async function startEverything(page: Page): Promise<void> {
  await page.keyboard.press('Enter');
  await expect.poll(() => loopPhase(page)).toBe('armed');
  await page.keyboard.press('KeyT'); // G major: recording starts here
  await expect.poll(() => loopPhase(page)).toBe('recording');
  for (const key of ['Digit1', 'Digit5', 'Digit8']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(200);
  }
  await page.keyboard.press('Enter');
  await expect.poll(() => loopPhase(page)).toBe('playing');
  await page.keyboard.press('Space');
  expect(await playing(page)).toEqual({ chord: true, rhythm: true });
}

async function expectSilenceWithTheTakeKept(page: Page): Promise<void> {
  expect(await playing(page)).toEqual({ chord: false, rhythm: false });
  expect(await loopPhase(page)).toBe('stopped');
  expect((await loopState(page)).take).not.toBeNull();
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(0);
}

const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return el instanceof HTMLInputElement ? `input:${el.type}` : (el?.tagName.toLowerCase() ?? '');
  });

/** Presses Tab until focus is on the wanted kind of control, as a keyboard user would. */
async function tabTo(page: Page, kind: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    if ((await focused(page)) === kind) return;
  }
  throw new Error(`Tab never reached a ${kind}`);
}

test.beforeEach(async ({ page }) => {
  await openInstrument(page);
});

test('Escape stops everything from a button focused with Tab', async ({ page }) => {
  await startEverything(page);
  await tabTo(page, 'button');
  await page.keyboard.press('Escape');
  await expectSilenceWithTheTakeKept(page);
});

test('Escape stops everything from a slider focused with Tab', async ({ page }) => {
  await startEverything(page);
  await tabTo(page, 'input:range');
  const value = await page.evaluate(() => (document.activeElement as HTMLInputElement).value);
  await page.keyboard.press('Escape');
  await expectSilenceWithTheTakeKept(page);
  expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe(value);
});

test('Escape stops everything from a button focused with a click', async ({ page }) => {
  await startEverything(page);
  const memory = page.getByRole('button', { name: 'Memory' });
  await memory.click();
  await expect(memory).toBeFocused();
  await page.keyboard.press('Escape');
  await expectSilenceWithTheTakeKept(page);
});

test('Escape in the Takes dialog still closes the dialog', async ({ page }) => {
  await page.keyboard.press('KeyT');
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Takes…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  // The dialog took the key: the music goes on until Escape is pressed again.
  expect(await playing(page)).toEqual({ chord: true, rhythm: true });
  await page.keyboard.press('Escape');
  expect(await playing(page)).toEqual({ chord: false, rhythm: false });
});

test('Space and Enter still press a button focused with Tab', async ({ page }) => {
  const memory = page.getByRole('button', { name: 'Memory' });
  const before = await memory.getAttribute('aria-pressed');
  await memory.focus(); // focus that did not come from a pointer, like Tab
  await page.keyboard.press('Space');
  await expect(memory).not.toHaveAttribute('aria-pressed', before ?? '');
  await page.keyboard.press('Enter');
  await expect(memory).toHaveAttribute('aria-pressed', before ?? '');
  // Neither key reached the instrument: no rhythm, no loop armed.
  expect((await playing(page)).rhythm).toBe(false);
  expect(await loopPhase(page)).toBe('empty');
});
