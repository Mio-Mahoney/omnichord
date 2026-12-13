// Computer keyboard layout of the instrument. Keys are matched by physical position
// (KeyboardEvent.code), so the layout is the same on QWERTY, AZERTY or Dvorak and is not affected by
// Shift or Caps Lock.

import { ROOTS, ROWS, type ChordButton } from '../music/theory';

const CHORD_ROW_CODES: readonly (readonly string[])[] = [
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period'],
];

/** Number row, lowest strumplate zone first. */
export const STRUM_CODES: readonly string[] = [
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'Digit6',
  'Digit7',
  'Digit8',
  'Digit9',
  'Digit0',
  'Minus',
  'Equal',
];

export type KeyAction =
  | { kind: 'chord'; button: ChordButton }
  | { kind: 'strum'; zone: number }
  | { kind: 'stop' }
  | { kind: 'toggleRhythm' }
  | { kind: 'loopRec' };

const ACTIONS = new Map<string, KeyAction>();
CHORD_ROW_CODES.forEach((codes, rowIndex) => {
  codes.forEach((code, column) => {
    const root = ROOTS[column];
    const row = ROWS[rowIndex];
    if (root && row) ACTIONS.set(code, { kind: 'chord', button: { root, row } });
  });
});
STRUM_CODES.forEach((code, zone) => ACTIONS.set(code, { kind: 'strum', zone }));
ACTIONS.set('Escape', { kind: 'stop' });
ACTIONS.set('Space', { kind: 'toggleRhythm' });
ACTIONS.set('Enter', { kind: 'loopRec' });
ACTIONS.set('NumpadEnter', { kind: 'loopRec' });

export function actionForCode(code: string): KeyAction | undefined {
  return ACTIONS.get(code);
}

/** The key label printed on a chord button, e.g. "Q" or ",". */
export function chordKeyLabel(button: ChordButton): string {
  const code = CHORD_ROW_CODES[ROWS.indexOf(button.row)]?.[ROOTS.indexOf(button.root)] ?? '';
  return codeLabel(code);
}

export function strumKeyLabel(zone: number): string {
  return codeLabel(STRUM_CODES[zone] ?? '');
}

function codeLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return { Comma: ',', Period: '.', Minus: '-', Equal: '=' }[code] ?? code;
}

/**
 * Whether a key event should be handled by the instrument at all. Shortcuts with Ctrl, Cmd or Alt
 * belong to the browser and the OS (Cmd+R, Ctrl+W ...). Shift is allowed: it does not change
 * the physical key.
 */
export function isInstrumentKeyEvent(e: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'altKey'>): boolean {
  return !e.ctrlKey && !e.metaKey && !e.altKey;
}
