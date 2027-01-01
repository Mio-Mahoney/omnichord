import { describe, expect, it } from 'vitest';
import { playInWindows } from './render';
import type { TrackEvent } from './transport';

/** One event per second for a minute, at 60 BPM. */
function setup() {
  const played: number[] = [];
  const events: TrackEvent[] = Array.from({ length: 60 }, (_, at) => ({
    at,
    order: 0,
    play: (when) => played.push(when),
  }));
  return { played, events };
}

describe('playInWindows', () => {
  it('schedules a little ahead of the render, and everything in the end', async () => {
    const { played, events } = setup();
    const pauses: { at: number; reach: () => void }[] = [];
    let resumed = 0;
    const ctx = {
      suspend: (at: number) =>
        new Promise<void>((reach) => {
          pauses.push({ at, reach });
        }),
      resume: () => {
        resumed++;
        return Promise.resolve();
      },
    };
    const rounds = playInWindows(ctx, events, 60, 60);
    expect(played).toEqual([0, 1]);
    for (const [i, { at, reach }] of pauses.entries()) {
      // What sounds before the next pause is already scheduled.
      expect(played.at(-1)).toBe(at);
      reach();
      await rounds[i];
      expect(resumed).toBe(i + 1);
    }
    expect(played).toEqual(events.map((e) => e.at));
  });

  it('schedules everything at once where an offline context cannot pause', () => {
    const { played, events } = setup();
    expect(playInWindows({ resume: () => Promise.resolve() }, events, 60, 60)).toEqual([]);
    expect(played).toHaveLength(60);
  });

  it('passes on a failure instead of leaving the render waiting', async () => {
    const { events } = setup();
    const broken = events.map((e) =>
      e.at < 2
        ? e
        : {
            ...e,
            play: () => {
              throw new Error('no such sound');
            },
          },
    );
    const ctx = { suspend: () => Promise.resolve(), resume: () => Promise.resolve() };
    await expect(Promise.all(playInWindows(ctx, broken, 60, 3))).rejects.toThrow('no such sound');
  });
});
