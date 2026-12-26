import { useEffect, useId, useRef, useState } from 'react';
import { useLanguage } from './language';
import type { SavedTake, TakeLibrary } from '../loop/storage';
import type { Take } from '../loop/take';
import { useInstrumentState, useLooperState, useServices } from './context';
import { describeTake, downloadBlob, exportFits, readTakeFile, takeToJsonBlob, takeToWav } from './takeFiles';

const REPEATS = [1, 2, 4, 8] as const;

/** The takes window: save the loop, export it as audio, and load or import saved takes. */
export function TakesDialog({ onClose }: { onClose: () => void }) {
  const services = useServices();
  const { t, pt, language } = useLanguage();
  const { looper, takes, instrument } = services;
  const { take, phase } = useLooperState();
  const { settings } = useInstrumentState();
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const nameId = useId();
  const repeatsId = useId();
  const [library, setLibrary] = useState<TakeLibrary>(() => takes.library());
  const saved = library.takes;
  // Read once: recording a new loop replaces the unreadable one.
  const [workingLost] = useState(() => takes.workingIsUnreadable());
  const [name, setName] = useState(() => takes.nextName(t('Take')));
  const [repeats, setRepeats] = useState<number>(4);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    instrument.releaseAll();
    el.showModal();
    return () => {
      el.close();
    };
  }, [instrument]);

  const refresh = () => {
    setLibrary(takes.library());
  };
  const fail = (e: unknown) => {
    const text =
      e instanceof DOMException && e.name === 'QuotaExceededError'
        ? 'There is no room left to save takes. Delete some first.'
        : e instanceof Error
          ? e.message
          : String(e);
    setStatus({ text: t(text), error: true });
  };

  const save = () => {
    if (!take) return;
    const label = name.trim() || takes.nextName(t('Take'));
    try {
      takes.save(take, label);
      refresh();
      setName(takes.nextName(t('Take')));
      setStatus({ text: pt ? `Gravação “${label}” salva.` : `Saved “${label}”.` });
    } catch (err) {
      fail(err);
    }
  };

  const exportWav = async (source: Take, label: string) => {
    if (busy) return;
    setBusy(true);
    setStatus({ text: t('Rendering audio…') });
    try {
      downloadBlob(await takeToWav(services, source, repeats), label, 'wav');
      setStatus({ text: pt ? `Gravação “${label}” exportada em WAV.` : `Exported “${label}” as WAV.` });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const load = (entry: SavedTake) => {
    looper.load(entry.take);
    setStatus({
      text: pt
        ? `Gravação “${entry.name}” carregada. Clique em Tocar para ouvir.`
        : `Loaded “${entry.name}”. Press Play to hear it.`,
    });
  };

  const remove = (entry: SavedTake) => {
    takes.remove(entry.id);
    refresh();
    setStatus({ text: pt ? `Gravação “${entry.name}” excluída.` : `Deleted “${entry.name}”.` });
  };

  const importFile = async (file: File) => {
    try {
      const parsed = await readTakeFile(file);
      takes.save(parsed.take, parsed.name);
      refresh();
      setStatus({ text: pt ? `Gravação “${parsed.name}” importada.` : `Imported “${parsed.name}”.` });
    } catch (err) {
      fail(err);
    }
  };

  const recordingNow = phase === 'armed' || phase === 'recording';
  const fits = take ? exportFits(take, repeats, settings.tempo) : true;

  return (
    // Escape (the cancel event) closes the dialog through React state.
    <dialog
      ref={dialog}
      className="takes-dialog"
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
          <h2 id={titleId}>{t('Takes')}</h2>
          <button type="button" className="takes-close" aria-label={t('Close')} onClick={onClose}>
            ×
          </button>
        </header>

        <section className="takes-section" aria-label={t('Current loop')}>
          <h3>{t('Current loop')}</h3>
          {take && !recordingNow ? (
            <>
              <p className="takes-meta">{describeTake(take, settings.tempo, t)}</p>
              <form
                className="takes-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                <label htmlFor={nameId} className="visually-hidden">
                  {t('Name')}
                </label>
                <input
                  id={nameId}
                  type="text"
                  value={name}
                  maxLength={80}
                  autoComplete="off"
                  onChange={(e) => {
                    setName(e.currentTarget.value);
                  }}
                />
                <button type="submit" className="transport-button">
                  {t('Save')}
                </button>
              </form>
              <div className="takes-row">
                <label htmlFor={repeatsId}>{t('Export')}</label>
                <select
                  id={repeatsId}
                  value={repeats}
                  onChange={(e) => {
                    setRepeats(Number(e.currentTarget.value));
                  }}
                >
                  {REPEATS.map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? t('once') : `${n} ${t('times')}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="transport-button"
                  disabled={busy || !fits}
                  onClick={() => {
                    void exportWav(take, name.trim() || 'loop');
                  }}
                >
                  WAV
                </button>
                <button
                  type="button"
                  className="transport-button"
                  onClick={() => {
                    downloadBlob(takeToJsonBlob(take, name.trim() || 'loop'), name.trim() || 'loop', 'json');
                  }}
                >
                  {t('Take file')}
                </button>
              </div>
              {!fits && (
                <p className="takes-meta">{t('Too long to export that many times: choose fewer.')}</p>
              )}
            </>
          ) : (
            <>
              {!recordingNow && workingLost && (
                <p className="takes-meta takes-unreadable">
                  {pt
                    ? 'Não foi possível restaurar o último loop. Ele será substituído quando você gravar um novo.'
                    : 'The loop from your last visit could not be read, so it was not restored. It is replaced when you record a new loop.'}
                </p>
              )}
              <p className="takes-meta">
                {recordingNow
                  ? t('Finish recording to save the loop.')
                  : t('Record a loop with Rec to save it here.')}
              </p>
            </>
          )}
        </section>

        <section className="takes-section" aria-label={t('Saved takes')}>
          <h3>{t('Saved')}</h3>
          {library.unreadable !== 0 && (
            <p className="takes-meta takes-unreadable">{unreadableNotice(library.unreadable, pt)}</p>
          )}
          {saved.length === 0 ? (
            library.unreadable === 0 && <p className="takes-meta">{t('No saved takes yet.')}</p>
          ) : (
            <ul className="takes-list">
              {saved.map((entry) => (
                <li key={entry.id}>
                  <div className="takes-entry">
                    <span className="takes-name">{entry.name}</span>
                    <span className="takes-meta">
                      {describeTake(entry.take, entry.take.rhythm?.tempo ?? settings.tempo, t)} ·{' '}
                      {formatDate(entry.savedAt, language)}
                    </span>
                  </div>
                  <div className="takes-actions">
                    <button
                      type="button"
                      className="transport-button"
                      aria-label={`${t('Load')} ${entry.name}`}
                      onClick={() => {
                        load(entry);
                      }}
                    >
                      {t('Load')}
                    </button>
                    <button
                      type="button"
                      className="transport-button"
                      aria-label={
                        pt
                          ? `Baixar arquivo da gravação ${entry.name}`
                          : `Download ${entry.name} as a take file`
                      }
                      onClick={() => {
                        downloadBlob(takeToJsonBlob(entry.take, entry.name), entry.name, 'json');
                      }}
                    >
                      {t('File')}
                    </button>
                    <DeleteButton
                      label={`${t('Delete')} ${entry.name}`}
                      onDelete={() => {
                        remove(entry);
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="takes-row">
            <button
              type="button"
              className="transport-button"
              onClick={() => {
                fileInput.current?.click();
              }}
            >
              {t('Import take file…')}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                if (file) void importFile(file);
              }}
            />
          </div>
        </section>

        <p className="takes-status" role="status" data-error={status?.error || undefined}>
          {status?.text ?? ''}
        </p>
      </div>
    </dialog>
  );
}

/** Delete asks once more before it deletes. */
function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const { t } = useLanguage();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const id = setTimeout(() => {
      setConfirm(false);
    }, 3000);
    return () => {
      clearTimeout(id);
    };
  }, [confirm]);
  return (
    <button
      type="button"
      className="transport-button"
      data-confirm={confirm || undefined}
      aria-label={confirm ? `${t('Confirm')}: ${label}` : label}
      onClick={() => {
        if (confirm) onDelete();
        else setConfirm(true);
      }}
    >
      {t(confirm ? 'Sure?' : 'Delete')}
    </button>
  );
}

/** Says that saved takes could not be read, and that they are still there. */
function unreadableNotice(unreadable: number | 'all', pt: boolean): string {
  if (pt) {
    if (unreadable === 'all')
      return 'Não foi possível ler a lista de gravações. A lista está danificada e foi mantida neste navegador.';
    return unreadable === 1
      ? 'Não foi possível ler uma gravação. Ela pode estar danificada ou ter sido feita em uma versão mais recente do aplicativo. Ela continua salva neste navegador.'
      : `Não foi possível ler ${unreadable} gravações. Elas podem estar danificadas ou ter sido feitas em uma versão mais recente do aplicativo. Elas continuam salvas neste navegador.`;
  }
  if (unreadable === 'all') {
    return 'The saved takes in this browser could not be read: the list is damaged. It is kept, not deleted.';
  }
  return unreadable === 1
    ? '1 saved take could not be read. It may be damaged, or from a newer version of the app. It is kept in this browser, not deleted.'
    : `${unreadable} saved takes could not be read. They may be damaged, or from a newer version of the app. They are kept in this browser, not deleted.`;
}

function formatDate(iso: string, language: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
}
