import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { useLanguage } from './language';
import { strumKeyLabel } from '../input/keymap';
import { STRUM_ZONES, noteName, strumNotes } from '../music/theory';
import { useInstrumentState, useServices } from './context';
import type { PlateGuide } from './overlay';
import { capturePointer } from './pointer';

const ZONES = Array.from({ length: STRUM_ZONES }, (_, z) => z);

/**
 * The strumplate: 12 zones, lowest note at the bottom (or the left, when laid out horizontally).
 * Press a zone to pluck it; drag across zones with a mouse or one or more fingers to strum.
 * With a `guide` (a piece open in the library) every zone also says which part of the chord it plays.
 */
export function Strumplate({ guide = null }: { guide?: PlateGuide | null }) {
  const { instrument, engine } = useServices();
  const state = useInstrumentState();
  const { t } = useLanguage();
  const plateRef = useRef<HTMLDivElement>(null);
  const activePointers = useRef(new Set<number>());
  // Labelled with the notes as they sound, transpose included.
  const notes = strumNotes(state.harpChord).map((midi) => midi + state.settings.transpose);

  const zoneAt = (e: PointerEvent): number => {
    const plate = plateRef.current;
    if (!plate) return 0;
    const r = plate.getBoundingClientRect();
    const vertical = r.height >= r.width;
    const position = vertical ? (r.bottom - e.clientY) / r.height : (e.clientX - r.left) / r.width;
    return Math.min(STRUM_ZONES - 1, Math.max(0, Math.floor(position * STRUM_ZONES)));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    engine.unlock();
    capturePointer(e.currentTarget, e.pointerId);
    activePointers.current.add(e.pointerId);
    instrument.movePointer(`p:${e.pointerId}`, zoneAt(e));
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.has(e.pointerId)) return;
    instrument.movePointer(`p:${e.pointerId}`, zoneAt(e));
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.delete(e.pointerId)) return;
    instrument.movePointer(`p:${e.pointerId}`, null);
  };

  return (
    <div
      ref={plateRef}
      className="strumplate"
      role="group"
      aria-label={t('Strumplate: drag across it to strum, or press keys 1 to =')}
      aria-description={guide ? guide.description : undefined}
      data-guide={guide ? true : undefined}
      data-role={guide?.role}
      data-preview={guide?.preview || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      {ZONES.map((z) => {
        const midi = notes[z] ?? 0;
        const tone = guide?.notes[z];
        return (
          <div
            key={z}
            className="strum-zone"
            data-held={state.heldZones[z] || undefined}
            data-root={tone?.degree === 'R' || undefined}
            style={{ '--zone': z } as CSSProperties}
            title={noteName(tone?.midi ?? midi)}
          >
            {/* Re-keyed on every pluck so the flash animation restarts. */}
            {(state.plucks[z] ?? 0) > 0 && <span key={state.plucks[z]} className="strum-pluck" />}
            <span className="strum-key" aria-hidden="true">
              {strumKeyLabel(z)}
            </span>
            <span className="strum-string" />
            {tone ? (
              <span className="strum-tone" aria-hidden="true">
                <span className="strum-degree">{guide.mode === 'theory' ? tone.degree : t(tone.plain)}</span>
                <span className="strum-name">{tone.name}</span>
              </span>
            ) : (
              <span className="strum-note" aria-hidden="true">
                {noteName(midi)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
