// Senja Sprint — every number that tunes the game lives here, in one place.
export const GAME_NAME = 'Senja Sprint';
export const TRACK_NAME = 'Laguna Loop';

// The race: laps, cars on the grid, and the countdown.
export const RACE = {
  laps: 3,
  cars: 4,
  countdownSeconds: 3,
};

// The circuit: control points of the closed centreline (world units, y grows down).
// A long main straight, a hairpin, an S-bend, a fast top sweeper and a chicane.
export const TRACK_POINTS = [
  [1200, 1450],
  [2000, 1400],
  [2350, 1200],
  [2300, 800],
  [2100, 500],
  [1700, 350],
  [1300, 450],
  [900, 300],
  [500, 450],
  [300, 800],
  [450, 1100],
  [400, 1400],
];

export const TRACK = {
  halfWidth: 55, // road is 110 units wide
  grassSlowdown: 0.45, // grip multiplier on the grass
  wallAt: 95, // invisible wall this far from the centreline
  samples: 480, // points along the spline the game uses for progress and AI
};

// The four cars: the player first, then the rivals. Each has its own colour,
// silhouette and character, so the field is easy to tell apart at a glance.
export const CARS = [
  { name: 'YOU', colour: '#ff6b35', dark: '#c24a1d', number: 7, topSpeed: 430, accel: 265, grip: 1.0, isPlayer: true },
  { name: 'ARA', colour: '#2ec4b6', dark: '#1d8a80', number: 12, topSpeed: 424, accel: 258, grip: 0.99, isPlayer: false },
  { name: 'BIMO', colour: '#9b5de5', dark: '#6d34ad', number: 23, topSpeed: 418, accel: 262, grip: 0.98, isPlayer: false },
  { name: 'SARI', colour: '#b8e62e', dark: '#7fa31c', number: 31, topSpeed: 412, accel: 252, grip: 0.97, isPlayer: false },
];

export const CAR = {
  length: 34,
  width: 18,
  brake: 460,
  reverseTop: 120,
  steer: 2.7, // radians per second at full lock, scaled by speed
  drag: 0.35, // speed lost per second, proportional to speed
  offTrackDrag: 2.2,
};

export const STEP = 1 / 60; // fixed physics step, so replays are deterministic
export const KMH_PER_UNIT = 0.55; // world units per second shown as km/h
