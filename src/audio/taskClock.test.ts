import { describe, expect, it } from 'vitest';
import { taskClock } from './taskClock';

describe('taskClock', () => {
  it('keeps one reading until the deferred reset runs', () => {
    let time = 1;
    const resets: (() => void)[] = [];
    const now = taskClock(
      () => time,
      (fn) => resets.push(fn),
    );
    expect(now()).toBe(1);
    time = 1.01; // the audio thread moved on within the same task
    expect(now()).toBe(1);
    expect(resets).toHaveLength(1);
    resets.shift()?.();
    expect(now()).toBe(1.01);
  });

  it('reads again after the microtasks of a task have run', async () => {
    let time = 5;
    const now = taskClock(() => time);
    expect(now()).toBe(5);
    time = 6;
    expect(now()).toBe(5);
    await Promise.resolve();
    expect(now()).toBe(6);
  });
});
