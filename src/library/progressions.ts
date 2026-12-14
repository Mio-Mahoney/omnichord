// Chord progressions to learn and freestyle over. Charts are Roman numerals relative to `key`
// (syntax in chart.ts), so every progression can be played in any key. To add one, append an object;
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
      "The eight chords of Pachelbel's Canon, reused by countless songs since. The bass walks down step by step under it.",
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
    tips: [
      'With the Waltz rhythm, count "one two three" and change chords on "one".',
      'Strum once low on "one", then lightly higher on "two" and "three": oom-pah-pah.',
    ],
  },
];
