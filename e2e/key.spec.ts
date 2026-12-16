import { expect, test, type Page } from '@playwright/test';
import { openInstrument, padChords } from './helpers';

// Lessons name notes and chords for the key the learner chose, and the instrument names its columns
// the same way, so a chord in the guide can be found on the buttons.

async function openLibrary(page: Page, hash: string): Promise<void> {
  await openInstrument(page);
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await expect(page.getByTestId('practice-next')).toBeVisible();
}

const why = (page: Page) => page.locator('.harmony-why p');
const cardNames = (page: Page) => page.locator('.chord-card-name').allTextContents();
const columns = (page: Page) => page.locator('.chord-roots span').allTextContents();
const setKey = (page: Page, pitchClass: number) =>
  page.locator('.piece-settings select').selectOption(String(pitchClass));

test('the pop explanation follows the key in both views', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/pop');
  await page.getByRole('button', { name: 'Music theory' }).click();
  await expect(why(page)).toContainText('the roots C-G-A-F');

  await setKey(page, 7); // G major, a sharp key
  expect(await cardNames(page)).toEqual(['G', 'D', 'Em', 'C']);
  await expect(why(page)).toContainText('the roots G-D-E-C');
  await expect(why(page)).not.toContainText('C-G-A-F');
  await page.getByRole('button', { name: 'Plain words' }).click();
  await expect(why(page)).toContainText('Em and C have two notes in common (E and G)');

  await setKey(page, 3); // E♭ major, a flat key
  expect(await cardNames(page)).toEqual(['E♭', 'B♭', 'Cm', 'A♭']);
  await expect(why(page)).toContainText('Cm and A♭ have two notes in common (C and E♭)');
  await page.getByRole('button', { name: 'Music theory' }).click();
  await expect(why(page)).toContainText('the roots E♭-B♭-C-A♭');
});

test('the ii-V-I guide tones are named in the chosen key', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/ii-v-i');
  await page.getByRole('button', { name: 'Music theory' }).click();
  await expect(why(page)).toContainText('(C to B, F to E)');
  await setKey(page, 2); // D major
  expect(await cardNames(page)).toEqual(['Em7', 'A7', 'Dmaj7']);
  await expect(why(page)).toContainText('(D to C♯, G to F♯)');
  await setKey(page, 10); // B♭ major
  expect(await cardNames(page)).toEqual(['Cm7', 'F7', 'B♭maj7']);
  await expect(why(page)).toContainText('(B♭ to A, E♭ to D)');
});

test("I'm Yours in B major: G♯m is found on a column named G♯", async ({ page }) => {
  await openLibrary(page, '#/learn/songs/im-yours');
  await expect(page.locator('.practice-title')).toContainText('B major');
  expect(await cardNames(page)).toEqual(['B', 'F♯', 'G♯m', 'E']);

  // The instrument spells its columns as the lesson spells its chords: no A♭ beside a G♯m.
  const names = await columns(page);
  expect(names).toContain('G♯');
  expect(names).not.toContain('A♭');

  // The guide's keys for G♯m are the keys of the button whose accessible name says G♯ Minor.
  const card = page.locator('.chord-card', { hasText: 'G♯m' });
  const key = (await card.locator('kbd').first().textContent()) ?? '';
  const button = page.getByRole('button', { name: `G♯ Minor (key ${key})` });
  await expect(button).toHaveAttribute('data-marked', 'true');

  // Playing through to it: same keys, same pitch as before, and the display agrees with the guide.
  const transpose = await page.evaluate(() => window.__omnichord.instrument.getState().settings.transpose);
  for (const name of ['B', 'F♯']) {
    await expect(page.getByTestId('practice-next')).toHaveText(name);
    await page.locator('.chord-button[data-target]').click();
  }
  await expect(page.getByTestId('practice-next')).toHaveText('G♯m');
  await expect(button).toHaveAttribute('data-target', 'true');
  await page.keyboard.press(`Key${key}`);
  await expect(page.locator('.display-chord')).toHaveText('G♯m');
  await expect(page.getByTestId('practice-next')).toHaveText('E');
  const state = await page.evaluate(() => {
    const s = window.__omnichord.instrument.getState();
    return { chord: s.soundingChord, transpose: s.settings.transpose };
  });
  const pitch = { Eb: 3, Bb: 10, F: 5, C: 0, G: 7, D: 2, A: 9, E: 4, B: 11 }[state.chord?.root ?? ''] ?? NaN;
  expect(state.chord?.quality).toBe('minor');
  expect((((pitch + state.transpose) % 12) + 12) % 12).toBe(8); // G♯ / A♭ sounds
  expect(state.transpose).toBe(transpose);

  // Free play keeps the app's usual names and the same transpose.
  await page.getByRole('link', { name: 'Close library' }).click();
  await expect.poll(() => columns(page)).toContain('A♭');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().settings.transpose)).toBe(
    transpose,
  );
  expect((await padChords(page)).at(-1)).toBe('A♭m');
});

test('a song note names its chords in the chosen key', async ({ page }) => {
  await openLibrary(page, '#/learn/songs/someone-like-you');
  const note = page.locator('.piece .library-fine').first();
  await expect(note).toHaveText('E/G♯ is played as plain E.');
  await setKey(page, 0); // from A major to C major
  expect(await cardNames(page)).toEqual(['C', 'G', 'Am', 'F']);
  await expect(note).toHaveText('G/B is played as plain G.');
});
