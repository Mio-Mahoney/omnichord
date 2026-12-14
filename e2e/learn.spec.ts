import { expect, test, type Page } from '@playwright/test';
import { openInstrument, sounding } from './helpers';

const target = (page: Page) => page.locator('.chord-button[data-target]');
const next = (page: Page) => page.getByTestId('practice-next');
const transpose = (page: Page) =>
  page.evaluate(() => window.__omnichord.instrument.getState().settings.transpose);

async function openLibrary(page: Page, hash: string): Promise<void> {
  await openInstrument(page);
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
}

test('the footer opens the library and Close returns to the instrument', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('link', { name: 'Learn chords & songs' }).click();
  await expect(page.getByRole('heading', { name: 'Learn to play' })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Library sections' })
    .getByRole('link', { name: 'Progressions' })
    .click();
  await page
    .getByRole('link', { name: /I-V-vi-IV/ })
    .first()
    .click();
  await expect(next(page)).toHaveText('C');
  await page.getByRole('link', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Learn to play' })).toHaveCount(0);
  await expect(target(page)).toHaveCount(0);
});

test('playing the highlighted chords steps through a progression and loops', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/pop');
  await expect(next(page)).toHaveText('C');
  await expect(target(page)).toHaveCount(1);
  await expect(target(page)).toHaveAccessibleName('C Major (key R)');

  // A wrong chord does not move on.
  await page.keyboard.press('KeyY'); // D major
  await expect(next(page)).toHaveText('C');

  for (const [key, then] of [
    ['KeyR', 'G'], // C
    ['KeyT', 'Am'], // G
    ['KeyJ', 'F'], // A minor
    ['KeyE', 'C'], // F, then round to the start
  ] as const) {
    await page.keyboard.press(key);
    await expect(next(page)).toHaveText(then);
  }
  await expect(page.locator('.practice-count')).toHaveText('1 / 4');
});

test('a 7th chord made of two buttons counts once both are held', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/ii-v-i');
  await expect(next(page)).toHaveText('Dm7');
  await expect(target(page)).toHaveCount(2); // D minor + D 7th
  await page.keyboard.down('KeyH'); // D minor
  await expect(next(page)).toHaveText('Dm7');
  await page.keyboard.down('KeyN'); // D 7th
  await expect.poll(() => sounding(page)).toEqual({ root: 'D', quality: 'minor7' });
  await expect(next(page)).toHaveText('G7');
  await page.keyboard.up('KeyN');
  await page.keyboard.up('KeyH');
});

test('a song in a key off the buttons sets the transpose it needs', async ({ page }) => {
  await openLibrary(page, '#/learn/songs/im-yours');
  await expect(next(page)).toHaveText('B');
  await expect.poll(() => transpose(page)).toBe(1);
  // B sounds from the B♭ column, a semitone up.
  await expect(target(page)).toHaveAccessibleName('B Major (key W)');
  await expect(page.getByText('G♯m', { exact: true }).first()).toBeVisible();

  // Moving the song to G major needs no transpose.
  await page.getByRole('combobox', { name: 'Key' }).selectOption({ label: 'G major' });
  await expect(next(page)).toHaveText('G');
  await expect.poll(() => transpose(page)).toBe(0);
  await expect(target(page)).toHaveAccessibleName('G Major (key T)');
});

test('a transpose that does not fit is flagged with a fix', async ({ page }) => {
  await openLibrary(page, '#/learn/songs/stand-by-me');
  await expect(next(page)).toHaveText('A');
  await page.getByLabel('Transpose').fill('3');
  await expect(target(page)).toHaveCount(0);
  await page.getByRole('button', { name: /Set transpose/ }).click();
  await expect(next(page)).toHaveText('A');
  await expect(target(page)).toHaveCount(1);
});

test('words are shown only for public-domain songs', async ({ page }) => {
  await openLibrary(page, '#/learn/songs/amazing-grace');
  await expect(page.locator('.chart-lyric').first()).toHaveText('Amazing grace! How sweet the sound');
  await page.evaluate(() => {
    window.location.hash = '#/learn/songs/let-it-be';
  });
  await expect(next(page)).toHaveText('C');
  await expect(page.locator('.chart-lyric')).toHaveCount(0);
});

test('the suggested rhythm and tempo can be applied', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/blues');
  await page.getByRole('button', { name: 'Use Swing, 110 bpm' }).click();
  await expect(page.getByRole('button', { name: 'Rhythm: Swing, 110 bpm' })).toBeDisabled();
  await expect(page.locator('.display-info')).toContainText('Swing 110');
});

test('clicking a chart chord jumps the guide to it', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/canon');
  await page.locator('.chart-chip').nth(3).click();
  await expect(next(page)).toHaveText('F♯m');
  // F♯ is not a column, so the Canon in D plays two semitones up: F♯m is the E minor button.
  expect(await transpose(page)).toBe(2);
  await expect(target(page)).toHaveAccessibleName('F♯ Minor (key K)');
  // The clicked chip keeps focus, but chord keys still play.
  await page.keyboard.press('KeyK');
  await expect(next(page)).toHaveText('G');
  await expect(page.locator('.practice-count')).toHaveText('5 / 8');
});
