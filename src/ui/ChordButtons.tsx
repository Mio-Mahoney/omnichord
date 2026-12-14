import type { CSSProperties, PointerEvent } from 'react';
import { chordKeyLabel } from '../input/keymap';
import {
  ROOTS,
  ROWS,
  ROW_LABEL,
  buttonId,
  displayRoot,
  rowsForQuality,
  type Chord,
  type ChordButton,
} from '../music/theory';
import { useInstrumentState, useServices } from './context';
import { capturePointer } from './pointer';

/**
 * The 27 chord buttons: columns of roots, rows of major / minor / 7th, staggered like the instrument.
 * `target` marks the buttons of the chord to play next while practising from the library.
 */
export function ChordButtons({ target = null }: { target?: Chord | null }) {
  const { instrument, engine } = useServices();
  const state = useInstrumentState();
  const sounding = state.soundingChord;
  const litRows = sounding ? rowsForQuality(sounding.quality) : [];
  const targetRows = target ? rowsForQuality(target.quality) : [];
  // Columns are labelled with the key they sound in, so a transposed instrument reads true.
  const { transpose } = state.settings;

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>, button: ChordButton) => {
    if (e.button !== 0) return;
    e.preventDefault();
    engine.unlock();
    // Capture keeps the release on this button even if the finger slides off it.
    capturePointer(e.currentTarget, e.pointerId);
    instrument.pressChordButton(button, `p:${e.pointerId}`);
  };
  const onPointerEnd = (e: PointerEvent<HTMLButtonElement>) => {
    instrument.releaseSource(`p:${e.pointerId}`);
  };

  return (
    <div
      className="chord-buttons"
      role="group"
      aria-label="Chord buttons"
      data-locked={state.chordsFollowLoop || undefined}
      aria-describedby={state.chordsFollowLoop ? 'chords-locked' : undefined}
    >
      {state.chordsFollowLoop && (
        <p className="chord-lock" id="chords-locked">
          Chords follow the loop
        </p>
      )}
      <div className="chord-roots" aria-hidden="true">
        {ROOTS.map((root) => (
          <span key={root}>{displayRoot(root, transpose)}</span>
        ))}
      </div>
      {ROWS.map((row, rowIndex) => (
        <div key={row} className="chord-row" style={{ '--row': rowIndex } as CSSProperties}>
          <span className="chord-row-label" aria-hidden="true">
            {ROW_LABEL[row]}
          </span>
          {ROOTS.map((root) => {
            const button = { root, row };
            const held = state.heldButtons.has(buttonId(button));
            const lit = sounding?.root === root && litRows.includes(row);
            const targeted = target?.root === root && targetRows.includes(row);
            const key = chordKeyLabel(button);
            return (
              <button
                key={root}
                type="button"
                tabIndex={-1}
                className="chord-button"
                data-held={held || undefined}
                data-lit={lit || undefined}
                data-target={targeted || undefined}
                aria-pressed={held}
                aria-label={`${displayRoot(root, transpose)} ${ROW_LABEL[row]} (key ${key})`}
                onPointerDown={(e) => {
                  onPointerDown(e, button);
                }}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onLostPointerCapture={onPointerEnd}
                onContextMenu={(e) => {
                  e.preventDefault();
                }}
              >
                <span className="chord-button-key">{key}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
