/**
 * Keeps pointer events for this pointer on the element even if it moves off it. Capture can fail
 * when the pointer is already gone (released between the event and this call); the press still
 * counts, and the release then arrives through pointerup/cancel on the element or not at all, which
 * the window blur handler and the next press both recover from.
 */
export function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // Pointer no longer active.
  }
}
