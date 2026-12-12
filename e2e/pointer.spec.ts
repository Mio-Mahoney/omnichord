import { expect, test } from '@playwright/test';
import { harpNotes, openInstrument, pointer, setMemory, sounding } from './helpers';

const C_MAJOR = [55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100];

test.beforeEach(async ({ page }) => {
  await openInstrument(page);
});

test('dragging the mouse up the strumplate strums every zone in order', async ({ page }) => {
  const box = await page.locator('.strumplate').boundingBox();
  if (!box) throw new Error('no strumplate');
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height - 2);
  await page.mouse.down();
  // Two big jumps: zones in between must still be plucked.
  await page.mouse.move(x, box.y + box.height * 0.5);
  await page.mouse.move(x, box.y + 2);
  await page.mouse.up();
  expect(await harpNotes(page)).toEqual(C_MAJOR);
});

test('moving the mouse over the strumplate without pressing plays nothing', async ({ page }) => {
  const box = await page.locator('.strumplate').boundingBox();
  if (!box) throw new Error('no strumplate');
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.move(box.x + 10, box.y + box.height - 10);
  expect(await harpNotes(page)).toEqual([]);
});

test('clicking a chord button selects it and lights it', async ({ page }) => {
  const button = page.getByRole('button', { name: 'D Minor (key H)' });
  await button.click();
  expect(await sounding(page)).toEqual({ root: 'D', quality: 'minor' });
  await expect(button).toHaveAttribute('data-lit', 'true');
});

test('two fingers: one holds a chord, the other strums', async ({ page }) => {
  await setMemory(page, false);
  const g7 = '.chord-row:nth-of-type(4) .chord-button:nth-of-type(5)';
  await expect(page.locator(g7)).toHaveAccessibleName('G 7th (key B)');
  await pointer(page, g7, 'pointerdown', 1, { x: 0.5, y: 0.5 });
  await pointer(page, '.strumplate', 'pointerdown', 2, { x: 0.5, y: 0.99 });
  await pointer(page, '.strumplate', 'pointermove', 2, { x: 0.5, y: 0.76 });
  await pointer(page, '.strumplate', 'pointerup', 2, { x: 0.5, y: 0.76 });
  expect(await harpNotes(page)).toEqual([55, 59, 65]);
  expect(await sounding(page)).toEqual({ root: 'G', quality: 'seventh' });
  await pointer(page, g7, 'pointerup', 1, { x: 0.5, y: 0.5 });
  await expect.poll(() => sounding(page)).toBeNull();
});

test('two fingers strum the strumplate at the same time', async ({ page }) => {
  await pointer(page, '.strumplate', 'pointerdown', 1, { x: 0.5, y: 0.99 });
  await pointer(page, '.strumplate', 'pointerdown', 2, { x: 0.5, y: 0.01 });
  await pointer(page, '.strumplate', 'pointermove', 1, { x: 0.5, y: 0.85 });
  await pointer(page, '.strumplate', 'pointermove', 2, { x: 0.5, y: 0.15 });
  const notes = await harpNotes(page);
  expect(notes.sort((a, b) => a - b)).toEqual([...C_MAJOR.slice(0, 2), ...C_MAJOR.slice(10)]);
  const held = await page.evaluate(() => window.__omnichord.instrument.getState().heldZones);
  expect(held.filter(Boolean)).toHaveLength(2);
});
