import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { harpNotes, loopPhase, loopState, openInstrument } from './helpers';

const harpLog = (page: Page) =>
  page.evaluate(() => {
    const { harpNotes, harpTimes } = window.__omnichord.engine.diagnostics;
    return harpNotes.map((midi, i) => ({ midi, time: harpTimes[i] ?? NaN }));
  });

/** Loop length in seconds at the current tempo. */
const loopSeconds = (page: Page) =>
  page.evaluate(() => {
    const { take } = window.__omnichord.looper.getState();
    return take ? (take.length * 60) / window.__omnichord.engine.transport.bpm : NaN;
  });

/** Waits for a loop phase, checking every few milliseconds (for steps timed against it). */
const waitForPhase = (page: Page, phase: string) =>
  page.waitForFunction((p) => window.__omnichord.looper.getState().phase === p, phase, {
    polling: 10,
    timeout: 5000,
  });

/** Records a free loop (no rhythm) of three notes over about 1.2 s and closes it. */
async function recordFreeLoop(page: Page): Promise<void> {
  await page.keyboard.press('Enter');
  await expect.poll(() => loopPhase(page)).toBe('armed');
  await page.keyboard.press('KeyT'); // G major: recording starts here
  await waitForPhase(page, 'recording');
  for (const key of ['Digit1', 'Digit5', 'Digit8']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(400);
  }
  await page.keyboard.press('Enter');
  await expect.poll(() => loopPhase(page)).toBe('playing');
}

test('a free loop repeats exactly what was played, sample-accurately', async ({ page }) => {
  await openInstrument(page);
  await recordFreeLoop(page);
  const played = (await harpLog(page)).slice(0, 3);
  expect(played).toHaveLength(3);
  const length = await loopSeconds(page);
  expect(length).toBeGreaterThan(1);
  expect(length).toBeLessThan(2.5);

  await page.waitForTimeout(length * 2000 + 600);
  const log = await harpLog(page);
  for (const round of [1, 2]) {
    for (const note of played) {
      const repeat = log.find(
        (n) => n.midi === note.midi && Math.abs(n.time - (note.time + round * length)) < 1e-3,
      );
      expect(repeat, `note ${note.midi} in round ${round}`).toBeDefined();
    }
  }
  await expect(page.locator('.display-loop')).toHaveText('LOOP');
});

test('a take recorded with the rhythm is whole bars and its chords drive the instrument', async ({
  page,
}) => {
  await openInstrument(page);
  await page.keyboard.press('Space');
  await expect
    .poll(() => page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying))
    .toBe(true);
  // Once the rhythm is under way, recording waits for its next bar line.
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await expect(page.locator('.loop-progress-label')).toHaveText('Starts on the next bar…');
  await waitForPhase(page, 'recording');
  // Rock at 101 BPM: a bar is 2.38 s. G for half of it, then D.
  await page.keyboard.press('KeyT');
  await page.keyboard.press('Digit3');
  await page.waitForTimeout(1200);
  await page.keyboard.press('KeyY');
  await page.keyboard.press('Digit6');
  await page.waitForTimeout(1000);
  await page.keyboard.press('Enter'); // close to the end of bar 1: rounds to one bar
  await waitForPhase(page, 'playing');

  const take = (await loopState(page)).take;
  expect(take?.bar).toBe(4);
  expect(take?.length).toBe(4);
  expect(take?.chords.map((c) => c.chord?.root)).toEqual(['G', 'D']);
  expect(take?.chords[1]?.at).toBeGreaterThan(1);
  expect(take?.chords[1]?.at).toBeLessThan(3);

  // The chord buttons are locked: pressing one does not change the chord.
  await expect(page.locator('.chord-buttons')).toHaveAttribute('data-locked');
  await expect(page.getByText('Chords follow the loop')).toBeVisible();
  await page.keyboard.down('KeyQ'); // E-flat major
  const seen = new Set<string>();
  for (let i = 0; i < 14; i++) {
    const chord = await page.evaluate(() => window.__omnichord.instrument.getState().soundingChord);
    if (chord) seen.add(chord.root);
    await page.waitForTimeout(200);
  }
  await page.keyboard.up('KeyQ');
  expect([...seen].sort()).toEqual(['D', 'G']);

  // Esc stops everything and gives the chord buttons back.
  await page.keyboard.press('Escape');
  await expect.poll(() => loopPhase(page)).toBe('stopped');
  await expect(page.locator('.chord-buttons')).not.toHaveAttribute('data-locked');
  await page.keyboard.press('KeyQ');
  await expect
    .poll(() => page.evaluate(() => window.__omnichord.instrument.getState().soundingChord?.root))
    .toBe('Eb');
});

test('overdubs add layers and Undo removes the last one', async ({ page }) => {
  await openInstrument(page);
  await recordFreeLoop(page);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect.poll(() => loopPhase(page)).toBe('overdubbing');
  await expect(page.locator('.display-loop')).toHaveText('DUB');
  await page.keyboard.press('Digit0');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await loopState(page)).layers).toBe(2);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await loopState(page)).layers).toBe(1);

  // Clear asks once more.
  const clear = page.getByRole('button', { name: 'Clear' });
  await clear.click();
  expect(await loopPhase(page)).toBe('playing');
  await page.getByRole('button', { name: 'Sure?' }).click();
  await expect.poll(() => loopPhase(page)).toBe('empty');
  await expect(page.locator('.loop-progress-label')).toHaveText('Press Rec to record a loop');
});

test('the loop survives a reload and saved takes can be loaded', async ({ page }) => {
  await openInstrument(page);
  await recordFreeLoop(page);
  await page.getByRole('button', { name: 'Takes…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Takes' });
  await expect(dialog).toBeVisible();

  // Escape closes the dialog only; the loop plays on.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(await loopPhase(page)).toBe('playing');

  // Typing a name with digits in it plays nothing.
  await page.getByRole('button', { name: 'Stop', exact: true }).first().click();
  await expect.poll(() => loopPhase(page)).toBe('stopped');
  const before = (await harpNotes(page)).length;
  await page.getByRole('button', { name: 'Takes…' }).click();
  const name = dialog.getByRole('textbox', { name: 'Name' });
  await name.fill('');
  await name.pressSequentially('Verse 1-2-3');
  await page.keyboard.press('Enter'); // submits the form, does not start recording
  await expect(dialog.getByRole('status')).toHaveText('Saved “Verse 1-2-3”.');
  expect((await harpNotes(page)).length).toBe(before);
  expect(await loopPhase(page)).toBe('stopped');
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.reload();
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready');
  expect(await loopPhase(page)).toBe('stopped');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => loopPhase(page)).toBe('playing');
  await expect.poll(async () => (await harpNotes(page)).length).toBeGreaterThanOrEqual(3);
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Sure?' }).click();
  await expect.poll(() => loopPhase(page)).toBe('empty');

  await page.getByRole('button', { name: 'Takes…' }).click();
  await expect(dialog.getByText('Verse 1-2-3')).toBeVisible();
  await dialog.getByRole('button', { name: 'Load Verse 1-2-3', exact: true }).click();
  expect(await loopPhase(page)).toBe('stopped');
  await dialog.getByRole('button', { name: 'Delete Verse 1-2-3', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm: Delete Verse 1-2-3' }).click();
  await expect(dialog.getByText('No saved takes yet.')).toBeVisible();
});

test('a loop exports as a WAV file with sound in it', async ({ page }) => {
  await openInstrument(page);
  await recordFreeLoop(page);
  await page.getByRole('button', { name: 'Takes…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Takes' });
  await dialog.getByRole('combobox', { name: 'Export' }).selectOption('2');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'WAV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.wav$/);
  const wav = await readFile(await download.path());
  expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
  expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
  expect(wav.readUInt16LE(22)).toBe(1); // mono
  expect(wav.readUInt32LE(24)).toBe(44100);
  expect(wav.readUInt16LE(34)).toBe(16);
  const length = await loopSeconds(page);
  const seconds = (wav.length - 44) / 2 / 44100;
  expect(seconds).toBeGreaterThan(length * 2);
  expect(seconds).toBeLessThan(length * 2 + 4.1);
  let peak = 0;
  for (let i = 44; i + 1 < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
  expect(peak).toBeGreaterThan(1000);
  await expect(dialog.getByRole('status')).toHaveText(/Exported/);
});

test('a take file with a made-up chord code is refused instead of loaded', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('button', { name: 'Takes…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Takes' });
  const take = {
    format: 'online-omnichord-take',
    version: 1,
    name: 'Damaged',
    savedAt: new Date(0).toISOString(),
    length: 4,
    bar: null,
    rhythm: null,
    // A chord suffix can match an inherited property such as "toString".
    chords: [[0, 'CtoString']],
    layers: [[[1, 60]]],
  };
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'damaged.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(take)),
  });
  await expect(dialog.getByRole('status')).toHaveText('That file is not a take file, or it is damaged.');
  await expect(dialog.getByText('No saved takes yet.')).toBeVisible();
  expect(await loopPhase(page)).toBe('empty');
});

test('saved takes that cannot be read are reported and kept, not silently dropped', async ({ page }) => {
  const file = (name: string, code: string) => ({
    format: 'online-omnichord-take',
    version: 1,
    name,
    savedAt: new Date(0).toISOString(),
    length: 4,
    bar: null,
    rhythm: null,
    chords: [[0, code]],
    layers: [[[1, 60]]],
  });
  const library = [
    { id: 'good', file: file('Good take', 'C') },
    // A chord suffix can match an inherited property such as "toString".
    { id: 'bad', file: file('Bad take', 'CtoString') },
    // Takes from before the diminished chord was removed play it as minor.
    { id: 'old', file: file('Old dim take', 'Cdim') },
  ];
  await page.addInitScript(
    ([lib, working]) => {
      localStorage.setItem('online-omnichord:takes:v1', lib);
      localStorage.setItem('online-omnichord:take:v1', working);
    },
    [JSON.stringify(library), JSON.stringify(file('Working take', 'C__proto__'))] as const,
  );
  await openInstrument(page);
  expect(await loopPhase(page)).toBe('empty');

  await page.getByRole('button', { name: 'Takes…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Takes' });
  await expect(
    dialog.getByText('The loop from your last visit could not be read, so it was not restored.', {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    dialog.getByText(
      '1 saved take could not be read. It may be damaged, or from a newer version of the app. It is kept in this browser, not deleted.',
    ),
  ).toBeVisible();
  await expect(dialog.locator('.takes-name')).toHaveText(['Good take', 'Old dim take']);

  await dialog.getByRole('button', { name: 'Load Old dim take', exact: true }).click();
  expect((await loopState(page)).take?.chords[0]?.chord).toEqual({ root: 'C', quality: 'minor' });
  // The unreadable take is still stored.
  const stored = await page.evaluate(() => localStorage.getItem('online-omnichord:takes:v1'));
  expect(JSON.parse(stored ?? '[]')).toEqual(library);
});
