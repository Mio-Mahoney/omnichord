// The Web Audio spec has `currentTime` hold still while a script runs, but Chromium reads it live
// from the audio thread, so it can move on partway through one event handler. Code that reads the
// clock several times for one action (play a note, record it, close a loop and schedule what comes
// next) must see a single time, or the readings disagree by a render quantum and events fall into
// the gap. This reads the clock once and keeps that value until the current task's microtasks run.

export function taskClock(
  read: () => number,
  defer: (fn: () => void) => void = queueMicrotask,
): () => number {
  let held: number | null = null;
  return () => {
    if (held === null) {
      held = read();
      defer(() => {
        held = null;
      });
    }
    return held;
  };
}
