/** The body's outline: round at the player's left hand, tapering to the speaker on the right. */
const BODY =
  'M150 12C420-8 820 14 1180 58C1300 76 1372 130 1384 280C1392 420 1330 540 1240 660' +
  'C1190 730 1080 768 900 778C640 792 330 790 170 768C50 756 8 620 8 400C8 205 50 26 150 12Z';

/**
 * The moulded case behind the panels, on wide windows. Drawn to fill the instrument's box, which keeps
 * padding for its curves. Narrower windows get a plain rounded case from the stylesheet instead.
 */
export function InstrumentCase() {
  return (
    <svg className="instrument-case" viewBox="4 0 1386 800" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="case-face" x2="0.25" y2="1">
          <stop offset="0" stopColor="var(--case-light)" />
          <stop offset="1" stopColor="var(--case-dark)" />
        </linearGradient>
      </defs>
      <path d={BODY} transform="translate(0 14)" fill="var(--trim)" />
      <path
        className="instrument-case-face"
        d={BODY}
        fill="url(#case-face)"
        stroke="var(--trim)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const PITCH = 12;

/** Speaker holes, thinned out towards the case's curved right end. */
const HOLES = Array.from({ length: 12 }, (_, column) =>
  Array.from({ length: 38 }, (_, row) => ({ x: 6 + column * PITCH, y: 6 + row * PITCH })),
)
  .flat()
  .filter(({ x, y }) => {
    const t = x / 138;
    return y > 60 * t && y < 450 - 190 * t * t - 30 * t;
  });

/** Decoration only: sound comes from the computer's own speaker. */
export function SpeakerGrille() {
  return (
    <svg className="speaker-grille" viewBox="0 0 144 456" preserveAspectRatio="xMinYMid" aria-hidden="true">
      {HOLES.map(({ x, y }) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="3.4" />
      ))}
    </svg>
  );
}
