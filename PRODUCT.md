# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: the maker, showing the app to other people as an interactive demo (friends, social posts, presentations). There is an audience watching, and often a newcomer tries it in front of them.

## Product Purpose
An air guitar in the browser. Pinch a string between both hands' thumb and index finger and stretch it; its length picks the chord. Open the fingers to fix the string in place, strike it later with a fingertip to strum that chord, and clap to clear every string. Success means all four hold at once:
- Understood without explanation: the on-screen guidance alone teaches pinch → fix → strike → clap.
- Feels like an instrument: sound and string vibration follow the strike with no perceptible delay.
- Musically usable: the player can pick the intended chord reliably and play a real progression.
- Impressive to watch: string vibration and the clap effect look good on video.

## Positioning
The string is a physical object the player builds in the air: its length is the chord, it stays where it was placed, and it is played by crossing it. Several strings can coexist, each holding its own chord.

## Operating Context
A webcam in front of a desk or a demo spot, a browser, speakers loud enough for onlookers. Hands are tracked with MediaPipe in the page. Camera, hand-tracking and audio start only after a click on the start button (browser policy).

## Capabilities and Constraints
- Runs in a browser with nothing to install (confirmed constraint).
- Gestures: two-hand pinch to stretch, finger opening to fix, fingertip crossing to strike, clap to clear all strings.
- 24 chords: stretch length picks the root in 12 zones (C, C#, D … B, short → long); string tilt picks the quality (level = major, tilted = minor).
- Undecided: whether guitar and clap sounds must stay synthesized (currently Web Audio synthesis, no sample files), whether all processing must stay on-device, and mobile support.

## Brand Commitments
Name in use: "Air Guitar" (page title). No other commitments yet.

## Evidence on Hand
None yet: no recorded demos, screenshots or user feedback. Do not invent any.

## Product Principles
1. A first-time player figures it out from the screen alone; guidance follows the current step.
2. Responsiveness beats richness: never add an effect that delays the sound or the string's reaction.
3. Gestures must be distinct from each other; a stretch must never read as a clap or a strike.
4. The performance is for an audience: every action gets visible and audible feedback.
