import type { Page } from '@playwright/test';

export interface AudioLog {
  /** Every AudioBufferSourceNode start: time (ms), buffer duration (s), whether it loops. */
  starts: { t: number; dur: number; loop: boolean }[];
  keydowns: { t: number; code: string }[];
  /** Looping sources (chord pads) started and not yet ended. */
  activeLoops: number;
}

interface OmnichordHandle {
  engine: {
    getStatus(): { state: string };
    transport: { bpm: number };
    diagnostics: {
      harpNotes: number[];
      /** Audio clock time of each strumplate note, in step with harpNotes. */
      harpTimes: number[];
      padChords: string[];
      bassNotes: number[];
      rhythmEvents: number;
      decoderDelay: number | null;
    };
  };
  instrument: {
    getState(): {
      soundingChord: { root: string; quality: string } | null;
      heldButtons: Set<string>;
      heldZones: boolean[];
      rhythmPlaying: boolean;
      chordsFollowLoop: boolean;
      settings: { vibrato: number; tone: number; trackpad: boolean; transpose: number };
    };
  };
  looper: {
    getState(): {
      phase: string;
      layers: number;
      take: {
        length: number;
        bar: number | null;
        chords: { at: number; chord: { root: string; quality: string } | null }[];
        layers: { at: number; midi: number }[][];
      } | null;
    };
  };
}

declare global {
  interface Window {
    __omnichord: OmnichordHandle;
    __audioLog: AudioLog;
  }
}

/**
 * Skips the notice a phone-sized screen gets in place of the app ("not ready for phones yet"), for
 * tests of the phone layout itself (see smallScreen.ts). Call before the page loads.
 */
export async function bypassSmallScreenNotice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    sessionStorage.setItem('online-omnichord:small-screen-bypass:v1', '1');
  });
}

/** Opens the instrument with Web Audio instrumented and waits until every sample is loaded. */
export async function openInstrument(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const log: AudioLog = { starts: [], keydowns: [], activeLoops: 0 };
    window.__audioLog = log;
    // Wrapping the original method; it is called with the right `this` below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args) {
      log.starts.push({ t: performance.now(), dur: this.buffer?.duration ?? 0, loop: this.loop });
      if (this.loop) {
        log.activeLoops++;
        this.addEventListener('ended', () => {
          log.activeLoops--;
        });
      }
      start.apply(this, args);
    };
    window.addEventListener(
      'keydown',
      (e) => log.keydowns.push({ t: performance.now(), code: e.code }),
      true,
    );
  });
  await page.goto('./');
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready', null, {
    timeout: 30_000,
  });
}

export const harpNotes = (page: Page) =>
  page.evaluate(() => [...window.__omnichord.engine.diagnostics.harpNotes]);
export const padChords = (page: Page) =>
  page.evaluate(() => [...window.__omnichord.engine.diagnostics.padChords]);
export const sounding = (page: Page) =>
  page.evaluate(() => window.__omnichord.instrument.getState().soundingChord);

export async function setMemory(page: Page, on: boolean): Promise<void> {
  const button = page.getByRole('button', { name: 'Memory' });
  if ((await button.getAttribute('aria-pressed')) !== String(on)) await button.click();
}

/** Sends a pointer event with a given id, to simulate several fingers at once. */
export async function pointer(
  page: Page,
  selector: string,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  pointerId: number,
  fraction: { x: number; y: number },
): Promise<void> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  await page
    .locator(selector)
    .first()
    .dispatchEvent(type, {
      pointerId,
      pointerType: 'touch',
      isPrimary: pointerId === 1,
      button: type === 'pointermove' ? -1 : 0,
      clientX: box.x + box.width * fraction.x,
      clientY: box.y + box.height * fraction.y,
    });
}

export const loopState = (page: Page) => page.evaluate(() => window.__omnichord.looper.getState());
export const loopPhase = (page: Page) => page.evaluate(() => window.__omnichord.looper.getState().phase);
