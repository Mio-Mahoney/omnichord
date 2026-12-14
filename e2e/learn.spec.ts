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

test('a progression is drawn on the buttons with its numerals, roles and notes', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/pop');
  await expect(page.getByRole('img', { name: /^Path on the buttons:/ })).toHaveAccessibleName(
    'Path on the buttons: I (C), then V (G), then vi (Am), then IV (F).',
  );
  const cards = page.locator('.chord-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(1)).toHaveAccessibleName('V, G: Tension. Press T. Notes G B D.');
  await expect(cards.first()).toHaveAttribute('aria-current', 'step');

  // Clicking a chord card moves the guide to it, and its buttons glow on the instrument.
  await cards.nth(2).click();
  await expect(next(page)).toHaveText('Am');
  await expect(target(page)).toHaveAccessibleName('A Minor (key J)');
  await expect(cards.nth(2)).toHaveAttribute('aria-current', 'step');
});

test('chords can be explained in plain words or music theory, and the choice is kept', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/ii-v-i');
  const card = page.locator('.chord-card').first();
  await expect(card).toContainText('Away');
  await expect(card.locator('.chord-tone small')).toHaveText(['root', '3rd', '5th', '7th']);
  await page.getByRole('button', { name: 'Music theory' }).click();
  await expect(page.getByRole('button', { name: 'Music theory' })).toHaveAttribute('aria-pressed', 'true');
  await expect(card).toContainText('Subdominant function');
  await expect(card).toContainText('supertonic');
  await expect(card.locator('.chord-tone small')).toHaveText([
    'root',
    'minor 3rd',
    'perfect 5th',
    'minor 7th',
  ]);
  await expect(page.locator('.harmony-why p')).toContainText('guide-tone line');
  // Chord keys still play the instrument after clicking the switch.
  await page.keyboard.down('KeyH');
  await page.keyboard.down('KeyN');
  await expect(next(page)).toHaveText('G7');
  await page.keyboard.up('KeyN');
  await page.keyboard.up('KeyH');

  await page.reload();
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready');
  await expect(page.getByRole('button', { name: 'Music theory' })).toHaveAttribute('aria-pressed', 'true');
});

test('a song marks its chords on the key map without a path', async ({ page }) => {
  await openLibrary(page, '#/learn/songs/amazing-grace');
  await expect(page.getByRole('img', { name: /^Chords of the song on the buttons:/ })).toHaveAccessibleName(
    'Chords of the song on the buttons: G, C, D, G7.',
  );
  await expect(page.locator('.chord-card')).toHaveCount(4);
  await expect(page.locator('.chart-chip').first()).toContainText('I');
});
