import { expect, test, type Locator, type Page } from '@playwright/test';
import { bypassSmallScreenNotice, openInstrument, sounding } from './helpers';

// The instrument, the library under it and the instructions share one scrolling page. Changing view
// has to bring the new view on screen and move keyboard focus to it.

// The phone widths here test the layout behind the notice that phone visitors get for now.
test.beforeEach(async ({ page }) => {
  await bypassSmallScreenNotice(page);
});

const SIZES = [
  { name: 'phone', viewport: { width: 375, height: 812 } },
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
] as const;

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** Top and bottom of an element in the viewport, and the viewport's height. */
async function placed(locator: Locator): Promise<{ top: number; bottom: number; height: number }> {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, height: window.innerHeight };
  });
}

/** Waits until the whole element is on screen, clear of the practice bar pinned above it (if any). */
async function expectOnScreen(page: Page, locator: Locator, message: string): Promise<void> {
  await expect
    .poll(async () => {
      const box = await placed(locator);
      const bar = page.locator('.practice-bar');
      const pinned = (await bar.count()) > 0 ? (await placed(bar)).bottom : 0;
      return box.top >= pinned - 1 && box.bottom <= box.height + 1;
    }, message)
    .toBe(true);
}

/**
 * Waits until the element starts in the top part of the viewport, as the start of a view should. A
 * page too short to scroll that far has it on screen with the page scrolled to its end.
 */
async function expectAtTop(locator: Locator, message: string): Promise<void> {
  await expect
    .poll(async () => {
      const box = await placed(locator);
      const atEnd = await locator.evaluate(
        () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
      );
      return box.top >= -1 && (box.top < box.height * 0.3 || (atEnd && box.bottom <= box.height));
    }, message)
    .toBe(true);
}

const heading = (page: Page) => page.getByRole('heading', { name: 'Learn to play' });
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Library sections' });
const brand = (page: Page) => page.locator('.brand');
const chords = (page: Page) => page.locator('.chord-buttons');

for (const { name, viewport } of SIZES) {
  test.describe(name, () => {
    // Without the glide every position can be asserted the moment the view has changed.
    test.use({ viewport, reducedMotion: 'reduce' });

    test('each view opens at its start, and closing one returns to where it came from', async ({ page }) => {
      await openInstrument(page);

      // The library opens at its heading and tabs.
      await page.getByRole('link', { name: 'Learn chords & songs' }).click();
      await expectAtTop(heading(page), 'library heading at the top');
      await expectOnScreen(page, tabs(page), 'library tabs on screen');
      await expect(heading(page)).toBeFocused();

      // Changing tab keeps the reader on the tabs.
      await tabs(page).getByRole('link', { name: 'Progressions' }).click();
      await expect(page.getByRole('link', { name: /I-V-vi-IV/ }).first()).toBeVisible();
      await expectAtTop(heading(page), 'library heading still at the top');

      // Opening a piece brings the instrument into view, under the practice bar.
      await page
        .getByRole('link', { name: /I-V-vi-IV/ })
        .first()
        .click();
      await expect(page.getByTestId('practice-next')).toHaveText('C');
      await expectOnScreen(page, chords(page), 'chord buttons on screen under the practice bar');
      await expect(page.getByRole('region', { name: 'Practice' })).toBeFocused();

      // × closes the piece and shows the list it came from.
      await page.getByRole('link', { name: 'Close this piece' }).click();
      await expect(page.getByTestId('practice-next')).toHaveCount(0);
      await expectAtTop(heading(page), 'library heading at the top after closing a piece');
      await expectOnScreen(page, page.getByRole('link', { name: /I-V-vi-IV/ }).first(), 'the list on screen');
      await expect(heading(page)).toBeFocused();

      // The instructions open at their title, however far down the page was.
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      expect(await scrollY(page)).toBeGreaterThan(200);
      await page.getByRole('link', { name: 'Instructions & info' }).click();
      const title = page.getByRole('heading', { level: 1 });
      await expect(title).toBeVisible();
      await expect.poll(() => scrollY(page)).toBe(0);
      await expectOnScreen(page, title, 'instructions title on screen');
      await expectOnScreen(
        page,
        page.getByRole('link', { name: /Back to the instrument/ }).first(),
        'Back link',
      );
      await expect(title).toBeFocused();

      // From the instructions, the library link lands on the library, not at the old offset.
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      await page.getByRole('link', { name: 'Learn chords & songs' }).click();
      await expectAtTop(heading(page), 'library heading at the top, from the instructions');
      await expectOnScreen(page, tabs(page), 'library tabs on screen, from the instructions');

      // Closing the library returns to the instrument.
      await page.getByRole('link', { name: 'Close library' }).click();
      await expect(heading(page)).toHaveCount(0);
      await expect.poll(() => scrollY(page)).toBe(0);
      await expectOnScreen(page, brand(page), 'instrument on screen');
      await expect(page.getByRole('group', { name: 'Omnichord' })).toBeFocused();
    });

    test('the browser Back and Forward buttons land on each view too', async ({ page }) => {
      await openInstrument(page);
      await page.getByRole('link', { name: 'Learn chords & songs' }).click();
      await tabs(page).getByRole('link', { name: 'Songs' }).click();
      await page.getByRole('link', { name: /Amazing Grace/ }).click();
      await expect(page.getByTestId('practice-next')).toBeVisible();
      await expectOnScreen(page, chords(page), 'instrument on screen for the song');
      await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
      });
      await page.getByRole('link', { name: 'Instructions & info' }).click();
      await expect.poll(() => scrollY(page)).toBe(0);

      await page.goBack(); // to the song
      await expect(page.getByTestId('practice-next')).toBeVisible();
      await expectOnScreen(page, chords(page), 'instrument on screen after Back to the song');
      await page.goBack(); // to the song list
      await expect(page.getByTestId('practice-next')).toHaveCount(0);
      await expectAtTop(heading(page), 'library heading at the top after Back');
      await expectOnScreen(page, page.getByRole('searchbox'), 'song list on screen after Back');
      await page.goForward(); // to the song again
      await expect(page.getByTestId('practice-next')).toBeVisible();
      await expectOnScreen(page, chords(page), 'instrument on screen after Forward');
      await page.goBack();
      await page.goBack(); // basics tab: still the library, so the page stays put
      await page.goBack(); // the instrument alone
      await expect(heading(page)).toHaveCount(0);
      await expect.poll(() => scrollY(page)).toBe(0);
    });

    test('playing does not move the page or the focus', async ({ page }) => {
      await openInstrument(page);
      await page.evaluate(() => {
        window.location.hash = '#/learn/progressions/pop';
      });
      await expect(page.getByTestId('practice-next')).toHaveText('C');
      // Read on down the lesson, with focus left on a control there.
      const restart = page.getByRole('button', { name: 'Restart' });
      await restart.focus();
      await page.locator('.chord-cards').scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        window.scrollBy(0, 40);
      });
      const before = await scrollY(page);
      expect(before).toBeGreaterThan(0);

      for (const key of ['KeyR', 'KeyT', 'KeyJ', 'Digit1', 'Digit5']) await page.keyboard.press(key);
      await expect(page.getByTestId('practice-next')).toHaveText('F'); // the guide moved on three steps
      expect(await sounding(page)).toEqual({ root: 'A', quality: 'minor' });
      await page.waitForTimeout(300);
      expect(await scrollY(page)).toBe(before);
      await expect(restart).toBeFocused();
    });
  });
}

for (const { name, viewport } of SIZES) {
  test(`the offline message arriving late does not move the lesson (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    // Hold the offline copy back until the page has been measured.
    await page.addInitScript(() => {
      const container = navigator.serviceWorker;
      const register = container.register.bind(container);
      const released = new Promise<void>((resolve) => {
        window.addEventListener(
          'test:allow-offline',
          () => {
            resolve();
          },
          { once: true },
        );
      });
      container.register = async (...args) => {
        await released;
        return register(...args);
      };
    });
    await page.goto('./#/learn/progressions/pop');
    await expect(page.getByTestId('practice-next')).toBeVisible();
    const message = page.getByText('Works offline', { exact: true });
    await expect(message).toBeHidden();
    const footerHeight = () =>
      page.locator('.footer').evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const before = await footerHeight();
    await page.evaluate(() => {
      window.dispatchEvent(new Event('test:allow-offline'));
    });
    await expect(message).toBeVisible({ timeout: 30_000 });
    expect(await footerHeight()).toBe(before);
  });
}

test('views glide into place when motion is allowed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openInstrument(page);
  await page.getByRole('link', { name: 'Learn chords & songs' }).click();
  await expectAtTop(heading(page), 'library heading at the top');
  await page.getByRole('link', { name: 'Close library' }).click();
  await expect.poll(() => scrollY(page)).toBe(0);
});

test('a link straight into the library opens on the library', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('./#/learn/songs');
  await expectAtTop(heading(page), 'library heading at the top on first load');
});

test('a malformed lesson link falls back to its list and the app keeps working', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const hash of ['#/learn/songs/%', '#/learn/songs/stand-by%2']) {
    await page.goto(`./${hash}`);
    await expect(page.getByRole('searchbox')).toBeVisible();
    await expect(page.getByRole('link', { name: /Stand by Me/i })).toBeVisible();
  }
  // A valid song then opens without a reload.
  await page.getByRole('link', { name: /Stand by Me/i }).click();
  await expect(page.getByTestId('practice-next')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#/learn/songs/stand-by-me');
  expect(errors).toEqual([]);
});
