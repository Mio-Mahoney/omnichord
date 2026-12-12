import { describe, expect, it } from 'vitest';
import { actionForCode, chordKeyLabel, isInstrumentKeyEvent, strumKeyLabel } from './keymap';

describe('keymap', () => {
  it('maps the three letter rows to major, minor and 7th buttons', () => {
    expect(actionForCode('KeyQ')).toEqual({ kind: 'chord', button: { root: 'Eb', row: 'major' } });
    expect(actionForCode('KeyD')).toEqual({ kind: 'chord', button: { root: 'F', row: 'minor' } });
    expect(actionForCode('KeyB')).toEqual({ kind: 'chord', button: { root: 'G', row: 'seventh' } });
    expect(actionForCode('Period')).toEqual({ kind: 'chord', button: { root: 'B', row: 'seventh' } });
  });

  it('maps the number row to the 12 strumplate zones', () => {
    expect(actionForCode('Digit1')).toEqual({ kind: 'strum', zone: 0 });
    expect(actionForCode('Digit0')).toEqual({ kind: 'strum', zone: 9 });
    expect(actionForCode('Equal')).toEqual({ kind: 'strum', zone: 11 });
  });

  it('maps Escape, Space and Enter to stop, rhythm and loop recording', () => {
    expect(actionForCode('Escape')).toEqual({ kind: 'stop' });
    expect(actionForCode('Space')).toEqual({ kind: 'toggleRhythm' });
    expect(actionForCode('Enter')).toEqual({ kind: 'loopRec' });
    expect(actionForCode('NumpadEnter')).toEqual({ kind: 'loopRec' });
  });

  it('ignores unmapped keys', () => {
    expect(actionForCode('KeyP')).toBeUndefined();
    expect(actionForCode('Tab')).toBeUndefined();
  });

  it('labels keys', () => {
    expect(chordKeyLabel({ root: 'B', row: 'seventh' })).toBe('.');
    expect(chordKeyLabel({ root: 'Eb', row: 'minor' })).toBe('A');
    expect(strumKeyLabel(10)).toBe('-');
  });

  it('leaves Ctrl, Cmd and Alt shortcuts to the browser but allows Shift', () => {
    expect(isInstrumentKeyEvent({ ctrlKey: false, metaKey: false, altKey: false })).toBe(true);
    expect(isInstrumentKeyEvent({ ctrlKey: true, metaKey: false, altKey: false })).toBe(false);
    expect(isInstrumentKeyEvent({ ctrlKey: false, metaKey: true, altKey: false })).toBe(false);
    expect(isInstrumentKeyEvent({ ctrlKey: false, metaKey: false, altKey: true })).toBe(false);
  });
});
