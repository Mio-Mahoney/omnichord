# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Complete beginners who do not read music and want to play and freestyle on an omnichord (confirmed
by Mio, 2026-12-14). They play mostly on a laptop, with the computer keyboard as the chord buttons
and a trackpad for expression (confirmed). Mio uses it as a personal instrument.

## Product Purpose

A browser omnichord: 27 chord buttons, a strumplate harp, a rhythm section and a looper, playable
offline. The Learn library teaches beginners to freestyle: which buttons make a chord, how common
progressions move across the instrument, and why those chords belong together. Success is a beginner
who can play a progression from the diagrams alone and say, in their own words, why it works.

## Positioning

The theory is taught on the instrument itself. The omnichord lays its chord columns out in fifths,
so a key's main chords are neighbouring buttons and a progression is a visible path across them.

## Operating Context

The library sits under the playable instrument on the same page. While a piece is open, the next
chord's buttons glow on the instrument and the guide moves on as the learner plays. Pieces can be
moved to any key; the library sets Transpose so the chords fit the nine columns.

## Capabilities and Constraints

- React 19 + TypeScript + Vite, static site, PWA, no backend. Library data is plain TypeScript in
  `src/library/` and is unit tested.
- Personal, private copy of arcticmatt/online-omnichord: never publish or deploy.
- Songs other than public-domain ones carry only title, artist, key and chords: never lyrics or a
  transcribed melody.
- Theory depth (confirmed): plain words by default, with full theory (scale degrees, intervals,
  harmonic function) available behind a toggle.

## Brand Commitments

The incumbent look: an 80s chord-harp instrument with an ivory case, amber display and smoked
strumplate (`src/styles.css`). The Learn library extends it rather than replacing it.

## Evidence on Hand

12 progressions and 23 songs in `src/library/`. Song charts were written from memory and
simplified; there are no testimonials or usage data.

## Product Principles

- Show it on the instrument before naming it.
- Plain words first; the theory is there for anyone who wants it.
- Nothing the learner plays from the library is wrong: every chart fits the buttons in every key.

## Accessibility & Inclusion

Every control works from the keyboard; chord keys keep playing the instrument while library
controls have focus.
