import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fitTranspose,
  guideSteps,
  soundingEquals,
  toButtonChord,
  toSoundingChord,
  type SoundingChord,
} from '../library/chart';
import { findPiece, pieceSteps, type Piece, type PieceKind } from '../library/library';
import type { Chord } from '../music/theory';
import { useInstrumentState, useServices } from './context';

export interface Practice {
  readonly piece: Piece;
  /** One step per chord change, with the chart token each starts at. */
  readonly steps: readonly { readonly chord: SoundingChord; readonly firstToken: number }[];
  /** The step to play next. */
  readonly index: number;
  /** Transpose that puts the piece on the buttons (null if it cannot fit, which the tests rule out). */
  readonly fit: number | null;
  /** Whether the instrument's transpose plays the piece in its chosen key. */
  readonly inTune: boolean;
  /** Buttons to press for the next step, when in tune. */
  readonly target: Chord | null;
  /** Buttons for any step at the fitting transpose. */
  readonly buttonsFor: (chord: SoundingChord) => Chord | null;
  readonly goTo: (index: number) => void;
  readonly setShift: (shift: number) => void;
  /** Sets the transpose the piece needs. */
  readonly tune: () => void;
}

interface Progress {
  readonly pieceKey: string;
  readonly shift: number;
  readonly index: number;
}

/**
 * Practice state for the open progression or song: its key, which chord comes next, and the
 * transpose that puts it on the buttons. Playing the next chord moves on to the one after it, and
 * the end of the piece wraps round to the start, so it can be looped.
 */
export function usePractice(selected: { kind: PieceKind; id: string } | undefined): Practice | null {
  const { instrument } = useServices();
  const { settings } = useInstrumentState();
  const kind = selected?.kind;
  const id = selected?.id;
  const pieceKey = kind && id ? `${kind}:${id}` : '';
  const [stored, setProgress] = useState<Progress>({ pieceKey: '', shift: 0, index: 0 });
  const progress = stored.pieceKey === pieceKey ? stored : { pieceKey, shift: 0, index: 0 };

  const piece = useMemo(
    () => (kind && id ? findPiece(kind, id, progress.shift) : undefined),
    [kind, id, progress.shift],
  );
  const steps = useMemo(() => (piece ? guideSteps(pieceSteps(piece)) : []), [piece]);
  const fit = useMemo(
    () =>
      fitTranspose(
        steps.map((s) => s.chord),
        settings.transpose,
      ),
    [steps, settings.transpose],
  );

  // Opening a piece or changing its key retunes the instrument when the buttons need it.
  useEffect(() => {
    if (steps.length === 0) return;
    const t = fitTranspose(
      steps.map((s) => s.chord),
      instrument.getState().settings.transpose,
    );
    if (t !== null) instrument.setTranspose(t);
  }, [steps, instrument]);

  // Pressing the buttons of the next chord moves on. Only a new press counts, so a chord that
  // repeats later in the piece has to be played again.
  useEffect(() => {
    if (steps.length === 0) return;
    let previous = instrument.getState().heldButtons;
    return instrument.subscribe(() => {
      const state = instrument.getState();
      const pressed = [...state.heldButtons].some((id) => !previous.has(id));
      previous = state.heldButtons;
      const chord = state.soundingChord;
      if (!pressed || !chord || state.chordsFollowLoop) return;
      const played = toSoundingChord(chord, state.settings.transpose);
      setProgress((p) => {
        const current = p.pieceKey === pieceKey ? p : { pieceKey, shift: 0, index: 0 };
        const next = steps[current.index];
        return next && soundingEquals(played, next.chord)
          ? { ...current, index: (current.index + 1) % steps.length }
          : p;
      });
    });
  }, [steps, instrument, pieceKey]);

  const goTo = useCallback(
    (index: number) => {
      setProgress((p) => {
        const current = p.pieceKey === pieceKey ? p : { pieceKey, shift: 0, index: 0 };
        const n = Math.max(steps.length, 1);
        return { ...current, index: ((index % n) + n) % n };
      });
    },
    [pieceKey, steps.length],
  );
  const setShift = useCallback(
    (shift: number) => {
      setProgress((p) => ({ ...(p.pieceKey === pieceKey ? p : { pieceKey, index: 0 }), shift }));
    },
    [pieceKey],
  );

  if (!piece || steps.length === 0) return null;
  const inTune = fit === settings.transpose;
  const next = steps[progress.index];
  return {
    piece,
    steps,
    index: progress.index,
    fit,
    inTune,
    target: inTune && next ? toButtonChord(next.chord, settings.transpose) : null,
    buttonsFor: (chord) => (fit === null ? null : toButtonChord(chord, fit)),
    goTo,
    setShift,
    tune: () => {
      if (fit !== null) instrument.setTranspose(fit);
    },
  };
}
