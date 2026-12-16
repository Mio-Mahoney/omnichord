import { expect, test } from '@playwright/test';
import { openInstrument } from './helpers';

const events = (page: import('@playwright/test').Page) =>
  page.evaluate(() => window.__omnichord.engine.diagnostics.rhythmEvents);

test('the rhythm starts, keeps time and stops', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect.poll(() => events(page)).toBeGreaterThan(10);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const stoppedAt = await events(page);
  await page.waitForTimeout(500);
  expect(await events(page)).toBe(stoppedAt);
});

test('sync start begins the rhythm with the first chord', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('button', { name: 'Sync start' }).click();
  expect(await events(page)).toBe(0);
  await page.keyboard.press('KeyT');
  await expect.poll(() => events(page)).toBeGreaterThan(0);
});

test('with auto bass the held chord plays in the rhythm instead of as a pad', async ({ page }) => {
  await openInstrument(page);
  await page.keyboard.press('KeyT'); // G, memory on
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(1);
  await page.keyboard.press('Space');
  await expect
    .poll(() => page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying))
    .toBe(true);
  // The pad fades out; chord stabs (short looped voices) come and go with the beat: rock has three
  // per bar (beats 2, 4 and the "and" of 4), a bar is 2.4 s at 101 BPM.
  await page.waitForTimeout(2600);
  const loops = await page.evaluate(() => window.__audioLog.starts.filter((s) => s.loop).length);
  expect(loops).toBeGreaterThanOrEqual(1 + 3); // the pad + at least one bar of stabs
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__audioLog.activeLoops)).toBe(1); // pad is back
});

test('turning Auto bass off while the rhythm runs stops the chord stabs', async ({ page }) => {
  await openInstrument(page);
  await page.keyboard.press('KeyT');
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Auto bass' }).click();
  await page.waitForTimeout(300);
  const loopStarts = () => page.evaluate(() => window.__audioLog.starts.filter((s) => s.loop).length);
  const before = await loopStarts();
  await page.waitForTimeout(2600);
  // Only the pad comes back; no more stabs.
  expect((await loopStarts()) - before).toBeLessThanOrEqual(1);
});

test('settings are remembered across reloads', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('radio', { name: 'Waltz' }).click();
  await page.getByLabel('Tempo').fill('140');
  await page.getByRole('button', { name: 'Memory' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Waltz' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('Tempo')).toHaveValue('140');
  await expect(page.getByRole('button', { name: 'Memory' })).toHaveAttribute('aria-pressed', 'false');
});

test('Space toggles the rhythm even after clicking a control with the mouse', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('radio', { name: 'Latin' }).click();
  await page.keyboard.press('Space');
  await expect
    .poll(() => page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying))
    .toBe(true);
  // The radio stayed selected: Space did not re-activate it or anything else.
  await expect(page.getByRole('radio', { name: 'Latin' })).toHaveAttribute('aria-checked', 'true');
});

test('Space still activates a control reached with Tab', async ({ page }) => {
  await openInstrument(page);
  await page.getByRole('radio', { name: 'Waltz' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('radio', { name: 'Waltz' })).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().rhythmPlaying)).toBe(false);
});

test('stopping the rhythm cancels drums already scheduled ahead', async ({ page }) => {
  // Tap the output: whatever connects to the destination also feeds an analyser.
  await page.addInitScript(() => {
    // Wrapping the original method; it is called with the right `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
    const analysers = new WeakMap<BaseAudioContext, AnalyserNode>();
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const target = args[0];
      if (target instanceof AudioDestinationNode) {
        let analyser = analysers.get(this.context);
        if (!analyser) {
          analyser = new AnalyserNode(this.context, { fftSize: 2048 });
          analysers.set(this.context, analyser);
          (window as unknown as { __analyser: AnalyserNode }).__analyser = analyser;
        }
        connect.call(this, analyser);
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  });
  await openInstrument(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect.poll(() => events(page)).toBeGreaterThan(4);
  // Schedule far ahead, as in a background tab, then stop.
  await page.evaluate(() => {
    (window.__omnichord.engine.transport as unknown as { lookahead: number }).lookahead = 1.5;
  });
  await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.waitForTimeout(350); // the last hits ring out
  const peak = await page.evaluate(async () => {
    const analyser = (window as unknown as { __analyser: AnalyserNode }).__analyser;
    const data = new Float32Array(analyser.fftSize);
    let max = 0;
    const end = performance.now() + 1000;
    while (performance.now() < end) {
      analyser.getFloatTimeDomainData(data);
      for (const x of data) max = Math.max(max, Math.abs(x));
      await new Promise((r) => setTimeout(r, 20));
    }
    return max;
  });
  expect(peak).toBeLessThan(0.01);
});

test("the auto bass alternates the root with the chord's own fifth", async ({ page }) => {
  await openInstrument(page);
  const bassSince = (from: number) =>
    page.evaluate((n) => [...new Set(window.__omnichord.engine.diagnostics.bassNotes.slice(n))].sort(), from);
  const bassCount = () => page.evaluate(() => window.__omnichord.engine.diagnostics.bassNotes.length);

  // C diminished: major + minor of the C column. Its fifth is G♭, not G.
  await page.keyboard.down('KeyR');
  await page.keyboard.down('KeyF');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().soundingChord)).toEqual({
    root: 'C',
    quality: 'diminished',
  });
  await page.keyboard.press('Space');
  await expect.poll(() => bassSince(0), { timeout: 8000 }).toEqual([36, 42]); // C2 and G♭2

  // C augmented: all three rows. Its fifth is G♯, an octave down to stay in the bass register.
  await page.keyboard.down('KeyV');
  expect(await page.evaluate(() => window.__omnichord.instrument.getState().soundingChord)).toEqual({
    root: 'C',
    quality: 'augmented',
  });
  const from = await bassCount();
  await expect.poll(() => bassSince(from), { timeout: 8000 }).toEqual([32, 36]); // G♯1 and C2

  // An ordinary chord keeps its perfect fifth.
  for (const key of ['KeyR', 'KeyF', 'KeyV']) await page.keyboard.up(key);
  await page.keyboard.press('KeyR'); // C major
  const then = await bassCount();
  await expect.poll(() => bassSince(then), { timeout: 8000 }).toEqual([36, 43]); // C2 and G2
});
