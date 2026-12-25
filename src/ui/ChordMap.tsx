// The Learn library's explanation pieces: the plain words / music theory switch, the legend of chord
// roles, and the chord cards (one chord's buttons, keys and notes). The chords themselves are drawn on
// the real instrument (see ChordButtons and Strumplate).

import type { ReactNode } from 'react';
import { useLanguage } from './language';
import { chordKeyLabel } from '../input/keymap';
import { columnName, soundingName, toButtonChord, type SoundingChord, type Spelling } from '../library/chart';
import { analyse, chordTones, type Role } from '../library/harmony';
import { ROOTS, ROWS, ROW_LABEL, rowsForQuality } from '../music/theory';
import { roleLabel, type Explain } from './explain';

export function ExplainSwitch({ mode, onChange }: { mode: Explain; onChange: (mode: Explain) => void }) {
  const { t } = useLanguage();
  const options: readonly { value: Explain; label: string }[] = [
    { value: 'plain', label: 'Plain words' },
    { value: 'theory', label: 'Music theory' },
  ];
  return (
    <div className="explain-switch" role="group" aria-label={t('Explain in')}>
      <span className="explain-switch-label">{t('Explain in')}</span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={mode === o.value}
          onClick={(e) => {
            onChange(o.value);
            // Give the keys back to the instrument.
            e.currentTarget.blur();
          }}
        >
          {t(o.label)}
        </button>
      ))}
    </div>
  );
}

const ROLE_ORDER: readonly Role[] = ['home', 'away', 'tension', 'colour'];

type Meanings = Readonly<Record<Role, string>>;

/** What each role means, in plain words or theory terms, for a major or a minor key. */
const ROLE_MEANING: Readonly<Record<Explain, { major: Meanings; minor: Meanings }>> = {
  plain: {
    major: {
      home: 'where the music rests: I, and the minor chords that share its notes',
      away: 'moves away from home and sets up the tension',
      tension: 'leans hard back toward home',
      colour: 'borrowed from outside the key for a twist',
    },
    minor: {
      home: 'where the music rests: i, and ♭III, the major chord that shares its notes',
      away: 'moves away from home and sets up the tension',
      tension: 'leans back toward home, hardest from the major V',
      colour: 'borrowed from outside the key for a twist',
    },
  },
  theory: {
    major: {
      home: 'I, and iii / vi, which share two of its notes',
      away: 'IV and ii: pre-dominant chords',
      tension: 'V: its leading tone resolves up to the tonic',
      colour: 'modal mixture and secondary dominants',
    },
    minor: {
      home: 'i, and ♭III, its relative major, which shares two of its notes',
      away: 'iv and ♭VI: pre-dominant chords',
      tension: 'V (from harmonic minor, with a leading tone) and the subtonic ♭VII',
      colour: 'modal mixture and secondary dominants',
    },
  },
};

export function RoleLegend({ mode, minor }: { mode: Explain; minor: boolean }) {
  const { t } = useLanguage();
  return (
    <dl className="role-legend">
      {ROLE_ORDER.map((role) => (
        <div key={role} data-role={role}>
          <dt>{t(roleLabel(role, mode))}</dt>
          <dd>{t(ROLE_MEANING[mode][minor ? 'minor' : 'major'][role])}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---- Chord cards ------------------------------------------------------------------------------------

const MINI_PITCH = 21;
const MINI_W = 18;
const MINI_H = 14;
const MINI_ROW = 17;
const MINI_STAGGER = 5;
const MINI_TOP = 13;
const MINI_SVG_W = 2 * MINI_STAGGER + 8 * MINI_PITCH + MINI_W + 2;
const MINI_SVG_H = MINI_TOP + 2 * MINI_ROW + MINI_H + 2;

/** The 27 buttons in miniature with the ones to press filled in. */
function MiniButtons({
  pressed,
  transpose,
  spelling,
}: {
  pressed: { col: number; rows: readonly number[] } | null;
  transpose: number;
  spelling: Spelling;
}) {
  return (
    <svg className="mini-buttons" viewBox={`0 0 ${MINI_SVG_W} ${MINI_SVG_H}`} aria-hidden="true">
      {pressed && (
        <text className="mini-column" x={pressed.col * MINI_PITCH + MINI_W / 2 + 1} y={MINI_TOP - 3}>
          {columnName(ROOTS[pressed.col] ?? 'C', transpose, spelling)}
        </text>
      )}
      {ROWS.map((row, r) =>
        ROOTS.map((root, col) => {
          const on = pressed?.col === col && pressed.rows.includes(r);
          const x = 1 + r * MINI_STAGGER + col * MINI_PITCH;
          const y = MINI_TOP + r * MINI_ROW;
          return (
            <g key={`${root}:${row}`} className="mini-button" data-on={on || undefined}>
              <rect x={x} y={y} width={MINI_W} height={MINI_H} rx={3.5} />
              {on && (
                <text x={x + MINI_W / 2} y={y + 10.5}>
                  {chordKeyLabel({ root, row })}
                </text>
              )}
            </g>
          );
        }),
      )}
    </svg>
  );
}

export interface ChordCardProps {
  readonly chord: SoundingChord;
  readonly tonic: number;
  readonly minor: boolean;
  readonly spelling: Spelling;
  readonly transpose: number;
  readonly mode: Explain;
  readonly blues: boolean;
  readonly current: boolean;
  readonly onSelect: () => void;
  readonly onFocusChange: (focused: boolean) => void;
}

/** One chord: its numeral and role, the buttons and keys that play it, and its notes. */
export function ChordCard(props: ChordCardProps): ReactNode {
  const { chord, tonic, minor, spelling, transpose, mode, blues, current, onSelect, onFocusChange } = props;
  const { t } = useLanguage();
  const a = analyse(chord, tonic, minor, blues);
  const buttons = toButtonChord(chord, transpose);
  const rows = rowsForQuality(chord.quality);
  const pressed = buttons
    ? { col: ROOTS.indexOf(buttons.root), rows: rows.map((r) => ROWS.indexOf(r)) }
    : null;
  const keys = buttons ? rows.map((row) => chordKeyLabel({ root: buttons.root, row })) : [];
  const name = soundingName(chord, spelling);
  const tones = chordTones(chord, spelling);
  return (
    <button
      type="button"
      className="chord-card"
      data-role={a.role}
      data-current={current || undefined}
      aria-current={current ? 'step' : undefined}
      aria-label={`${a.numeral}, ${name}: ${t(roleLabel(a.role, mode))}. ${t('Press')} ${keys.join(t(' and '))}. ${t('Notes')} ${tones.map((tone) => tone.name).join(' ')}.`}
      onClick={(e) => {
        onSelect();
        e.currentTarget.blur();
      }}
      onMouseEnter={() => {
        onFocusChange(true);
      }}
      onMouseLeave={() => {
        onFocusChange(false);
      }}
      onFocus={() => {
        onFocusChange(true);
      }}
      onBlur={() => {
        onFocusChange(false);
      }}
    >
      <span className="chord-card-head">
        <span className="chord-card-numeral">{a.numeral}</span>
        <span className="chord-card-name">{name}</span>
        <span className="chord-card-role">{t(roleLabel(a.role, mode))}</span>
      </span>
      <span className="chord-card-go" aria-hidden="true">
        {t(current ? 'Next on the instrument' : 'Play next ↑')}
      </span>
      {mode === 'theory' && <span className="chord-card-degree">{t(a.degree)}</span>}
      <MiniButtons pressed={pressed} transpose={transpose} spelling={spelling} />
      <span className="chord-card-press">
        {t(keys.length > 1 ? 'Hold' : 'Press')}{' '}
        {keys.map((k, i) => (
          <span key={k}>
            {i > 0 && ' + '}
            <kbd>{k}</kbd>
          </span>
        ))}
        {buttons && keys.length > 1 && (
          <span className="chord-card-rows"> ({rows.map((r) => t(ROW_LABEL[r])).join(' + ')})</span>
        )}
      </span>
      <span className="chord-card-notes">
        {tones.map((tone) => (
          <span key={tone.interval} className="chord-tone">
            <b>{tone.name}</b>
            <small>{t(mode === 'plain' ? tone.plain : tone.interval)}</small>
          </span>
        ))}
      </span>
    </button>
  );
}
