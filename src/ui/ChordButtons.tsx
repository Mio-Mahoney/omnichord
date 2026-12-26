import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { useLanguage, type Translate } from './language';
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
import { ChordFrame } from './ChordFrame';
import { useInstrumentState, useServices } from './context';
import { roleLabel } from './explain';
import type { Overlay } from './overlay';
import { capturePointer } from './pointer';
import { useFitLabels } from './useFitLabels';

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
  const { t } = useLanguage();
  const sounding = state.soundingChord;
  const litRows = sounding ? rowsForQuality(sounding.quality) : [];
  const targetRows = target ? rowsForQuality(target.quality) : [];
  const previewRows = overlay?.preview ? rowsForQuality(overlay.preview.chord.quality) : [];
  // Columns are labelled with the key they sound in, so a transposed instrument reads true.
  const { transpose } = state.settings;
  const group = useRef<HTMLDivElement>(null);
  useFitLabels(group, overlay ? fitKey(overlay) : '');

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
      ref={group}
      className="chord-buttons"
      role="group"
      aria-label={t('Chord buttons')}
      data-locked={state.chordsFollowLoop || undefined}
      data-overlay={overlay ? true : undefined}
      aria-describedby={state.chordsFollowLoop ? 'chords-locked' : undefined}
    >
      {state.chordsFollowLoop && (
        <p className="chord-lock" id="chords-locked">
          {t('Chords follow the loop')}
        </p>
      )}
      <ChordFrame />
      <div className="chord-roots" aria-hidden="true">
        {ROOTS.map((root) => (
          <span key={root}>{columnName(root, transpose, spelling)}</span>
        ))}
      </div>
      {ROWS.map((row, rowIndex) => (
        <div key={row} className="chord-row" style={{ '--row': rowIndex } as CSSProperties}>
          <span className="chord-row-label" aria-hidden="true">
            {t(ROW_LABEL[row])}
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
                aria-label={`${columnName(root, transpose, spelling)} ${t(ROW_LABEL[row])} (${t('key')} ${key})`}
                aria-description={marks && overlay ? describeMarks(marks, overlay, t) : undefined}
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
  // One box over the button's face, sized by the button, so every label is set to fit its width.
  return (
    <span className="chord-button-face" aria-hidden="true">
      <span className="chord-button-mark">
        {marks.map((m, i) => (
          <span key={m.numeral} data-role={m.role}>
            {i > 0 && <span className="chord-button-mark-or"> / </span>}
            <Numeral numeral={m.numeral} letter={overlay.mode === 'theory' ? ROLE_LETTER[m.role] : ''} />
          </span>
        ))}
      </span>
      {steps.length > 0 && (
        <span className="chord-button-steps">
          {steps.map((s) => (
            <span key={s} data-current={s === overlay.current || undefined}>
              {s + 1}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/**
 * A numeral with its chord type apart ("I" and "maj7"), so the type can be set smaller under the
 * degree: "♭VImaj7" on one line is wider than a button. The function letter of the theory view
 * stays beside the degree.
 */
function Numeral({ numeral, letter }: { numeral: string; letter: string }) {
  const match = /^([♭♯]?[IViv]+)(.*)$/.exec(numeral);
  const degree = match?.[1] ?? numeral;
  const type = match?.[2] ?? '';
  return (
    <>
      {degree}
      {letter && <sup>{letter}</sup>}
      {type && <span className="chord-button-mark-type">{type}</span>}
    </>
  );
}

/** Everything that changes the size of the labels drawn for `overlay`, so they are fitted again. */
function fitKey(overlay: Overlay): string {
  const marks = [...overlay.marks].map(([id, ms]) => `${id}:${ms.map((m) => m.numeral).join(',')}`);
  return `${overlay.mode} ${overlay.showSteps ? overlay.current : ''} ${marks.join(' ')}`;
}

function describeMarks(marks: readonly ButtonMark[], overlay: Overlay, t: Translate): string {
  return marks
    .map((m) => {
      const steps = overlay.showSteps
        ? `, ${t(m.steps.length > 1 ? 'steps' : 'step')} ${m.steps.map((s) => s + 1).join(t(' and '))}`
        : '';
      return `${m.numeral}, ${t(roleLabel(m.role, overlay.mode))}${steps}`;
    })
    .join('; ');
}
