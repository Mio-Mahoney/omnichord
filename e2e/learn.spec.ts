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

test('the chord that starts the rhythm with Sync start on moves the guide on', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/pop');
  await page.getByRole('button', { name: 'Sync start' }).click();
  await expect(next(page)).toHaveText('C');
  await page.keyboard.press('KeyR');
  await expect(next(page)).toHaveText('G');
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

test('a progression is drawn on the real buttons with its numerals, roles and steps', async ({ page }) => {
  await openLibrary(page, '#/learn/progressions/pop');
  const marked = page.locator('.chord-button[data-marked]');
  await expect(marked).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'C Major (key R)' })).toHaveAccessibleDescription(
    'I, Home, step 1',
  );
  await expect(page.getByRole('button', { name: 'G Major (key T)' })).toHaveAccessibleDescription(
    'V, Tension, step 2',
  );
  await expect(page.getByRole('button', { name: 'A Minor (key J)' })).toHaveAttribute('data-role', 'home');
  await expect(page.getByRole('button', { name: 'F Major (key E)' })).toHaveAttribute('data-role', 'away');
  // The step strip stays pinned in the practice bar.
  await expect(page.getByRole('list', { name: 'Steps' }).getByRole('button')).toHaveText([
    '1I',
    '2V',
    '3vi',
    '4IV',
  ]);
  // The strumplate names the notes of the chord it plays.
  await expect(page.locator('.strum-zone').first().locator('.strum-tone')).toHaveText('5thG');

  // Pointing at a step previews its chord on the buttons and strumplate without playing it.
  await page.getByRole('button', { name: 'Step 4: IV, F' }).hover();
  await expect(page.getByRole('button', { name: 'F Major (key E)' })).toHaveAttribute('data-preview', 'true');
  await expect(page.locator('.strumplate')).toHaveAttribute('data-preview', 'true');
  await expect(page.locator('.strum-zone').first().locator('.strum-name')).toHaveText('A');
  expect(await sounding(page)).toBeNull();

  // Pressing a marked button still plays it, and the guide moves on.
  await page.mouse.move(0, 0);
  await page.getByRole('button', { name: 'C Major (key R)' }).click();
  await expect(next(page)).toHaveText('G');
  await expect(page.locator('.chord-button-steps [data-current]')).toHaveText('2');

  // Clicking a chord card moves the guide to it, and its buttons glow on the instrument.
  const cards = page.locator('.chord-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(1)).toHaveAccessibleName('V, G: Tension. Press T. Notes G B D.');
  await cards.nth(2).click();
  await expect(next(page)).toHaveText('Am');
  await expect(target(page)).toHaveAccessibleName('A Minor (key J)');
  await expect(cards.nth(2)).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('.instrument')).toBeInViewport();

  // Closing the library takes the marks off the instrument.
  await page.getByRole('link', { name: 'Close', exact: true }).click();
  await expect(marked).toHaveCount(0);
  await expect(page.locator('.strum-tone')).toHaveCount(0);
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
  await expect(page.getByRole('button', { name: 'D Minor (key H)' })).toHaveAccessibleDescription(
    'ii7, Subdominant function, step 1',
  );
  await expect(page.getByRole('button', { name: 'D Minor (key H)' }).locator('sup')).toHaveText('S');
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

test('a song marks its chords on the buttons without step numbers', async ({ page }) => {
  await openLibrary(page, '#/learn/songs/amazing-grace');
  await expect(page.locator('.chord-button[data-marked]')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'G 7th (key B)' })).toHaveAccessibleDescription('I7, Colour');
  await expect(page.locator('.chord-button-steps')).toHaveCount(0);
  // C, left on the strumplate from free play, is not the step being played, so the strumplate shows
  // the next chord, G, ahead; once G is played it shows G as played.
  await expect(page.locator('.strumplate')).toHaveAccessibleDescription('Showing G (I): G B D');
  await page.keyboard.press('KeyT');
  await expect(page.locator('.strumplate')).toHaveAccessibleDescription('Plays G (I): G B D');
  await expect(page.locator('.chord-card')).toHaveCount(4);
  await expect(page.locator('.chart-chip').first()).toContainText('I');
  // The Andalusian cadence has no C, so until one of its chords is held the next one is shown ahead.
  await page.evaluate(() => {
    window.location.hash = '#/learn/progressions/andalusian';
  });
  await expect(page.locator('.strumplate')).toHaveAttribute('data-preview', 'true');
  await expect(page.locator('.strumplate')).toHaveAccessibleDescription('Showing Am (i): A C E');
  await page.keyboard.press('KeyJ');
  await expect(page.locator('.strumplate')).not.toHaveAttribute('data-preview');
});

test('"Know the neighbours" draws the six chords of the key on the buttons', async ({ page }) => {
  await openLibrary(page, '#/learn/basics');
  const opener = page.getByRole('button', { name: 'Show me on the buttons' });
  const dialog = page.getByRole('dialog', { name: 'Know the neighbours' });
  const lit = dialog.locator('.neighbours-button[data-group]');
  const labels = () =>
    lit.evaluateAll((els) =>
      els.map((el) => ({
        group: (el as HTMLElement).dataset.group,
        numeral: el.querySelector('.neighbours-numeral')?.textContent,
        name: el.querySelector('.neighbours-name')?.textContent,
      })),
    );
  // Which of the nine columns (0 = E♭) hold the lit buttons of a row.
  const litColumns = (row: string) =>
    dialog
      .locator(`.neighbours-button[data-map-row="${row}"]`)
      .evaluateAll((els) => els.flatMap((el, col) => (el.hasAttribute('data-group') ? [col] : [])));

  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('In C major');
  expect(await labels()).toEqual([
    { group: 'primary', numeral: 'IV', name: 'F' },
    { group: 'primary', numeral: 'I', name: 'C' },
    { group: 'primary', numeral: 'V', name: 'G' },
    { group: 'relative', numeral: 'ii', name: 'Dm' },
    { group: 'relative', numeral: 'vi', name: 'Am' },
    { group: 'relative', numeral: 'iii', name: 'Em' },
  ]);
  // F C G are the 3rd to 5th columns; Dm Am Em start three columns right of F.
  expect(await litColumns('major')).toEqual([2, 3, 4]);
  expect(await litColumns('minor')).toEqual([5, 6, 7]);

  // Drawn as two rows of nine, and the arrow runs from the middle of IV to the middle of ii.
  const geometry = await dialog.evaluate((el) => {
    const box = (n: Element | null) => n?.getBoundingClientRect() ?? new DOMRect(NaN, NaN);
    const tops = (row: string) =>
      [...el.querySelectorAll(`.neighbours-button[data-map-row="${row}"]`)].map((n) =>
        Math.round(box(n).top),
      );
    const centre = (r: DOMRect) => r.left + r.width / 2;
    const arrow = box(el.querySelector('.neighbours-offset'));
    const iv = box(el.querySelector('.neighbours-button[data-map-row="major"][data-group]'));
    const ii = box(el.querySelector('.neighbours-button[data-map-row="minor"][data-group]'));
    return {
      major: new Set(tops('major')).size,
      minor: new Set(tops('minor')).size,
      majorAboveArrowAboveMinor: iv.bottom <= arrow.top && arrow.bottom <= ii.top,
      startOff: Math.abs(arrow.left - centre(iv)),
      endOff: Math.abs(arrow.right - centre(ii)),
    };
  });
  expect(geometry).toMatchObject({ major: 1, minor: 1, majorAboveArrowAboveMinor: true });
  expect(geometry.startOff).toBeLessThan(3);
  expect(geometry.endOff).toBeLessThan(3);

  // Escape closes it and gives focus back to the button that opened it.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  // So does a click on the backdrop, outside the box.
  await opener.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  // And the close button.
  await opener.click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  // The keys play the instrument again.
  await page.keyboard.press('KeyR');
  expect(await sounding(page)).toEqual({ root: 'C', quality: 'major' });
});

test('"Know the neighbours" names the chords in the key the instrument is transposed to', async ({
  page,
}) => {
  await openInstrument(page);
  await page.getByLabel('Transpose').fill('4');
  const instrumentColumns = await page.locator('.chord-roots span').allTextContents();
  await page.evaluate(() => {
    window.location.hash = '#/learn/basics';
  });
  await page.getByRole('button', { name: 'Show me on the buttons' }).click();
  const dialog = page.getByRole('dialog', { name: 'Know the neighbours' });
  await expect(dialog.locator('.neighbours-key')).toContainText('In E major, with I on the E button');
  // The columns are labelled as on the instrument.
  await expect(dialog.locator('.neighbours-column')).toHaveText(instrumentColumns);
  await expect(dialog.locator('.neighbours-column')).toHaveText([
    'G',
    'D',
    'A',
    'E',
    'B',
    'F♯',
    'D♭',
    'A♭',
    'E♭',
  ]);
  // The chords are spelled for E major; where a button is labelled otherwise, the label is given.
  await expect(dialog.locator('.neighbours-button[data-group] .neighbours-name')).toHaveText([
    'A',
    'E',
    'B',
    'F♯m',
    'C♯m',
    'G♯m',
  ]);
  await expect(dialog.locator('.neighbours-button[data-group] .neighbours-on')).toHaveText([
    'D♭ button',
    'A♭ button',
  ]);
  await expect(dialog.locator('.neighbours-legend')).toContainText('vi C♯m (D♭ button), iii G♯m (A♭ button)');
});
