import { useEffect } from 'react';
import { actionForCode, isInstrumentKeyEvent } from '../input/keymap';
import { stopAll, useServices } from './context';

const KEY_SOURCE = 'k:';

/**
 * Plays the instrument from the computer keyboard while mounted. Every physical key is its own
 * input, so any combination can be held at once (within what the keyboard hardware reports).
 */
export function useKeyboard(): void {
  const services = useServices();
  const { instrument, engine, looper } = services;

  useEffect(() => {
    // Which element got focus from a mouse or touch press (as opposed to Tab).
    let lastPointerDown = -Infinity;
    let pointerFocused: EventTarget | null = null;
    const onPointerDown = () => {
      lastPointerDown = performance.now();
    };
    const onFocusIn = (e: FocusEvent) => {
      pointerFocused = performance.now() - lastPointerDown < 500 ? e.target : null;
    };
    const isKeyboardFocusedControl = (target: EventTarget | null) =>
      target !== pointerFocused &&
      target instanceof HTMLElement &&
      target.closest('button, input, select, textarea, a') !== null;

    // Typing in a text field or using a dialog (the takes list) is not playing.
    const isElsewhere = (target: EventTarget | null) =>
      document.querySelector('dialog[open]') !== null ||
      (target instanceof HTMLElement &&
        target.closest('input:not([type="range"]), select, textarea') !== null);

    const onKeyDown = (e: KeyboardEvent) => {
      if (isElsewhere(e.target)) return;
      engine.unlock();
      if (e.key === 'Meta') {
        // macOS sends no keyup for keys released while Cmd is held, so let go of them now.
        instrument.releaseSourcesWithPrefix(KEY_SOURCE);
        return;
      }
      if (!isInstrumentKeyEvent(e)) return;
      const action = actionForCode(e.code);
      if (!action) return;
      // Space and Enter keep their usual meaning on a control focused from the keyboard. A control
      // that merely kept focus after a mouse click does not take them away from the instrument.
      // Escape always stops: it has no meaning of its own on a button, link or slider, and an open
      // dialog (which does use it) was ruled out above.
      const playsFromAnywhere = action.kind === 'chord' || action.kind === 'strum' || action.kind === 'stop';
      if (!playsFromAnywhere && isKeyboardFocusedControl(e.target)) return;
      e.preventDefault();
      if (e.repeat) return; // auto-repeat must not retrigger notes
      const source = KEY_SOURCE + e.code;
      switch (action.kind) {
        case 'chord':
          instrument.pressChordButton(action.button, source);
          break;
        case 'strum':
          instrument.pressZone(action.zone, source);
          break;
        case 'stop':
          stopAll(services);
          break;
        case 'loopRec':
          looper.rec();
          break;
        case 'toggleRhythm':
          instrument.toggleRhythm();
          break;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      // Always release, whatever modifiers are down now.
      const action = actionForCode(e.code);
      if (!action) return;
      const source = KEY_SOURCE + e.code;
      if (action.kind === 'chord') instrument.releaseChordButton(action.button, source);
      else if (action.kind === 'strum') instrument.releaseZone(action.zone, source);
    };
    const releaseAll = () => {
      instrument.releaseAll();
    };
    const onVisibility = () => {
      if (document.hidden) instrument.releaseAll();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      instrument.releaseAll();
    };
  }, [services, instrument, engine, looper]);
}
