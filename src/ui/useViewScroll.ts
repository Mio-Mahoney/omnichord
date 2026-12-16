import { useEffect, useRef } from 'react';
import type { LearnRoute } from '../library/route';
import { showInstrument } from './showInstrument';

/** The views the URL hash selects. A view that changes moves the page and keyboard focus to it. */
type View = 'info' | 'instrument' | 'list' | 'piece';

/** Where each view begins: scrolled to the top of the viewport and given keyboard focus. */
const DESTINATION: Readonly<Record<View, string>> = {
  info: '.info h1',
  instrument: '.instrument',
  list: '.library-header h2',
  piece: '.practice-bar',
};

function viewOf(showInfo: boolean, learn: LearnRoute | null): { view: View; key: string } {
  if (showInfo) return { view: 'info', key: 'info' };
  if (!learn) return { view: 'instrument', key: 'instrument' };
  if (!learn.piece) return { view: 'list', key: `list:${learn.tab}` };
  return { view: 'piece', key: `piece:${learn.piece.kind}:${learn.piece.id}` };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Scrolls an element to the top of the viewport. */
function scrollToElement(element: Element, smooth = true): void {
  element.scrollIntoView({ behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto', block: 'start' });
}

/**
 * Keeps the page and keyboard focus with the view when the URL hash changes it, since the views
 * share one scrolling page and the browser keeps its scroll offset between them:
 *   - the instructions open at their title;
 *   - the library opens at its heading and tabs, and closing a piece returns to its list;
 *   - opening a piece brings the instrument (which the piece is drawn on) into view;
 *   - closing the library returns to the instrument.
 * It runs for links, the address bar and the browser's Back and Forward alike. While the app is not
 * `shown` (the small-screen notice is up in its place) there is nothing to move to. Nothing else moves
 * the page: playing chords and stepping through a piece leave scrolling and focus alone.
 */
export function useViewScroll(showInfo: boolean, learn: LearnRoute | null, shown = true): void {
  const { view, key } = viewOf(showInfo, learn);
  const previous = useRef<{ view: View; key: string } | null>(null);

  useEffect(() => {
    // The page places itself on every view change, so the browser must not restore an old offset on top.
    window.history.scrollRestoration = 'manual';
  }, []);

  useEffect(() => {
    if (!shown) {
      // Nothing of the app is on screen. When it appears, it opens at its view as on a first load.
      previous.current = null;
      return;
    }
    const from = previous.current;
    previous.current = { view, key };
    if (from?.key === key) return;
    // A link to a piece that does not exist shows the library's message instead of a practice bar.
    const destination = view === 'piece' && !document.querySelector(DESTINATION.piece) ? 'list' : view;
    const target = document.querySelector<HTMLElement>(DESTINATION[destination]);
    if (!target) return;

    if (!from) {
      // First load: the page starts at the top, which is right for everything but a link into the library.
      if (destination === 'list') scrollToElement(target, false);
      return;
    }
    // Moving between the library's tabs stays where the reader is, on the tabs.
    if (from.view === 'list' && destination === 'list') return;

    target.focus({ preventScroll: true });
    switch (destination) {
      case 'info':
        // Another page altogether: start at its top without gliding there.
        window.scrollTo({ top: 0, behavior: 'auto' });
        break;
      case 'instrument':
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        break;
      case 'piece':
        // The piece is drawn on the instrument, which sits right under the practice bar.
        showInstrument();
        break;
      case 'list':
        scrollToElement(target);
        break;
    }
  }, [view, key, shown]);
}
