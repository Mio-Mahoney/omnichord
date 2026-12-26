import { expect, test, type Locator } from '@playwright/test';
import { bypassSmallScreenNotice, openInstrument } from './helpers';

/** Desktop windows, from a big monitor down to a short laptop browser window. */
const WINDOWS = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
];

/** Check the viewport and any parent panels that could clip the element vertically. */
async function fullyShown(target: Locator): Promise<boolean> {
  return target.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.left < 0 || r.bottom > window.innerHeight || r.right > window.innerWidth) return false;
    for (let p = el.parentElement; p; p = p.parentElement) {
      const overflow = getComputedStyle(p).overflowY;
      if (overflow !== 'auto' && overflow !== 'scroll' && overflow !== 'hidden') continue;
      const box = p.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) return false;
    }
    return true;
  });
}

for (const size of WINDOWS) {
  test(`the looper and the rhythm transport are in view at ${size.width}×${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await openInstrument(page);
    for (const name of ['Rec', 'Play', 'Undo', 'Clear', 'Takes…', 'Start']) {
      expect(await fullyShown(page.getByRole('button', { name, exact: true })), name).toBe(true);
    }
    await expect(page.getByText('Press Rec to record a loop')).toBeVisible();
  });
}

test('Portuguese loop controls keep Gravações beside the readout when wrapping', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('online-omnichord:language:v1', 'pt-BR');
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInstrument(page);
  const takes = page.getByRole('button', { name: 'Gravações…', exact: true });
  const record = page.locator('.loop-rec');
  const label = page.getByText('Pressione Gravar', { exact: true });
  const top = (element: Locator) => element.evaluate((el) => el.getBoundingClientRect().top);
  expect(await top(takes)).toBe(await top(record));
  await page.setViewportSize({ width: 1024, height: 768 });
  expect(await top(takes)).toBeGreaterThan(await top(record));
  expect(Math.abs((await top(takes)) - (await top(label)))).toBeLessThan(5);
  expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('on a large screen every control fits with no scrolling and no fade', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInstrument(page);
  const panel = page.locator('.panel-controls');
  expect(await panel.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await expect(panel).not.toHaveAttribute('data-more-below');
  expect(await fullyShown(page.getByRole('button', { name: 'Trackpad' }))).toBe(true);
});

test('a short window shows that the controls panel scrolls, until its end is reached', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 });
  await openInstrument(page);
  const panel = page.locator('.panel-controls');
  await expect(panel).toHaveAttribute('data-more-below');
  await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(panel).not.toHaveAttribute('data-more-below');
  expect(await fullyShown(page.getByRole('button', { name: 'Trackpad' }))).toBe(true);
  await panel.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(panel).toHaveAttribute('data-more-below');
});

test('the display keeps one size whatever it shows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openInstrument(page);
  const display = page.locator('.display');
  const size = async () => {
    const box = await display.boundingBox();
    if (!box) throw new Error('the display is not visible');
    return { width: Math.round(box.width), height: Math.round(box.height) };
  };
  const first = await size();

  await page.keyboard.press('KeyR'); // C, held by memory
  await expect(page.locator('.display-chord')).toHaveText('C');
  expect(await size()).toEqual(first);

  // Transpose C + C7 up six semitones to show F♯maj7 alongside the transpose marker.
  await page.getByLabel('Transpose').fill('6');
  await page.keyboard.down('KeyR');
  await page.keyboard.down('KeyV');
  await expect(page.locator('.display-chord')).toHaveText('F♯maj7');
  await expect(page.locator('.display-info')).toContainText('TR+6');
  expect(await size()).toEqual(first);
  await page.keyboard.up('KeyV');
  await page.keyboard.up('KeyR');

  // Fill the second line with the longest rhythm name, maximum tempo and play indicator.
  await page.getByRole('radio', { name: 'Slow Rock' }).click();
  await page.getByLabel('Tempo').fill('200');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.display-info')).toContainText('Slow Rock 200');
  expect(await size()).toEqual(first);
  // A fixed display can still clip the text inside it.
  expect(
    await page
      .locator('.display-chord, .display-line')
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth)),
  ).toBe(true);
});

/** The labels on `.chord-button`s that are not drawn whole inside their own button. */
function spilledLabels(): string[] {
  const spilled: string[] = [];
  for (const button of document.querySelectorAll('.chord-button[data-marked]')) {
    const b = button.getBoundingClientRect();
    const key = button.querySelector('.chord-button-key');
    const k = key && getComputedStyle(key).display !== 'none' ? key.getBoundingClientRect() : null;
    for (const label of button.querySelectorAll('.chord-button-mark, .chord-button-steps')) {
      // The boxes of the text as drawn, which a label's own box does not bound when it overflows.
      const range = document.createRange();
      range.selectNodeContents(label);
      const boxes = [...range.getClientRects()].filter((r) => r.width > 0);
      const outside = boxes.some(
        (r) => r.left < b.left + 1 || r.right > b.right - 1 || r.top < b.top + 1 || r.bottom > b.bottom - 1,
      );
      const onKey =
        k && boxes.some((r) => r.left < k.right && r.right > k.left && r.top < k.bottom && r.bottom > k.top);
      if (outside || onKey) {
        spilled.push(
          `${label.textContent} on ${button.getAttribute('aria-label')}${onKey ? ' (over its key)' : ''}`,
        );
      }
    }
  }
  return spilled;
}

/** Desktops, tablets (the panels stack below 961px and the buttons turn short) and phones. */
const LABEL_WINDOWS = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1024, height: 768 },
  { width: 960, height: 700 },
  { width: 768, height: 1024 },
  { width: 620, height: 900 },
  { width: 430, height: 932 },
  { width: 390, height: 844 },
];

/**
 * Extras shown on some of the marked buttons but not all: steps or function letters drop on every
 * button together, so that no button looks to be missing its own.
 */
function partlyShownExtras(): string[] {
  const partly: string[] = [];
  for (const [name, selector] of [
    ['steps', '.chord-button-steps'],
    ['function letters', '.chord-button-mark sup'],
  ] as const) {
    const all = [...document.querySelectorAll(selector)];
    const shown = all.filter((el) => el.getClientRects().length > 0).length;
    if (shown > 0 && shown < all.length) partly.push(`${name} on ${shown} of ${all.length} buttons`);
  }
  return partly;
}

for (const size of LABEL_WINDOWS) {
  test(`every library piece's labels fit inside their chord buttons at ${size.width}×${size.height}`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize(size);
    if (size.width <= 600) await bypassSmallScreenNotice(page);
    await openInstrument(page);
    const pieces: { href: string; title: string }[] = [];
    for (const tab of ['songs', 'progressions']) {
      await page.evaluate((h) => {
        window.location.hash = h;
      }, `#/learn/${tab}`);
      const links = page.locator('.library-list a');
      await expect(links.first()).toBeVisible();
      pieces.push(
        ...(await links.evaluateAll((as) =>
          as.map((a) => ({
            href: a.getAttribute('href') ?? '',
            title: a.querySelector('b')?.textContent ?? '',
          })),
        )),
      );
    }
    expect(pieces.length).toBeGreaterThan(20);
    const spilled: string[] = [];
    let labelled = 0;
    for (const mode of ['Plain words', 'Music theory']) {
      for (const [i, piece] of pieces.entries()) {
        await page.evaluate((h) => {
          window.location.hash = h;
        }, piece.href);
        await expect(page.locator('.practice-title b')).toHaveText(piece.title);
        if (i === 0) {
          const toggle = page.locator('.explain-switch button', { hasText: mode });
          await toggle.click();
          await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        }
        labelled += await page.locator('.chord-button[data-marked]').count();
        for (const label of await page.evaluate(spilledLabels))
          spilled.push(`${piece.title}, ${mode}: ${label}`);
        for (const extra of await page.evaluate(partlyShownExtras))
          spilled.push(`${piece.title}, ${mode}: ${extra}`);
      }
    }
    expect(labelled).toBeGreaterThan(300); // every piece was opened and drawn, in both modes
    expect(spilled).toEqual([]);
  });
}
