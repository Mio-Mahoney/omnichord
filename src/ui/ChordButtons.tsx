import type { CSSProperties, PointerEvent } from 'react';
import { chordKeyLabel } from '../input/keymap';
import { USUAL_SPELLING, columnName, type Spelling } from '../library/chart';
import type { Role } from '../library/harmony';
import type { ButtonMark } from '../library/overlay';
import {
  ROOTS,
  ROWS,
  ROW_LABEL,
  buttonId,
  rowsForQuality,
  type Chord,
  type ChordButton,
} from '../music/theory';
import { useInstrumentState, useServices } from './context';
import { roleLabel } from './explain';
import type { Overlay } from './overlay';
import { capturePointer } from './pointer';

/**
 * The 27 chord buttons: columns of roots, rows of major / minor / 7th, staggered like the instrument.
 * `target` marks the buttons of the chord to play next while practising from the library, and
 * `overlay` draws the open piece on them: each chord's numeral and role, and the steps it comes at.
 * `spelling` names the columns as the open piece names its chords (G♯ in B major, not A♭).
 */
export function ChordButtons({
  target = null,
  overlay = null,
  spelling = USUAL_SPELLING,
}: {
  target?: Chord | null;
  overlay?: Overlay | null;
  spelling?: Spelling;
}) {
  const { instrument, engine } = useServices();
  const state = useInstrumentState();
  const sounding = state.soundingChord;
  const litRows = sounding ? rowsForQuality(sounding.quality) : [];
  const targetRows = target ? rowsForQuality(target.quality) : [];
  const previewRows = overlay?.preview ? rowsForQuality(overlay.preview.chord.quality) : [];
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
      data-overlay={overlay ? true : undefined}
      aria-describedby={state.chordsFollowLoop ? 'chords-locked' : undefined}
    >
      {state.chordsFollowLoop && (
        <p className="chord-lock" id="chords-locked">
          Chords follow the loop
        </p>
      )}
      <div className="chord-roots" aria-hidden="true">
        {ROOTS.map((root) => (
          <span key={root}>{columnName(root, transpose, spelling)}</span>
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
            const previewed = overlay?.preview?.chord.root === root && previewRows.includes(row);
            const marks = overlay?.marks.get(buttonId(button));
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
                data-marked={marks ? true : undefined}
                data-role={marks?.[0]?.role}
                data-preview={previewed || undefined}
                aria-pressed={held}
                aria-label={`${columnName(root, transpose, spelling)} ${ROW_LABEL[row]} (key ${key})`}
                aria-description={marks && overlay ? describeMarks(marks, overlay) : undefined}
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
                {marks && overlay && <ButtonMarks marks={marks} overlay={overlay} />}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Function letters for the theory view: tonic, subdominant, dominant. Borrowed chords get none. */
const ROLE_LETTER: Readonly<Record<Role, string>> = { home: 'T', away: 'S', tension: 'D', colour: '' };

function ButtonMarks({ marks, overlay }: { marks: readonly ButtonMark[]; overlay: Overlay }) {
  const steps = overlay.showSteps ? [...new Set(marks.flatMap((m) => m.steps))].sort((a, b) => a - b) : [];
  return (
    <>
      <span className="chord-button-mark" aria-hidden="true">
        {marks.map((m, i) => (
          <span key={m.numeral} data-role={m.role}>
            {i > 0 && <span className="chord-button-mark-or"> / </span>}
            <Numeral numeral={m.numeral} />
            {overlay.mode === 'theory' && ROLE_LETTER[m.role] && <sup>{ROLE_LETTER[m.role]}</sup>}
          </span>
        ))}
      </span>
      {steps.length > 0 && (
        <span className="chord-button-steps" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={s} data-current={s === overlay.current || undefined}>
              {i > 0 && '·'}
              {s + 1}
            </span>
          ))}
        </span>
      )}
    </>
  );
}

/**
 * A numeral with its chord type apart ("I" and "maj7"), so a narrow button can set the type smaller
 * under the degree instead of letting it run into the next column.
 */
function Numeral({ numeral }: { numeral: string }) {
  const match = /^([♭♯]?[IViv]+)(.*)$/.exec(numeral);
  if (!match?.[2]) return numeral;
  return (
    <>
      {match[1]}
      <span className="chord-button-mark-type">{match[2]}</span>
    </>
  );
}

function describeMarks(marks: readonly ButtonMark[], overlay: Overlay): string {
  return marks
    .map((m) => {
      const steps = overlay.showSteps
        ? `, step${m.steps.length > 1 ? 's' : ''} ${m.steps.map((s) => s + 1).join(' and ')}`
        : '';
      return `${m.numeral}, ${roleLabel(m.role, overlay.mode)}${steps}`;
    })
    .join('; ');
}
