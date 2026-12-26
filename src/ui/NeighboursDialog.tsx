// "Know the neighbours", drawn: the major and minor rows of the chord buttons with a major key's six
// main chords picked out, I IV V as three neighbours and ii vi iii three columns right of IV.

import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from './language';
import { columnName } from '../library/chart';
import { neighbours, type Neighbour } from '../library/neighbours';
import { QUALITY_SUFFIX, ROOTS, ROW_LABEL, formatTranspose } from '../music/theory';
import { useInstrumentState } from './context';

const MAP_ROWS = ['major', 'minor'] as const;

/** The "Show me" button of the Learn guide's step, and the window it opens. */
export function NeighboursButton() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={opener}
        type="button"
        className="link-button neighbours-open"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        {t('Show me on the buttons')}
      </button>
      {open &&
        // Outside the guide, so it takes none of its styles (line height, list spacing).
        createPortal(
          <NeighboursDialog
            returnFocus={opener}
            onClose={() => {
              setOpen(false);
            }}
          />,
          document.body,
        )}
    </>
  );
}

function NeighboursDialog({
  returnFocus,
  onClose,
}: {
  returnFocus: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const { t, pt } = useLanguage();
  const { settings } = useInstrumentState();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const key = neighbours(settings.transpose);
  const at = new Map(key.chords.map((c) => [`${c.row}:${c.col}`, c]));
  const primary = key.chords.filter((c) => c.group === 'primary');
  const relative = key.chords.filter((c) => c.group === 'relative');
  const iv = primary[0];

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    // The opener stays on the page while the dialog is open.
    const opener = returnFocus.current;
    el.showModal();
    return () => {
      el.close();
      // Back to the button that opened it (Safari does not focus a clicked button by itself).
      opener?.focus();
    };
  }, [returnFocus]);

  const list = (chords: readonly Neighbour[]) =>
    chords
      .map(
        (c) =>
          `${c.numeral} ${c.name}${c.respelled ? (pt ? ` (botão ${c.button})` : ` (${c.button} button)`) : ''}`,
      )
      .join(', ');

  return (
    // Escape (the cancel event) closes the dialog through React state.
    <dialog
      ref={dialog}
      className="takes-dialog neighbours-dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop (outside the dialog box) closes it.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="takes-body">
        <header className="takes-header">
          <h2 id={titleId}>{t('Know the neighbours')}</h2>
          <button type="button" className="takes-close" aria-label={t('Close')} onClick={onClose}>
            ×
          </button>
        </header>

        <p className="neighbours-key">
          {pt ? (
            <>
              Em <b>{key.name} maior</b>, o grau I fica no botão <b>{key.name}</b>. O tom acompanha o controle
              Transpor ({formatTranspose(settings.transpose)}). Ao alterar o valor, os nomes mudam e as
              posições continuam as mesmas.
            </>
          ) : (
            <>
              In <b>{key.name} major</b>, with I on the <b>{key.name}</b> button. The key follows the
              instrument&apos;s Transpose ({formatTranspose(settings.transpose)}): change it and the names
              change, but the shape stays the same.
            </>
          )}
        </p>

        <div className="neighbours-map" aria-hidden="true">
          <span data-map-row="names" />
          {ROOTS.map((root, col) => (
            <span
              key={root}
              data-map-row="names"
              className="neighbours-column"
              data-on={key.chords.some((c) => c.col === col) || undefined}
            >
              {columnName(root, settings.transpose)}
            </span>
          ))}
          {MAP_ROWS.map((row) => (
            <Fragment key={row}>
              {row === 'minor' && iv && (
                // From IV across to ii: three columns right. Grid columns count from 1, after the row label.
                <span className="neighbours-offset" style={{ '--from': iv.col + 2 } as CSSProperties}>
                  {t('3 columns right of IV')}
                </span>
              )}
              <span className="neighbours-row-label" data-map-row={row}>
                {t(ROW_LABEL[row])}
              </span>
              {ROOTS.map((root, col) => {
                const chord = at.get(`${row}:${col}`);
                // Named as the instrument labels it.
                const name = columnName(root, settings.transpose) + QUALITY_SUFFIX[row];
                return chord ? (
                  <span
                    key={root}
                    className="neighbours-button"
                    data-map-row={row}
                    data-group={chord.group}
                    data-home={chord.numeral === 'I' || undefined}
                  >
                    <b className="neighbours-numeral">{chord.numeral}</b>
                    <span className="neighbours-name">{chord.name}</span>
                    {chord.respelled && (
                      <small className="neighbours-on">
                        {pt ? `botão ${chord.button}` : `${chord.button} button`}
                      </small>
                    )}
                  </span>
                ) : (
                  <span key={root} className="neighbours-button" data-map-row={row}>
                    <span className="neighbours-name">{name}</span>
                  </span>
                );
              })}
            </Fragment>
          ))}
        </div>

        <ul className="neighbours-legend">
          <li data-group="primary">
            <span>
              <b>{list(primary)}</b>:{' '}
              {pt
                ? 'três acordes maiores vizinhos, com I no meio.'
                : 'three major neighbours, with I in the middle.'}
            </span>
          </li>
          <li data-group="relative">
            <span>
              <b>{list(relative)}</b>:{' '}
              {pt ? (
                'os botões menores começam três colunas à direita de IV.'
              ) : (
                <>
                  the minor buttons that start three columns right <span className="nowrap">of IV</span>.
                </>
              )}
            </span>
          </li>
        </ul>
        <p className="neighbours-note">{t('Those six chords cover most songs in the key.')}</p>
      </div>
    </dialog>
  );
}
