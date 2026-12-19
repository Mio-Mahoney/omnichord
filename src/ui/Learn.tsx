// The learning library: freestyle basics, chord progressions and songs, shown under the instrument,
// and the practice bar above it that shows which chord to play next.

import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RHYTHMS } from '../audio/rhythm';
import { chordKeyLabel } from '../input/keymap';
import {
  columnName,
  keySpelling,
  soundingEquals,
  soundingName,
  type SoundingChord,
  type Spelling,
} from '../library/chart';
import { explainInKey } from '../library/explanation';
import { analyse, isBlues, type Role } from '../library/harmony';
import {
  PROGRESSIONS,
  SONGS,
  findProgression,
  findSong,
  songsUsing,
  type Feel,
  type Song,
} from '../library/library';
import { learnHref, pieceHref, type LearnRoute, type LearnTab } from '../library/route';
import { ROW_LABEL, formatTranspose, rowsForQuality, type Chord } from '../music/theory';
import { ChordCard, ExplainSwitch, RoleLegend } from './ChordMap';
import { chordId, type Explain } from './explain';
import { showInstrument } from './showInstrument';
import { useInstrumentState, useServices } from './context';
import { NeighboursButton } from './NeighboursDialog';
import type { Practice } from './usePractice';

/** "R" for C major, "R+V" for C major 7th: the keys that play a chord's buttons. */
function chordKeys(chord: Chord): string {
  return rowsForQuality(chord.quality)
    .map((row) => chordKeyLabel({ root: chord.root, row }))
    .join('+');
}

/** "C column: Major + 7th", for screen readers and tooltips. */
function buttonsLabel(chord: Chord, transpose: number, spelling: Spelling): string {
  const rows = rowsForQuality(chord.quality).map((row) => ROW_LABEL[row]);
  return `${columnName(chord.root, transpose, spelling)} column, ${rows.join(' + ')} (keys ${chordKeys(chord)})`;
}

function keyLabel(tonic: number, minor: boolean): string {
  const name = soundingName({ pitchClass: tonic, quality: 'major' }, keySpelling(tonic, minor));
  return `${name}${minor ? ' minor' : ' major'}`;
}

function feelLabel(feel: Feel): string {
  const rhythm = RHYTHMS.find((r) => r.id === feel.rhythm);
  return `${rhythm?.name ?? feel.rhythm}, ${feel.tempo} bpm`;
}

// ---- Practice bar ---------------------------------------------------------------------------------

/** Above the instrument while a piece is open: the chord to play next and how to play it. */
export function PracticeBar({
  practice,
  closeHref,
  onPreview,
}: {
  practice: Practice;
  closeHref: string;
  /** Shows a step's chord on the instrument while it is pointed at. */
  onPreview: (chord: SoundingChord | null) => void;
}) {
  const { settings } = useInstrumentState();
  const { piece, steps, index } = practice;
  const next = steps[index];
  const after = steps[(index + 1) % steps.length];
  const nextButtons = next && practice.buttonsFor(next.chord);
  const afterButtons = after && practice.buttonsFor(after.chord);
  // A progression's steps stay in view while playing; a song's are too many for the bar.
  const chords = steps.map((s) => s.chord);
  const blues = isBlues(chords, piece.tonic);
  const strip = piece.kind === 'progression' && practice.inTune && steps.length <= 12;

  return (
    <section className="practice-bar" aria-label="Practice" tabIndex={-1}>
      <div className="practice-title">
        <b>{piece.title}</b>
        <span>{keyLabel(piece.tonic, piece.minor)}</span>
      </div>
      {practice.inTune ? (
        <div className="practice-next" aria-live="polite">
          <span className="practice-label">Play</span>
          <span className="practice-chord" data-testid="practice-next">
            {next ? soundingName(next.chord, piece.spelling) : ''}
          </span>
          {nextButtons && (
            <span
              className="practice-keys"
              title={buttonsLabel(nextButtons, settings.transpose, piece.spelling)}
            >
              <kbd>{chordKeys(nextButtons)}</kbd>
            </span>
          )}
          {steps.length > 1 && after && (
            <span className="practice-after">
              then {soundingName(after.chord, piece.spelling)}
              {afterButtons && <kbd>{chordKeys(afterButtons)}</kbd>}
            </span>
          )}
        </div>
      ) : (
        <div className="practice-next">
          <span>This key needs transpose {formatTranspose(practice.fit ?? 0)} to sit on the buttons.</span>
          <button type="button" className="practice-button" onClick={practice.tune}>
            Set transpose {formatTranspose(practice.fit ?? 0)}
          </button>
        </div>
      )}
      {strip && (
        <ol className="practice-steps" aria-label="Steps">
          {chords.map((chord, i) => {
            const { numeral, role } = analyse(chord, piece.tonic, piece.minor, blues);
            return (
              <li key={i}>
                <button
                  type="button"
                  data-role={role}
                  data-current={i === index || undefined}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={`Step ${i + 1}: ${numeral}, ${soundingName(chord, piece.spelling)}`}
                  onClick={(e) => {
                    onPreview(null);
                    practice.goTo(i);
                    e.currentTarget.blur();
                  }}
                  onMouseEnter={() => {
                    onPreview(chord);
                  }}
                  onMouseLeave={() => {
                    onPreview(null);
                  }}
                  onFocus={() => {
                    onPreview(chord);
                  }}
                  onBlur={() => {
                    onPreview(null);
                  }}
                >
                  <small>{i + 1}</small>
                  {numeral}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div className="practice-nav">
        <span className="practice-count">
          {index + 1} / {steps.length}
        </span>
        <button
          type="button"
          className="practice-button"
          aria-label="Previous chord"
          onClick={() => {
            practice.goTo(index - 1);
          }}
        >
          ‹
        </button>
        <button
          type="button"
          className="practice-button"
          aria-label="Next chord"
          onClick={() => {
            practice.goTo(index + 1);
          }}
        >
          ›
        </button>
        <button
          type="button"
          className="practice-button"
          onClick={() => {
            practice.goTo(0);
          }}
        >
          Restart
        </button>
        <a className="practice-close" href={closeHref} aria-label="Close this piece">
          ×
        </a>
      </div>
    </section>
  );
}

// ---- Library ---------------------------------------------------------------------------------------

const TABS: readonly { tab: LearnTab; label: string }[] = [
  { tab: 'basics', label: 'Freestyle basics' },
  { tab: 'progressions', label: 'Progressions' },
  { tab: 'songs', label: 'Songs' },
];

export interface LibraryProps {
  readonly route: LearnRoute;
  readonly practice: Practice | null;
  readonly explain: Explain;
  readonly onExplainChange: (mode: Explain) => void;
  /** Shows a chord on the instrument without playing it, or stops showing one. */
  readonly onPreview: (chord: SoundingChord | null) => void;
}

export function Library({ route, practice, explain, onExplainChange, onPreview }: LibraryProps) {
  return (
    <section className="library" aria-label="Learn">
      <header className="library-header">
        <h2 tabIndex={-1}>Learn to play</h2>
        <nav className="library-tabs" aria-label="Library sections">
          {TABS.map(({ tab, label }) => (
            <a key={tab} href={learnHref(tab)} aria-current={route.tab === tab ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <a className="library-close" href="#/">
          Close
        </a>
      </header>
      {route.tab === 'basics' && <Basics />}
      {route.tab !== 'basics' &&
        (practice ? (
          <PieceDetail
            practice={practice}
            mode={explain}
            onModeChange={onExplainChange}
            onPreview={onPreview}
          />
        ) : route.piece ? (
          <p>
            That {route.piece.kind} is not in the library. <a href={learnHref(route.tab)}>See them all</a>.
          </p>
        ) : route.tab === 'progressions' ? (
          <ProgressionList />
        ) : (
          <SongList />
        ))}
    </section>
  );
}

function Basics() {
  return (
    <div className="library-body library-basics">
      <p>
        Freestyling on the omnichord is easier than on most instruments: you choose a chord with one finger
        and the strumplate only ever plays notes of that chord, so whatever you strum fits. These steps take
        you from your first chord loop to improvising over it.
      </p>
      <ol>
        <li>
          <b>Pick a progression.</b> Open one under{' '}
          <a href={learnHref('progressions', 'pop')}>Progressions</a>, I-V-vi-IV is a good start. The buttons
          to press next glow, and the bar above the instrument shows the chord and its keys. Play each chord
          and the guide moves on.
        </li>
        <li>
          <b>Strum.</b> Drag across the strumplate or slide along <kbd>1</kbd> to <kbd>=</kbd>. Try one strum
          per chord, then two, then pick out single notes. Nothing is wrong: you only choose rhythm and
          register.
        </li>
        <li>
          <b>Add a beat.</b> Each piece suggests a rhythm and tempo. With <b>Sync start</b> on, the rhythm
          starts with your first chord, and <b>Auto bass</b> plays a bass line that follows you.
        </li>
        <li>
          <b>Loop yourself.</b> With the rhythm running, press <b>Rec</b> (<kbd>Enter</kbd>), play the
          progression once and press Rec again. The loop now plays your chords, so both hands are free for the
          strumplate. Press it once more to <b>Dub</b> a layer of notes on top.
        </li>
        <li>
          <b>Know the neighbours.</b> The columns are in fifths, so in any major key the I, IV and V chords
          are three neighbouring major buttons with I in the middle, and the key&apos;s ii, vi and iii minor
          chords are the three minor buttons that start three columns right of IV. Those six chords cover most
          songs in that key. <NeighboursButton />
        </li>
        <li>
          <b>Add colour.</b> Swap a major chord for the 7th button to pull toward the next chord. Hold major +
          7th for a dreamy major 7th or minor + 7th for a mellow minor 7th. Swap a chord for its relative
          minor (three columns right, one row down) for a sadder turn.
        </li>
        <li>
          <b>Shape the sound.</b> On a trackpad, two-finger scroll up for vibrato on long chords and sideways
          for tone. Turn Memory off and tap chords for a choppy, rhythmic part.
        </li>
        <li>
          <b>Change key.</b> Every progression and song has a key menu. The library sets <b>Transpose</b> so
          the chords sit on the nine columns, and the column names show the keys you hear.
        </li>
      </ol>
      <p>
        Then try a <a href={learnHref('songs')}>song</a>: the public-domain ones have their words, and the
        others have chord charts to play along to a recording.
      </p>
    </div>
  );
}

function ProgressionList() {
  return (
    <ul className="library-body library-list">
      {PROGRESSIONS.map((p) => (
        <li key={p.id}>
          <a href={pieceHref('progression', p.id)}>
            <b>{p.name}</b>
            <span>{p.nickname}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function matches(song: Song, query: string): boolean {
  const q = query.trim().toLowerCase();
  return q === '' || `${song.title} ${song.artist}`.toLowerCase().includes(q);
}

function SongList() {
  const [query, setQuery] = useState('');
  const found = SONGS.filter((s) => matches(s, query));
  const groups: readonly { title: string; songs: Song[] }[] = [
    { title: 'Public domain, with words', songs: found.filter((s) => s.rights === 'public-domain') },
    { title: 'Chord charts', songs: found.filter((s) => s.rights !== 'public-domain') },
  ];
  return (
    <div className="library-body">
      <label className="library-search">
        Find a song
        <input
          type="search"
          value={query}
          placeholder="Title or artist"
          onChange={(e) => {
            setQuery(e.target.value);
          }}
        />
      </label>
      {groups.map(
        (group) =>
          group.songs.length > 0 && (
            <section key={group.title}>
              <h3>{group.title}</h3>
              <ul className="library-list">
                {group.songs.map((s) => (
                  <li key={s.id}>
                    <a href={pieceHref('song', s.id)}>
                      <b>{s.title}</b>
                      <span>{s.artist}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {found.length === 0 && <p>No song matches “{query}”.</p>}
      <p className="library-fine">
        Charts are simplified to the omnichord&apos;s chords: sus, add9 and slash chords become plain chords.
        Words are shown only for songs in the public domain; for the others, learn the tune from a recording.
      </p>
    </div>
  );
}

function PieceDetail({
  practice,
  mode,
  onModeChange,
  onPreview,
}: {
  practice: Practice;
  mode: Explain;
  onModeChange: (mode: Explain) => void;
  onPreview: (chord: SoundingChord | null) => void;
}) {
  const { instrument } = useServices();
  const { settings } = useInstrumentState();
  // The chord being looked at, so leaving one card for another does not clear the newer preview.
  const previewing = useRef<string | null>(null);
  const { piece, steps, index } = practice;
  const progression = piece.kind === 'progression' ? findProgression(piece.id) : undefined;
  const song = piece.kind === 'song' ? findSong(piece.id) : undefined;
  const baseTonic = (piece.tonic - piece.shift + 12) % 12;
  const backTab: LearnTab = piece.kind === 'progression' ? 'progressions' : 'songs';
  const rhythmIndex = RHYTHMS.findIndex((r) => r.id === piece.feel.rhythm);
  const feelSet = settings.rhythmIndex === rhythmIndex && settings.tempo === piece.feel.tempo;
  const transpose = practice.fit ?? settings.transpose;
  // Notes and chords named in the copy follow the chosen key.
  const inKey = (text: string) => explainInKey(text, piece);

  // Index of the first chart token of every line, and the guide step each token belongs to.
  const lineStarts: number[][] = [];
  let tokens = 0;
  for (const section of piece.sections) {
    lineStarts.push(
      section.lines.map((line) => {
        const start = tokens;
        tokens += line.steps.length;
        return start;
      }),
    );
  }
  const stepOfToken = (t: number) => {
    let s = 0;
    while (s + 1 < steps.length && (steps[s + 1]?.firstToken ?? Infinity) <= t) s++;
    return s;
  };
  const songs = progression ? songsUsing(progression.id) : [];
  const songProgression = song?.progression ? findProgression(song.progression) : undefined;

  // Each chord once, in the order it first comes, with the step it first comes at.
  const unique: { chord: SoundingChord; step: number }[] = [];
  steps.forEach((s, i) => {
    if (!unique.some((u) => soundingEquals(u.chord, s.chord))) unique.push({ chord: s.chord, step: i });
  });
  const currentChord = steps[index]?.chord;
  const blues = isBlues(
    steps.map((s) => s.chord),
    piece.tonic,
  );
  // Cards (and a progression's chips when each is one chord) share columns, so a step sits over its card.
  const columns = {
    '--cols': Math.min(unique.length, 4),
    '--cols-narrow': unique.length === 4 ? 2 : Math.min(unique.length, 3),
  } as CSSProperties;
  const focusProps = (chord: SoundingChord) => (focused: boolean) => {
    if (focused) {
      previewing.current = chordId(chord);
      onPreview(chord);
    } else if (previewing.current === chordId(chord)) {
      previewing.current = null;
      onPreview(null);
    }
  };
  // Choosing a chord makes it the next one and brings the instrument, where it glows, into view.
  const choose = (step: number) => {
    previewing.current = null;
    onPreview(null);
    practice.goTo(step);
    showInstrument();
  };

  return (
    <article className="library-body piece">
      <a className="piece-back" href={learnHref(backTab)}>
        ← All {backTab}
      </a>
      <h3>
        {piece.title} <small>{piece.subtitle}</small>
      </h3>
      {progression && <p className="piece-summary">{inKey(progression.summary)}</p>}
      {song?.note && <p className="library-fine">{inKey(song.note)}</p>}
      {songProgression && (
        <p>
          Built on <a href={pieceHref('progression', songProgression.id)}>{songProgression.name}</a> (
          {songProgression.nickname}).
        </p>
      )}

      <div className="piece-settings">
        <label>
          Key{' '}
          <select
            value={piece.tonic}
            onChange={(e) => {
              practice.setShift((Number(e.target.value) - baseTonic + 12) % 12);
              // Give the keys back to the instrument.
              e.target.blur();
            }}
          >
            {Array.from({ length: 12 }, (_, pc) => (
              <option key={pc} value={pc}>
                {keyLabel(pc, piece.minor)}
                {pc === baseTonic ? (piece.kind === 'song' ? ' (chart)' : ' (default)') : ''}
              </option>
            ))}
          </select>
        </label>
        <span className="piece-transpose">Transpose {formatTranspose(practice.fit ?? 0)}</span>
        <button
          type="button"
          className="practice-button"
          disabled={feelSet || rhythmIndex < 0}
          onClick={() => {
            instrument.selectRhythm(rhythmIndex);
            instrument.setTempo(piece.feel.tempo);
          }}
        >
          {feelSet ? `Rhythm: ${feelLabel(piece.feel)}` : `Use ${feelLabel(piece.feel)}`}
        </button>
        <ExplainSwitch mode={mode} onChange={onModeChange} />
      </div>

      <section className="harmony" aria-label="Why it works">
        <div className="harmony-why">
          <h4>{progression ? 'Why it works' : 'Reading the buttons'}</h4>
          {progression ? (
            <p>{inKey(mode === 'plain' ? progression.why.plain : progression.why.theory)}</p>
          ) : (
            <p>
              The buttons this song uses are marked on the instrument with their Roman numerals in{' '}
              {keyLabel(piece.tonic, piece.minor)}, coloured by the job each chord does. It uses{' '}
              {unique.length} chord{unique.length === 1 ? '' : 's'}
              {songProgression ? ` and follows ${songProgression.name}` : ''}.
            </p>
          )}
          <RoleLegend mode={mode} minor={piece.minor} />
        </div>
      </section>

      <h4>{piece.kind === 'progression' ? 'The progression' : 'Chart'}</h4>
      {piece.sections.map((section, sectionIndex) => (
        <section key={section.name} className="chart-section">
          {piece.sections.length > 1 || piece.kind === 'song' ? <h5>{section.name}</h5> : null}
          {section.lines.map((line, lineIndex) => (
            <div key={lineIndex} className="chart-line">
              <div
                className="chart-bars"
                data-grid={
                  piece.kind === 'progression' &&
                  line.steps.length === unique.length &&
                  line.steps.every((step) => step.bars === 1)
                    ? true
                    : undefined
                }
                style={columns}
              >
                {line.steps.map((step, i) => {
                  const s = stepOfToken((lineStarts[sectionIndex]?.[lineIndex] ?? 0) + i);
                  const buttons = practice.buttonsFor(step.chord);
                  const a = analyse(step.chord, piece.tonic, piece.minor, blues);
                  return (
                    <ChartChip
                      key={i}
                      numeral={a.numeral}
                      role={a.role}
                      name={soundingName(step.chord, piece.spelling)}
                      bars={step.bars}
                      keys={buttons ? chordKeys(buttons) : ''}
                      current={s === index}
                      onClick={() => {
                        choose(s);
                      }}
                      onFocusChange={focusProps(step.chord)}
                    />
                  );
                })}
              </div>
              {line.lyric && <p className="chart-lyric">{line.lyric}</p>}
            </div>
          ))}
        </section>
      ))}

      <h4>How to play {unique.length === 1 ? 'the chord' : `the ${unique.length} chords`}</h4>
      <div className="chord-cards" style={columns}>
        {unique.map(({ chord, step }) => (
          <ChordCard
            key={chordId(chord)}
            chord={chord}
            tonic={piece.tonic}
            minor={piece.minor}
            spelling={piece.spelling}
            transpose={transpose}
            mode={mode}
            blues={blues}
            current={currentChord !== undefined && soundingEquals(currentChord, chord)}
            onSelect={() => {
              choose(step);
            }}
            onFocusChange={focusProps(chord)}
          />
        ))}
      </div>

      {progression && (
        <>
          <h4>Freestyle ideas</h4>
          <ul>
            {progression.tips.map((tip) => (
              <li key={tip}>{inKey(tip)}</li>
            ))}
          </ul>
          {songs.length > 0 && (
            <>
              <h4>Songs that use it</h4>
              <ul className="library-list">
                {songs.map((s) => (
                  <li key={s.id}>
                    <a href={pieceHref('song', s.id)}>
                      <b>{s.title}</b>
                      <span>{s.artist}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </article>
  );
}

function ChartChip(props: {
  numeral: string;
  role: Role;
  name: string;
  bars: number;
  keys: string;
  current: boolean;
  onClick: () => void;
  onFocusChange: (focused: boolean) => void;
}): ReactNode {
  const { numeral, role, name, bars, keys, current, onClick, onFocusChange } = props;
  const length = bars === 1 ? '' : bars === 0.5 ? '½ bar' : `${bars} bars`;
  return (
    <button
      type="button"
      className="chart-chip"
      data-role={role}
      style={{ '--bars': bars } as CSSProperties}
      data-current={current || undefined}
      aria-current={current ? 'step' : undefined}
      onClick={onClick}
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
      <span className="chart-numeral">{numeral}</span>
      <span className="chart-chord">{name}</span>
      {keys && <kbd>{keys}</kbd>}
      {length && <span className="chart-length">{length}</span>}
    </button>
  );
}
