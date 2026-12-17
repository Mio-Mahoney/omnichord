import { expect, test, type Page } from '@playwright/test';
import { bypassSmallScreenNotice, harpNotes, openInstrument } from './helpers';

// A phone held upright: the strumplate lies across the page and the lesson cards stack. These tests
// are of that layout, which visitors do not reach yet: a notice asks them to come back on a computer.
test.use({ viewport: { width: 375, height: 812 } });

test.beforeEach(async ({ page }) => {
  await bypassSmallScreenNotice(page);
});

const EXPLAIN_KEY = 'online-omnichord:learn-explain:v1';
const MODES = ['plain', 'theory'] as const;

async function openLesson(page: Page, hash: string, mode: (typeof MODES)[number]): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [EXPLAIN_KEY, mode] as const,
  );
  await openInstrument(page);
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await expect(page.getByTestId('practice-next')).toBeVisible();
}

const heldZones = (page: Page) =>
  page.evaluate(() =>
    window.__omnichord.instrument.getState().heldZones.flatMap((held, zone) => (held ? [zone] : [])),
  );

/**
 * Each zone's box in the viewport, with how far its labels reach past it: `spill` for their boxes and
 * `textSpill` for the text inside them (a box can be narrower than its text). Negative is room to spare.
 */
const zoneBoxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.strum-zone')].map((zone) => {
      const r = zone.getBoundingClientRect();
      const labels = [...zone.querySelectorAll('.strum-key, .strum-note, .strum-degree, .strum-name')];
      const past = (l: DOMRect) => Math.max(r.left - l.left, l.right - r.right);
      const textOf = (label: Element) => {
        const text = document.createRange();
        text.selectNodeContents(label);
        return text.getBoundingClientRect();
      };
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        spill: Math.max(...labels.map((label) => past(label.getBoundingClientRect()))),
        textSpill: Math.max(...labels.map((label) => past(textOf(label)))),
      };
    }),
  );

for (const mode of MODES) {
  test(`all 12 strumplate zones fit and answer to their own centre (${mode})`, async ({ page }) => {
    await openLesson(page, '#/learn/progressions/pop', mode);
    await page.keyboard.press('KeyR'); // C: the plate now names the notes it plays
    await page.locator('.strumplate').scrollIntoViewIfNeeded();
    const plate = await page.locator('.strumplate').boundingBox();
    if (!plate) throw new Error('no strumplate');
    const zones = await zoneBoxes(page);
    expect(zones).toHaveLength(12);

    const width = plate.width / 12;
    for (const [i, zone] of zones.entries()) {
      // Inside the plate, a twelfth of it wide, in order, with its labels inside it.
      expect(zone.left, `zone ${i} left`).toBeGreaterThanOrEqual(plate.x - 0.5);
      expect(zone.right, `zone ${i} right`).toBeLessThanOrEqual(plate.x + plate.width + 0.5);
      expect(Math.abs(zone.right - zone.left - width), `zone ${i} width`).toBeLessThan(1.5);
      expect(Math.abs(zone.left - (plate.x + i * width)), `zone ${i} position`).toBeLessThan(1.5);
      expect(zone.spill, `zone ${i} labels`).toBeLessThanOrEqual(0.01);
      // The text has room to spare, since fonts differ a little from one system to the next.
      expect(zone.textSpill, `zone ${i} label text`).toBeLessThanOrEqual(-0.5);
    }

    for (const [i, zone] of zones.entries()) {
      await page.mouse.move((zone.left + zone.right) / 2, (zone.top + zone.bottom) / 2);
      await page.mouse.down();
      expect(await heldZones(page), `pressing the centre of zone ${i}`).toEqual([i]);
      await page.mouse.up();
      expect(await heldZones(page)).toEqual([]);
    }
  });
}

test('dragging across the phone strumplate reaches all 12 zones in order', async ({ page }) => {
  await openLesson(page, '#/learn/progressions/pop', 'plain');
  await page.keyboard.press('KeyR');
  await page.locator('.strumplate').scrollIntoViewIfNeeded();
  const plate = await page.locator('.strumplate').boundingBox();
  if (!plate) throw new Error('no strumplate');
  const before = (await harpNotes(page)).length;
  const y = plate.y + plate.height / 2;
  await page.mouse.move(plate.x + 2, y);
  await page.mouse.down();
  await page.mouse.move(plate.x + plate.width - 2, y, { steps: 30 });
  await page.mouse.up();
  const strummed = (await harpNotes(page)).slice(before);
  expect(strummed).toEqual([55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100]);
});

// ---- Lesson cards and chord button labels -----------------------------------------------------------

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** What a phone shows of the chord cards: overlaps between them and anything spilling out of one. */
const cardLayout = (page: Page) =>
  page.evaluate((overlapsSource) => {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
    const hit = new Function(`return ${overlapsSource}`)() as (a: DOMRect, b: DOMRect) => boolean;
    const cards = [...document.querySelectorAll('.chord-card')];
    const boxes = cards.map((card) => card.getBoundingClientRect());
    const overlapping = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => hit(a, b))).length;
    const parts = cards.map((card, i) => {
      const box = boxes[i] ?? card.getBoundingClientRect();
      const inside = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5;
      };
      const tones = [...card.querySelectorAll('.chord-tone')];
      const toneBoxes = tones.map((t) => t.getBoundingClientRect());
      return {
        name: card.querySelector('.chord-card-name')?.textContent ?? '',
        tones: tones.filter(inside).length,
        tonesOverlap: toneBoxes.some((a, j) => toneBoxes.slice(j + 1).some((b) => hit(a, b))),
        role: [...card.querySelectorAll('.chord-card-role')].every(inside),
        press: [...card.querySelectorAll('.chord-card-press, .mini-buttons')].every(inside),
      };
    });
    return {
      overlapping,
      parts,
      pageWidth: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    };
  }, overlaps.toString());

for (const mode of MODES) {
  test(`the ii-V-I cards each show four notes without overlapping (${mode})`, async ({ page }) => {
    await openLesson(page, '#/learn/progressions/ii-v-i', mode);
    const layout = await cardLayout(page);
    expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewport); // no sideways scrolling
    expect(layout.overlapping).toBe(0);
    expect(layout.parts.map((p) => p.name)).toEqual(['Dm7', 'G7', 'Cmaj7']);
    for (const part of layout.parts)
      expect(part).toEqual({ name: part.name, tones: 4, tonesOverlap: false, role: true, press: true });
  });

  test(`the four pop cards fit a phone (${mode})`, async ({ page }) => {
    await openLesson(page, '#/learn/progressions/pop', mode);
    const layout = await cardLayout(page);
    expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewport);
    expect(layout.overlapping).toBe(0);
    expect(layout.parts.map((p) => p.name)).toEqual(['C', 'G', 'Am', 'F']);
    for (const part of layout.parts)
      expect(part).toEqual({ name: part.name, tones: 3, tonesOverlap: false, role: true, press: true });
  });

  test(`Imaj7 and V7 stay inside their own buttons and read differently (${mode})`, async ({ page }) => {
    await openLesson(page, '#/learn/progressions/ii-v-i', mode);
    const marks = await page.evaluate(() =>
      [...document.querySelectorAll('.chord-button[data-marked]')].map((button) => {
        const b = button.getBoundingClientRect();
        // Steps a button has no room for are not drawn at all.
        const labels = [
          ...button.querySelectorAll('.chord-button-mark > [data-role], .chord-button-steps'),
        ].filter((label) => label.getClientRects().length > 0);
        const spill = Math.max(
          ...labels.map((label) => {
            const l = label.getBoundingClientRect();
            return Math.max(b.left - l.left, l.right - b.right, b.top - l.top, l.bottom - b.bottom);
          }),
        );
        return {
          name: button.getAttribute('aria-label') ?? '',
          text: [...button.querySelectorAll('.chord-button-mark > [data-role]')]
            .map((m) => m.textContent.replace(/[TSD/ ]/g, ''))
            .join(','),
          spill,
        };
      }),
    );
    const text = (name: string) => marks.find((m) => m.name.startsWith(name))?.text;
    expect(text('C Major')).toBe('Imaj7');
    expect(text('C 7th')).toBe('Imaj7');
    expect(text('G 7th')).toBe('V7');
    expect(text('D 7th')).toBe('ii7');
    for (const mark of marks) expect(mark.spill, mark.name).toBeLessThanOrEqual(0.5);
  });
}
