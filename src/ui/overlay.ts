// The open piece drawn on the real instrument: marks on the chord buttons and chord tones on the
// strumplate. Built here from the practice state so ChordButtons and Strumplate only draw it.

import { useLanguage } from './language';
import { useMemo } from 'react';
import {
  soundingEquals,
  soundingName,
  toButtonChord,
  toSoundingChord,
  type SoundingChord,
} from '../library/chart';
import { analyse, isBlues, type Role } from '../library/harmony';
import { buttonMarks, plateNotes, type ButtonMark, type PlateNote } from '../library/overlay';
import type { Chord } from '../music/theory';
import { useInstrumentState } from './context';
import type { Explain } from './explain';
import type { Practice } from './usePractice';

export interface Overlay {
  readonly marks: ReadonlyMap<string, readonly ButtonMark[]>;
  /** The step to play next. */
  readonly current: number;
  /** Whether to number the steps on the buttons: a progression's order matters, a song's is too long. */
  readonly showSteps: boolean;
  readonly mode: Explain;
  /** A chord being looked at in the library, outlined on its buttons without playing it. */
  readonly preview: { readonly chord: Chord; readonly role: Role } | null;
}

export interface PlateGuide {
  readonly notes: readonly PlateNote[];
  readonly role: Role;
  readonly mode: Explain;
  /** The notes are a preview of a chord that is not held. */
  readonly preview: boolean;
  readonly description: string;
}

/**
 * What to draw on the instrument for the open piece, or nulls when none is open or the instrument's
 * transpose does not put it on the buttons (the practice bar offers to fix that).
 */
export function useOverlay(
  practice: Practice | null,
  mode: Explain,
  preview: SoundingChord | null,
): { buttons: Overlay | null; plate: PlateGuide | null } {
  const { harpChord, settings } = useInstrumentState();
  const { transpose } = settings;
  const { t } = useLanguage();
  const piece = practice?.piece;
  const steps = practice?.steps;
  const active = practice?.inTune === true;

  const analysis = useMemo(() => {
    if (!piece || !steps || !active) return null;
    const chords = steps.map((s) => s.chord);
    const blues = isBlues(chords, piece.tonic);
    const options = { tonic: piece.tonic, minor: piece.minor, blues, transpose };
    return { blues, marks: buttonMarks(chords, options) };
  }, [piece, steps, active, transpose]);

  if (!practice || !piece || !analysis) return { buttons: null, plate: null };
  const analyseInKey = (chord: SoundingChord) => analyse(chord, piece.tonic, piece.minor, analysis.blues);
  const previewButtons = preview ? toButtonChord(preview, transpose) : null;

  const buttons: Overlay = {
    marks: analysis.marks,
    current: practice.index,
    showSteps: piece.kind === 'progression',
    mode,
    preview: preview && previewButtons ? { chord: previewButtons, role: analyseInKey(preview).role } : null,
  };

  // The strumplate shows what it plays once the learner is playing the piece: the held chord when it
  // is the step just played. Otherwise (a chord left over from free play, or the guide moved to
  // another step) it shows the next chord ghosted, so it never names a chord the guide is not on.
  const n = practice.steps.length;
  const justPlayed = practice.steps[(practice.index - 1 + n) % n]?.chord;
  const playing =
    justPlayed !== undefined && soundingEquals(justPlayed, toSoundingChord(harpChord, transpose));
  const ahead = playing ? null : practice.target;
  const plateChord = previewButtons ?? ahead ?? harpChord;
  const sounding = toSoundingChord(plateChord, transpose);
  const notes = plateNotes(plateChord, transpose, piece.spelling);
  const { numeral, role } = analyseInKey(sounding);
  const names = [...new Set(notes.map((n) => n.name))].join(' ');
  const plate: PlateGuide = {
    notes,
    role,
    mode,
    preview: (previewButtons ?? ahead) !== null,
    description: `${t((previewButtons ?? ahead) ? 'Showing' : 'Plays')} ${soundingName(sounding, piece.spelling)} (${numeral}): ${names}`,
  };
  return { buttons, plate };
}
