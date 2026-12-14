// Chords drawn on the instrument: the key map (the 27 buttons with the key's chords labelled and a
// progression's path across them) and the chord cards (one chord's buttons, keys and notes). Used by
// the Learn library so a learner sees what to press and why the chords belong together.

import type { ReactNode } from 'react';
import { chordKeyLabel } from '../input/keymap';
import { soundingName, toButtonChord, type SoundingChord, type Spelling } from '../library/chart';
import { analyse, chordTones, keyChords, type Role } from '../library/harmony';
import { ROOTS, ROWS, ROW_LABEL, displayRoot, rowsForQuality, type Quality, type Row } from '../music/theory';
import { chordId, roleLabel, type Explain } from './explain';

export function ExplainSwitch({ mode, onChange }: { mode: Explain; onChange: (mode: Explain) => void }) {
  const options: readonly { value: Explain; label: string }[] = [
    { value: 'plain', label: 'Plain words' },
    { value: 'theory', label: 'Music theory' },
  ];
  return (
    <div className="explain-switch" role="group" aria-label="Explain in">
      <span className="explain-switch-label">Explain in</span>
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
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The row a chord is shown on when it takes more than one button: its main one. */
function mainRow(quality: Quality): Row {
  return rowsForQuality(quality)[0] ?? 'major';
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
      tension: 'V and vii°: the leading tone resolves up to the tonic',
      colour: 'modal mixture and secondary dominants',
    },
    minor: {
      home: 'i, and ♭III, its relative major, which shares two of its notes',
      away: 'iv, ♭VI and ii°: pre-dominant chords',
      tension: 'V (from harmonic minor, with a leading tone) and the subtonic ♭VII',
      colour: 'modal mixture and secondary dominants',
    },
  },
};

export function RoleLegend({ mode, minor }: { mode: Explain; minor: boolean }) {
  return (
    <dl className="role-legend">
      {ROLE_ORDER.map((role) => (
        <div key={role} data-role={role}>
          <dt>{roleLabel(role, mode)}</dt>
          <dd>{ROLE_MEANING[mode][minor ? 'minor' : 'major'][role]}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---- Key map ----------------------------------------------------------------------------------------

const LABEL_W = 58;
const TOP = 56;
const PITCH_X = 86;
const BTN_W = 54;
const BTN_H = 52;
const PITCH_Y = 74;
const STAGGER = 18;
const MAP_W = LABEL_W + 2 * STAGGER + 8 * PITCH_X + BTN_W + 6;
const MAP_H = TOP + 2 * PITCH_Y + BTN_H + 24;

const bx = (col: number, row: number) => LABEL_W + row * STAGGER + col * PITCH_X;
const by = (row: number) => TOP + row * PITCH_Y;

interface Cell {
  numeral?: string;
  name?: string;
  role?: Role;
  inKey?: boolean;
  /** A second button of a chord shown on another row. */
  part?: boolean;
  visits: number[];
  current?: boolean;
  focused?: boolean;
}

export interface KeyMapProps {
  readonly tonic: number;
  readonly minor: boolean;
  readonly spelling: Spelling;
  /** Transpose the piece is played at, which sets the column names. */
  readonly transpose: number;
  /** One chord per change, in order. */
  readonly steps: readonly SoundingChord[];
  /** Draw the path from chord to chord (progressions); songs only mark their chords. */
  readonly path: boolean;
  readonly current: number;
  readonly focus: string | null;
  /** Read I7 as home (blues) rather than as the V7 of IV. */
  readonly blues: boolean;
}

/** The 27 buttons with the key's chords labelled, and the progression drawn as a path across them. */
export function KeyMap(props: KeyMapProps) {
  const { tonic, minor, spelling, transpose, steps, path, current, focus, blues } = props;
  const cells = new Map<string, Cell>();
  const cell = (col: number, row: number) => {
    const id = `${col}:${row}`;
    let c = cells.get(id);
    if (!c) {
      c = { visits: [] };
      cells.set(id, c);
    }
    return c;
  };
  const place = (chord: SoundingChord) => {
    const buttons = toButtonChord(chord, transpose);
    if (!buttons) return null;
    return {
      col: ROOTS.indexOf(buttons.root),
      rows: rowsForQuality(chord.quality).map((r) => ROWS.indexOf(r)),
    };
  };
  const label = (chord: SoundingChord, extra: Partial<Cell> = {}) => {
    const at = place(chord);
    if (!at) return null;
    const a = analyse(chord, tonic, minor, blues);
    const main = ROWS.indexOf(mainRow(chord.quality));
    for (const row of at.rows) {
      const c = cell(at.col, row);
      if (row === main)
        Object.assign(c, {
          numeral: a.numeral,
          name: soundingName(chord, spelling),
          role: a.role,
          inKey: a.inKey,
          part: false,
        });
      else if (!c.numeral) Object.assign(c, { role: a.role, part: true });
      Object.assign(c, extra);
    }
    return { col: at.col, row: main };
  };

  // The key's own chords, plus the dominant 7th.
  for (const k of keyChords(minor)) {
    if (k.family === 'diminished') continue;
    label({ pitchClass: tonic + k.offset, quality: k.family === 'major' ? 'major' : 'minor' });
  }
  label({ pitchClass: tonic + 7, quality: 'seventh' });

  const stops = steps.map((chord, i) => {
    const at = label(chord);
    if (at && path) cell(at.col, at.row).visits.push(i + 1);
    return at;
  });
  const now = steps[current];
  if (now) label(now, { current: true });
  for (const chord of steps) if (chordId(chord) === focus) label(chord, { focused: true });

  const edges: { id: string; from: Spot; to: Spot; closing: boolean }[] = [];
  let currentEdge = '';
  if (path && stops.length > 1) {
    const seen = new Set<string>();
    stops.forEach((from, i) => {
      const closing = i === stops.length - 1;
      const to = stops[closing ? 0 : i + 1];
      if (!from || !to || (from.col === to.col && from.row === to.row)) return;
      const id = `${from.col}:${from.row}>${to.col}:${to.row}`;
      // The step just taken, into the chord to play now.
      if ((closing ? 0 : i + 1) === current) currentEdge = id;
      if (seen.has(id)) return;
      seen.add(id);
      edges.push({ id, from, to, closing });
    });
  }
  // A path must never seem to pass through a chord that is not one of its two ends.
  const chips = [...cells.entries()]
    .filter(([, c]) => c.numeral !== undefined || c.part === true)
    .map(([id]) => {
      const [col = 0, row = 0] = id.split(':').map(Number);
      return { col, row };
    });

  const description = path
    ? `Path on the buttons: ${steps.map((c) => `${analyse(c, tonic, minor, blues).numeral} (${soundingName(c, spelling)})`).join(', then ')}.`
    : `Chords of the song on the buttons: ${[...new Set(steps.map((c) => soundingName(c, spelling)))].join(', ')}.`;

  // Plain buttons, then the path, then the chords on top: a path runs under the chords it passes.
  const buttonLayer = (labelled: boolean) =>
    ROWS.map((row, r) =>
      ROOTS.map((root, col) => {
        const c = cells.get(`${col}:${r}`);
        if (Boolean(c?.numeral || c?.part) !== labelled) return null;
        const x = bx(col, r);
        const y = by(r);
        return (
          <g
            key={`${root}:${row}`}
            className="key-map-button"
            data-role={c?.role}
            data-labelled={c?.numeral ? true : undefined}
            data-part={c?.part || undefined}
            data-outside={c?.numeral && !c.inKey ? true : undefined}
            data-current={c?.current || undefined}
            data-focused={c?.focused || undefined}
          >
            <rect className="key-map-shadow" x={x} y={y + 2} width={BTN_W} height={BTN_H} rx={9} />
            <rect className="key-map-face" x={x} y={y} width={BTN_W} height={BTN_H} rx={9} />
            {c?.numeral && (
              <>
                <text className="key-map-numeral" x={x + BTN_W / 2} y={y + 30}>
                  {c.numeral}
                </text>
                <text className="key-map-name" x={x + BTN_W / 2} y={y + 45}>
                  {c.name}
                </text>
              </>
            )}
            {c?.part && (
              <text className="key-map-name" x={x + BTN_W / 2} y={y + 34}>
                +
              </text>
            )}
            {labelled ? (
              <g className="key-map-keycap">
                <rect x={x + BTN_W - 17} y={y + 4} width={13} height={13} rx={3} />
                <text x={x + BTN_W - 10.5} y={y + 14}>
                  {chordKeyLabel({ root, row })}
                </text>
              </g>
            ) : (
              <text className="key-map-key" x={x + BTN_W - 10.5} y={y + 14}>
                {chordKeyLabel({ root, row })}
              </text>
            )}
          </g>
        );
      }),
    );

  return (
    <svg className="key-map" viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label={description}>
      <defs>
        <marker
          id="key-map-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" className="key-map-arrowhead" />
        </marker>
        <marker
          id="key-map-arrow-now"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" className="key-map-arrowhead-now" />
        </marker>
      </defs>
      {ROOTS.map((root, col) => (
        <text key={root} className="key-map-column" x={bx(col, 0) + BTN_W / 2} y={14}>
          {displayRoot(root, transpose)}
        </text>
      ))}
      {ROWS.map((row, r) => (
        <text key={row} className="key-map-row" x={LABEL_W - 10 + r * STAGGER} y={by(r) + BTN_H / 2 + 4}>
          {ROW_LABEL[row]}
        </text>
      ))}
      {buttonLayer(false)}
      {edges.map(({ id, from, to, closing }) => {
        const now = id === currentEdge;
        // Keyed by the step, so the step just taken draws itself in each time.
        return (
          <Edge
            key={now ? `${id}@${current}` : id}
            from={from}
            to={to}
            closing={closing}
            now={now}
            obstacles={chips.filter((c) => !same(c, from) && !same(c, to))}
          />
        );
      })}
      {buttonLayer(true)}
      {[...cells.entries()].map(([id, c]) => {
        if (c.visits.length === 0) return null;
        const [col = 0, row = 0] = id.split(':').map(Number);
        const text = c.visits.join(' · ');
        const w = 12 + text.length * 6.4;
        const x = bx(col, row) + BTN_W / 2 - w / 2;
        const y = by(row) - 17;
        return (
          <g key={`visits-${id}`} className="key-map-visits" data-current={c.current || undefined}>
            <rect x={x} y={y} width={w} height={17} rx={8.5} />
            <text x={x + w / 2} y={y + 12.5}>
              {text}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface Spot {
  readonly col: number;
  readonly row: number;
}

function same(a: Spot, b: Spot): boolean {
  return a.col === b.col && a.row === b.row;
}

function centre(spot: Spot): readonly [number, number] {
  return [bx(spot.col, spot.row) + BTN_W / 2, by(spot.row) + BTN_H / 2];
}

/**
 * How many of the chips a quadratic curve from a to b through control c runs under, counting the
 * column names along the top and the bottom edge of the map as one more thing to keep clear of.
 */
function hits(
  a: readonly [number, number],
  c: readonly [number, number],
  b: readonly [number, number],
  chips: readonly Spot[],
): number {
  let count = 0;
  for (let i = 1; i < 24; i++) {
    const t = i / 24;
    const u = 1 - t;
    const y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1];
    if (y < 24 || y > MAP_H - 22) {
      count++;
      break;
    }
  }
  for (const chip of chips) {
    const x0 = bx(chip.col, chip.row) - 6;
    const y0 = by(chip.row) - 6;
    for (let i = 1; i < 24; i++) {
      const t = i / 24;
      const u = 1 - t;
      const x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0];
      const y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1];
      if (x > x0 && x < x0 + BTN_W + 12 && y > y0 && y < y0 + BTN_H + 12) {
        count++;
        break;
      }
    }
  }
  return count;
}

/**
 * The curve from one chord to the next. It bends to the left of travel, so a return trip runs
 * apart and a step to a neighbour runs through the gap between the buttons; when that would pass
 * under another chord it bends further, either way, until it runs clear.
 */
function routeEdge(from: Spot, to: Spot, obstacles: readonly Spot[]): string {
  const a = centre(from);
  const b = centre(to);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const base = Math.min(34, Math.max(9, length * 0.14));
  const control = (bend: number) => [(a[0] + b[0]) / 2 + uy * bend, (a[1] + b[1]) / 2 - ux * bend] as const;
  const bends = [base, ...[1.8, 2.6, 3.6, 4.8].flatMap((k) => [base * k, -base * k]), -base];
  let best = control(base);
  let fewest = Infinity;
  for (const bend of bends) {
    const c = control(bend);
    const n = hits(a, c, b, obstacles);
    if (n < fewest) {
      fewest = n;
      best = c;
    }
    if (n === 0) break;
  }
  // Start and end at the button edges, along the curve.
  const [cx, cy] = best;
  const edge = ([px, py]: readonly [number, number]) => {
    const tx = cx - px;
    const ty = cy - py;
    const t = Math.hypot(tx, ty);
    const vx = tx / t;
    const vy = ty / t;
    const reach = Math.min(Math.abs(BTN_W / 2 / (vx || 1e-9)), Math.abs(BTN_H / 2 / (vy || 1e-9))) + 3;
    return [px + vx * reach, py + vy * reach] as const;
  };
  const [sx, sy] = edge(a);
  const [ex, ey] = edge(b);
  return `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

function Edge(props: { from: Spot; to: Spot; closing: boolean; now: boolean; obstacles: readonly Spot[] }) {
  const { from, to, closing, now, obstacles } = props;
  const d = routeEdge(from, to, obstacles);
  return (
    <g className="key-map-edge" data-closing={closing || undefined} data-now={now || undefined}>
      <path d={d} className="key-map-edge-halo" />
      <path d={d} pathLength={1} markerEnd={now ? 'url(#key-map-arrow-now)' : 'url(#key-map-arrow)'} />
    </g>
  );
}

// ---- Chord card -------------------------------------------------------------------------------------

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
}: {
  pressed: { col: number; rows: readonly number[] } | null;
  transpose: number;
}) {
  return (
    <svg className="mini-buttons" viewBox={`0 0 ${MINI_SVG_W} ${MINI_SVG_H}`} aria-hidden="true">
      {pressed && (
        <text className="mini-column" x={pressed.col * MINI_PITCH + MINI_W / 2 + 1} y={MINI_TOP - 3}>
          {displayRoot(ROOTS[pressed.col] ?? 'C', transpose)}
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
      aria-label={`${a.numeral}, ${name}: ${roleLabel(a.role, mode)}. Press ${keys.join(' and ')}. Notes ${tones.map((t) => t.name).join(' ')}.`}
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
        <span className="chord-card-role">{roleLabel(a.role, mode)}</span>
      </span>
      {mode === 'theory' && <span className="chord-card-degree">{a.degree}</span>}
      <MiniButtons pressed={pressed} transpose={transpose} />
      <span className="chord-card-press">
        {keys.length > 1 ? 'Hold' : 'Press'}{' '}
        {keys.map((k, i) => (
          <span key={k}>
            {i > 0 && ' + '}
            <kbd>{k}</kbd>
          </span>
        ))}
        {buttons && keys.length > 1 && (
          <span className="chord-card-rows"> ({rows.map((r) => ROW_LABEL[r]).join(' + ')})</span>
        )}
      </span>
      <span className="chord-card-notes">
        {tones.map((t) => (
          <span key={t.interval} className="chord-tone">
            <b>{t.name}</b>
            <small>{mode === 'plain' ? t.plain : t.interval}</small>
          </span>
        ))}
      </span>
    </button>
  );
}
