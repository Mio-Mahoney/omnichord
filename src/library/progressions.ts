// Chord progressions to learn and freestyle over. Charts are Roman numerals relative to `key`
// (syntax in chart.ts), so every progression can be played in any key. Copy that names a note or
// chord does it with a placeholder such as {5} or {vi} (see explanation.ts), so it stays true in every key. To add one, append an object;
// library.test.ts checks that it parses and fits the chord buttons.

import type { Progression } from './library';

export const PROGRESSIONS: readonly Progression[] = [
  {
    id: 'pop',
    name: 'I-V-vi-IV',
    nickname: 'The pop progression',
    key: 'C',
    chart: 'I V vi IV',
    feel: { rhythm: 'rock', tempo: 100 },
    summary:
      'Four chords behind a huge number of pop and rock songs. It sounds finished on its own, so it loops forever without getting stale.',
    why: {
      plain:
        "Home, then the chord of tension, then home's sad twin, then away. Shared notes smooth the second half: {vi} and {IV} have two notes in common ({6} and {1}), and {IV} keeps the {1} as it leads straight back to {I}, so the loop never feels finished or stuck. On the buttons, I, V and IV are three neighbouring major columns, and vi is three columns right of I on the minor row.",
      theory:
        "I and vi are both tonic-function chords (vi shares two of I's three notes), and IV is the subdominant, so the loop runs T-D-T-S and the IV-I return is a plagal motion. Starting on I and passing through V gives the loop its confident, settled sound. On the button columns, which run in fifths, the roots {1}-{5}-{6}-{4} stay inside the key's six-chord block.",
    },
    tips: [
      'Start with one strum per chord, slowly, from the lowest zone to the highest. Then try two strums per chord, one down and one up.',
      'The strumplate only ever plays notes of the chord you hold, so nothing you strum here is a wrong note. Wander freely.',
      'For a melody, pluck single zones near the top of the strumplate. Hold a chord and look for the zone that feels like "home", then move a zone up or down when the chord changes.',
      'Make it sadder by starting on the vi chord instead: vi-IV-I-V is the same loop, just entered from a different door.',
    ],
  },
  {
    id: 'sensitive',
    name: 'vi-IV-I-V',
    nickname: 'The minor-feel pop loop',
    key: 'C',
    chart: 'vi IV I V',
    feel: { rhythm: 'rock', tempo: 88 },
    summary:
      'The pop progression started from its minor chord. Same four chords, darker mood. Written from the minor key it is i-VI-III-VII, a staple of anthemic rock.',
    why: {
      plain:
        'The same four chords as the pop progression, started from its minor chord. Starting on vi makes the minor chord the place you rest, so the whole loop sounds darker even though nothing else changed.',
      theory:
        'A rotation of I-V-vi-IV. Heard from vi it is i-VI-III-VII in the relative minor: the ♭VI and ♭VII climb back to the minor tonic instead of resolving with a leading tone, which keeps the ambiguous, anthemic feel.',
    },
    tips: [
      'Let the first chord ring longer than the others to lean into the minor mood.',
      'Try Memory off and tap short chords on the beat for a stabbing, rhythmic feel, then switch Memory on again for the chorus.',
      'Add vibrato with a two-finger scroll up on the long minor chord, and take it away when the major chords come in.',
    ],
  },
  {
    id: 'doo-wop',
    name: 'I-vi-IV-V',
    nickname: 'The 50s progression',
    key: 'C',
    chart: 'I vi IV V',
    feel: { rhythm: 'slowrock', tempo: 76 },
    summary: 'The sound of 1950s doo-wop ballads. Slow Rock gives it the classic rolling triplet feel.',
    why: {
      plain:
        'Home, its sad twin, away, then tension pulling home. On the buttons, the three major chords are neighbours, and vi sits three columns to the right of I on the minor row.',
      theory:
        'A tonic-prolongation (I-vi) followed by a full pre-dominant to dominant cadence (IV-V-I). Replacing IV with ii gives the same function with a smoother bass line, the ii-V turnaround.',
    },
    tips: [
      'Use the Slow Rock rhythm and strum three even notes per beat, low to high, to match the triplets.',
      'Swap the IV for a ii (minor) to get I-vi-ii-V, the jazzier cousin below.',
      'On the last chord, press the 7th button instead of major: V7 pulls back to I even harder.',
    ],
  },
  {
    id: 'turnaround',
    name: 'I-vi-ii-V',
    nickname: 'The turnaround',
    key: 'C',
    chart: 'I vi ii V7',
    feel: { rhythm: 'foxtrot', tempo: 120 },
    summary:
      'A loop that keeps wanting to come home. Jazz standards and old show tunes use it to get back to the top of a song.',
    why: {
      plain:
        'Each chord pulls toward the next one: vi to ii to V to I. That chain of pulls is what makes it sound like it is always heading home.',
      theory:
        'After the opening I, every root falls a perfect fifth ({6}-{2}-{5}-{1}): a chain of descending fifths, the strongest root motion in tonal harmony. ii is a pre-dominant, V7 the dominant whose tritone ({7}-{4}) resolves inward to {1}-{3}. On the buttons, I to vi jumps three columns to the right, then every change steps one column to the left until the loop is home again.',
    },
    tips: [
      'Hold minor and 7th together on the vi and ii chords to turn them into minor 7ths for a smoother, jazzier sound.',
      'Strum lightly and quickly on the V7: it is the chord that leans hardest toward home.',
      'Try the Foxtrot or Swing rhythm with Auto bass on and just add single strumplate notes on the off-beats.',
    ],
  },
  {
    id: 'three-chord',
    name: 'I-IV-V',
    nickname: 'Three-chord rock and folk',
    key: 'G',
    chart: 'I IV V IV',
    feel: { rhythm: 'rock', tempo: 120 },
    summary:
      'The three most important chords of any major key. Folk, country, early rock and roll and countless campfire songs live on these alone.',
    why: {
      plain:
        'The three main chords of a key are I (home), IV (away) and V (tension). On the omnichord they are always three neighbouring major buttons with home in the middle, so any song made of them is three buttons side by side.',
      theory:
        'I, IV and V contain all seven notes of the major scale between them, which is why they can harmonise almost any simple melody. IV and V are a perfect fifth below and above I, the neighbouring columns on the circle of fifths.',
    },
    tips: [
      'Learn where I, IV and V sit on the buttons: in any key they are three neighbouring columns, with I in the middle. That is why the omnichord lays its columns out in fifths.',
      'Swap the V for V7 (the 7th row) to make the return to I stronger.',
      'Once it feels easy, play the chords in any order you like. Every combination of I, IV and V sounds right.',
    ],
  },
  {
    id: 'blues',
    name: '12-bar blues',
    nickname: 'I7-IV7-V7 over twelve bars',
    key: 'A',
    chart: 'I7*4 IV7*2 I7*2 V7 IV7 I7 V7',
    feel: { rhythm: 'swing', tempo: 110 },
    summary:
      'Twelve bars that repeat round and round: four of I, two of IV, two of I, then V, IV, I and a V to turn around. The 7th chords give the blues its bite.',
    why: {
      plain:
        'Twelve bars that move home, away, home, then tension and back. The 7th chords add a rough note to every chord. The tension chord, V, arrives in bar 9, but instead of going straight home it steps down to IV in bar 10, and I only returns in bar 11. That roundabout way back is what gives the blues its weary, satisfied sound.',
      theory:
        'All three chords are dominant sevenths: the ♭7 is a blue note borrowed from the minor pentatonic, so I7 and IV7 are not leading anywhere, they are colour. The form is three four-bar phrases: tonic, subdominant-tonic, and dominant-subdominant-tonic, with a V7 turnaround into the repeat.',
    },
    tips: [
      'Count the bars out loud the first few times. Once the form is in your body you can stop counting.',
      'All three chords are on the 7th row, so you can play the whole blues with one row of buttons.',
      'Use the Swing rhythm and strum in a long-short, long-short pattern.',
      'Record one round with the Loop (Rec with the rhythm running), then freestyle on the strumplate over your own loop.',
    ],
  },
  {
    id: 'ii-v-i',
    name: 'ii-V-I',
    nickname: 'The jazz cadence',
    key: 'C',
    chart: 'ii7 V7 Imaj7*2',
    feel: { rhythm: 'swing', tempo: 120 },
    summary:
      'The most common chord move in jazz: a minor 7th, a dominant 7th, then home on a major 7th. Standards chain these together through many keys.',
    why: {
      plain:
        'Away, tension, home: the shortest complete trip a key can make. Each chord is one button column to the left of the last, so the whole cadence walks leftward along the instrument.',
      theory:
        'Pre-dominant, dominant, tonic, with roots falling in fifths. In ii7-V7-Imaj7 the 7th of each chord steps down to the 3rd of the next ({1} to {7}, {4} to {3}), the guide-tone line that makes jazz voice leading so smooth.',
    },
    tips: [
      'ii7 is minor + 7th held together, V7 is the 7th button, Imaj7 is major + 7th held together.',
      'ii, V and I are three neighbouring columns, so the cadence walks one column to the left at a time.',
      'Over the major 7th chord, let the strumplate ring with Sustain turned up and a little vibrato.',
    ],
  },
  {
    id: 'andalusian',
    name: 'i-bVII-bVI-V',
    nickname: 'The Andalusian cadence',
    key: 'Am',
    chart: 'i bVII bVI V',
    feel: { rhythm: 'latin', tempo: 112 },
    summary:
      'A minor chord stepping down to a major V, heard in flamenco, surf rock and many dramatic pop songs.',
    why: {
      plain:
        "A minor home chord, then three steps down: each chord's bottom note is one step lower than the last, ending on a major chord that pulls hard back to the minor home.",
      theory:
        'i-♭VII-♭VI-V descends the Phrygian tetrachord ({1}-{b7}-{b6}-{5}) in the bass. The final V is major, borrowed from harmonic minor, so its {7} leading tone resolves up to {1} and restarts the loop.',
    },
    tips: [
      'Strum each chord quickly from high to low for a flamenco-style rasgueado.',
      'Use the Latin rhythm and let the bass walk down with you.',
      'Try the last chord as a 7th (the 7th row) for an even stronger pull back to the minor chord.',
    ],
  },
  {
    id: 'canon',
    name: 'I-V-vi-iii-IV-I-IV-V',
    nickname: 'The Canon progression',
    key: 'D',
    chart: 'I V vi iii IV I IV V',
    feel: { rhythm: 'slowrock', tempo: 66 },
    summary:
      "The eight chords of Pachelbel's Canon, reused by countless songs since. Its bass repeats the same eight notes, the roots of the chords, round and round.",
    why: {
      plain:
        'Eight chords over a bass that plays the root of each one. Three times over, the bass drops down and then steps up one note ({1} {5}, {6} {3}, {4} {1}), then it climbs through {4} and {5} to start again. The chords come in pairs that share a note ({I} and {V}, {vi} and {iii}, {IV} and {I}), which is part of why it flows so smoothly.',
      theory:
        'For the first six chords the roots alternate down a fourth and up a second ({1}-{5}-{6}-{3}-{4}-{1}). The omnichord plays those roots, so you hear the zigzag itself; an arrangement that puts every second chord in first inversion turns it into a bass walking down the scale ({1}-{7}-{6}-{5}-{4}-{3}). It passes through every diatonic function and ends on a half cadence (IV-V) that loops back to I.',
    },
    tips: [
      'Play it slowly with no rhythm and one long strum per chord. The voice leading is so smooth it sings by itself.',
      'Pick out a melody using one or two neighbouring strumplate zones per chord.',
      'Loop it with Rec and layer a few overdubs of single notes to build a canon of your own.',
    ],
  },
  {
    id: 'mixolydian',
    name: 'I-bVII-IV-I',
    nickname: 'The rock flat seven',
    key: 'D',
    chart: 'I bVII IV I',
    feel: { rhythm: 'rock', tempo: 98 },
    summary:
      'A major chord, the major chord a whole step below, then IV. It sounds bright but rough, a classic rock and roll move.',
    why: {
      plain:
        'A chord from outside the key, ♭VII, gives this loop its rough rock edge. On the buttons all three chords are neighbouring major columns, just shifted one column left of the usual I-IV-V.',
      theory:
        "♭VII is borrowed from the parallel minor (or heard as the Mixolydian mode's own subtonic). ♭VII-IV-I is a chain of plagal, fourth-wise moves with no leading tone, which sounds bluesy and modal rather than classical.",
    },
    tips: [
      'On the buttons the three chords are neighbouring columns of the major row.',
      'Try short, punchy strums with Memory off.',
    ],
  },
  {
    id: 'borrowed',
    name: 'I-III-IV-iv',
    nickname: 'Major to minor four',
    key: 'G',
    chart: 'I III IV iv',
    feel: { rhythm: 'slowrock', tempo: 92 },
    summary:
      'Two borrowed chords give a bittersweet twist: a surprising major III, and the IV turning minor before the loop restarts.',
    why: {
      plain:
        'Two surprise chords: a major III where you expect a minor one, then IV turning minor. Changing just one note of a chord is what gives the bittersweet twist.',
      theory:
        'III major is a secondary dominant, V of vi, though here it moves to IV instead (a deceptive resolution). iv is modal mixture from the parallel minor: its ♭6 ({b6}) slides down to the 5th of I, a classic tear-jerking voice leading.',
    },
    tips: [
      'The change from IV to iv is just one button row down. Hold it long and let the minor chord sink in.',
      'Strum slow arpeggios, one note at a time, to hear each chord change colour.',
    ],
  },
  {
    id: 'waltz',
    name: 'I-IV-V7-I in three',
    nickname: 'Waltz and hymn time',
    key: 'G',
    chart: 'I*2 IV I I*2 V7*2 I*2 IV I V7 I*2',
    feel: { rhythm: 'waltz', tempo: 100 },
    summary:
      'The three main chords in a 3/4 waltz pattern, the shape of countless hymns, folk songs and lullabies.',
    why: {
      plain:
        'Only home, away and tension, in groups of three beats. Changing chord on the first beat of each bar gives the swaying waltz feel.',
      theory:
        'A hymn-style phrase built on I, IV and V7 in 3/4 time. The V7 arrives on strong bars and resolves to I with full authentic cadences at the phrase ends, the shape of countless hymns and folk tunes.',
    },
    tips: [
      'With the Waltz rhythm, count "one two three" and change chords on "one".',
      'Strum once low on "one", then lightly higher on "two" and "three": oom-pah-pah.',
    ],
  },
];
