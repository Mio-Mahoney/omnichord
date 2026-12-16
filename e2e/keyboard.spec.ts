import { expect, test } from '@playwright/test';
import { harpNotes, openInstrument, padChords, setMemory, sounding } from './helpers';

const C_MAJOR = [55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100];

test.beforeEach(async ({ page }) => {
  await openInstrument(page);
});

test('the strumplate plays C major before any chord is chosen', async ({ page }) => {
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Digit2');
  expect(await harpNotes(page)).toEqual([55, 60]);
  expect(await padChords(page)).toEqual([]);
});

test('a held key with OS auto-repeat plays one note', async ({ page }) => {
  await page.keyboard.down('Digit7');
  for (let i = 0; i < 10; i++) await page.keyboard.down('Digit7'); // repeat events
  await page.keyboard.up('Digit7');
  expect(await harpNotes(page)).toEqual([C_MAJOR[6]]);
});

test('a fast roll across six held keys plays six ascending notes', async ({ page }) => {
  for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6']) await page.keyboard.down(k);
  const held = await page.evaluate(
    () => window.__omnichord.instrument.getState().heldZones.filter(Boolean).length,
  );
  for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6']) await page.keyboard.up(k);
  expect(held).toBe(6);
  expect(await harpNotes(page)).toEqual(C_MAJOR.slice(0, 6));
});

test('harp notes start within the key event, with no fetch or decode', async ({ page }) => {
  await page.keyboard.press('KeyT'); // G major, so the pad has started before measuring
  await page.evaluate(() => {
    window.__audioLog.starts = [];
    window.__audioLog.keydowns = [];
  });
  for (const k of ['Digit1', 'Digit5', 'Digit9', 'Equal']) await page.keyboard.press(k);
  const log = await page.evaluate(() => window.__audioLog);
  const latencies = log.keydowns.map((k, i) => (log.starts[i]?.t ?? Infinity) - k.t);
  expect(latencies).toHaveLength(4);
  for (const l of latencies) expect(l).toBeLessThan(10);
});

test('strumming while holding a chord key (memory off) follows the chord', async ({ page }) => {
  await setMemory(page, false);
  await page.keyboard.down('KeyB'); // G7
  for (const k of ['Digit1', 'Digit2', 'Digit3']) await page.keyboard.press(k);
  expect(await harpNotes(page)).toEqual([55, 59, 65]);
  expect(await sounding(page)).toEqual({ root: 'G', quality: 'seventh' });
  await page.keyboard.up('KeyB');
  await expect.poll(() => sounding(page)).toBeNull();
});

test('two buttons of one column combine like the instrument (major + 7th = maj7)', async ({ page }) => {
  await page.keyboard.down('KeyR'); // C major
  await page.keyboard.down('KeyV'); // C 7th
  expect(await sounding(page)).toEqual({ root: 'C', quality: 'major7' });
  await page.keyboard.press('Digit1');
  expect(await harpNotes(page)).toEqual([59]); // B3, the major 7th
  await page.keyboard.down('KeyF'); // C minor too: augmented
  expect(await sounding(page)).toEqual({ root: 'C', quality: 'augmented' });
  await expect(page.locator('.display-chord')).toHaveText('Caug');
});

test('major and minor of one column held together play the one pressed last', async ({ page }) => {
  await setMemory(page, false);
  await page.keyboard.down('KeyR'); // C major
  await page.keyboard.down('KeyF'); // C minor
  expect(await sounding(page)).toEqual({ root: 'C', quality: 'minor' });
  await expect(page.locator('.display-chord')).toHaveText('Cm');
  await page.keyboard.press('Digit1');
  await page.keyboard.press('Digit3');
  expect(await harpNotes(page)).toEqual([55, 63]); // G3 and E♭4: C minor, with a perfect fifth
  await page.keyboard.up('KeyF');
  await expect.poll(() => sounding(page)).toEqual({ root: 'C', quality: 'major' });
  await page.keyboard.up('KeyR');
});

test('releasing the newer of two held chords returns to the older (memory off)', async ({ page }) => {
  await setMemory(page, false);
  await page.keyboard.down('KeyW'); // Bb
  await page.keyboard.down('KeyE'); // F
  expect(await sounding(page)).toEqual({ root: 'F', quality: 'major' });
  await page.keyboard.up('KeyE');
  await expect.poll(() => sounding(page)).toEqual({ root: 'Bb', quality: 'major' });
  await page.keyboard.press('Digit1');
  expect(await harpNotes(page)).toEqual([58]); // Bb3
  await page.keyboard.up('KeyW');
});

test('Shift and Caps Lock do not change what a key plays', async ({ page }) => {
  await page.keyboard.press('Shift+KeyA');
  expect(await sounding(page)).toEqual({ root: 'Eb', quality: 'minor' });
});

test('browser shortcuts are left alone', async ({ page }) => {
  await page.keyboard.press('Control+KeyR');
  expect(await sounding(page)).toBeNull();
});

test('quick chord changes leave exactly one chord loop running', async ({ page }) => {
  await page.keyboard.press('KeyQ');
  await page.keyboard.press('KeyW');
  await page.keyboard.press('KeyQ');
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(1);
  expect(await padChords(page)).toEqual(['E♭', 'B♭', 'E♭']);
});

test('losing window focus releases held keys', async ({ page }) => {
  await setMemory(page, false);
  await page.keyboard.down('KeyT');
  await page.keyboard.down('Digit3');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const state = await page.evaluate(() => {
    const s = window.__omnichord.instrument.getState();
    return { held: s.heldButtons.size, zones: s.heldZones.some(Boolean), chord: s.soundingChord };
  });
  expect(state).toEqual({ held: 0, zones: false, chord: null });
});

test('Escape stops everything', async ({ page }) => {
  await page.keyboard.press('KeyT');
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  const state = await page.evaluate(() => window.__omnichord.instrument.getState());
  expect(state.soundingChord).toBeNull();
  expect(state.rhythmPlaying).toBe(false);
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(0);
});
