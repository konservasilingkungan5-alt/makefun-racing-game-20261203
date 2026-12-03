// The race itself: the start lights, the laps, the clock and the standings.
// Progress is a continuous count of track samples, so laps and positions are
// measured the same way for every car, with no way to cut the course.
import { RACE, STEP, TRACK } from './config.js';
import { driveAI, makeGrid, separateCars, stepCar } from './cars.js';
import { TRACK_DATA } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_FINISH = 'finish';

const SAMPLES = TRACK.samples;

/** A fresh race, ready at the title screen. */
export function makeRace(seed) {
  return {
    seed,
    screen: SCREEN_TITLE,
    countdown: RACE.countdownSeconds,
    countdownTimer: 0,
    time: 0,
    cars: [],
    message: '',
    messageTimer: 0,
    paused: false,
    finished: false,
    results: [],
  };
}

export function startRace(race, random) {
  race.cars = makeGrid(random);
  race.screen = SCREEN_COUNTDOWN;
  race.countdown = RACE.countdownSeconds;
  race.countdownTimer = 0;
  race.time = 0;
  race.message = '';
  race.messageTimer = 0;
  race.paused = false;
  race.finished = false;
  race.results = [];
  for (const car of race.cars) {
    car.progress = 0;
    car.maxProgress = 0;
    car.lap = 1;
    car.lapStart = 0;
    car.lapTimes = [];
    car.bestLap = null;
    car.lastLap = null;
    car.finished = false;
    car.finishTime = null;
  }
}

/** Advance one car's progress count from its track index, handling the wrap. */
function advanceProgress(car, previousIndex) {
  let delta = car.trackIndex - previousIndex;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  car.progress += delta;
  if (car.progress > car.maxProgress) car.maxProgress = car.progress;
  // Wrong way: the car is moving backwards along the track.
  car.wrongWay = delta < -2 && Math.abs(car.speed) > 40;
}

function lapOf(progress) {
  return Math.floor(progress / SAMPLES) + 1;
}

/** One fixed step of the race. `input` is the player's drive state. */
export function stepRace(race, input, random, dt) {
  if (race.screen === SCREEN_COUNTDOWN) {
    race.countdownTimer += dt;
    const shown = RACE.countdownSeconds - Math.floor(race.countdownTimer);
    race.countdown = Math.max(0, shown);
    if (race.countdownTimer >= RACE.countdownSeconds) {
      race.screen = SCREEN_RACE;
      race.message = 'GO!';
      race.messageTimer = 1.2;
    }
    return;
  }
  if (race.screen !== SCREEN_RACE) return;
  if (race.paused) return;

  race.time += dt;
  if (race.messageTimer > 0) {
    race.messageTimer -= dt;
    if (race.messageTimer <= 0) race.message = '';
  }

  const player = race.cars.find((c) => c.spec.isPlayer);
  const playerPace = player ? player.progress : 0;

  for (const car of race.cars) {
    if (car.finished) continue;
    const previousIndex = car.trackIndex;
    const drive = car.spec.isPlayer
      ? input
      : driveAI(car, playerPace, random, dt);
    stepCar(car, drive, dt);
    advanceProgress(car, previousIndex);

    const lap = lapOf(car.progress);
    if (lap > car.lap && car.progress > 0) {
      const lapTime = race.time - car.lapStart;
      car.lapTimes.push(lapTime);
      car.lastLap = lapTime;
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap = lap;
      car.lapStart = race.time;
      if (car.spec.isPlayer) {
        if (lap > RACE.laps) {
          car.finished = true;
          car.finishTime = race.time;
        } else if (lap === RACE.laps) {
          race.message = 'FINAL LAP';
          race.messageTimer = 2;
        } else {
          race.message = `LAP ${lap}`;
          race.messageTimer = 1.5;
        }
      } else if (lap > RACE.laps) {
        car.finished = true;
        car.finishTime = race.time;
      }
    }
  }
  separateCars(race.cars);

  // Standings: furthest along wins; a finished car keeps its finish order.
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  for (let i = 0; i < order.length; i += 1) order[i].position = i + 1;

  const playerCar = race.cars.find((c) => c.spec.isPlayer);
  if (playerCar && playerCar.finished && !race.finished) {
    // Let the rivals cross the line, then show the results.
    const allDone = race.cars.every((c) => c.finished || c.progress > RACE.laps * SAMPLES * 0.92);
    if (allDone || race.time - (playerCar.finishTime ?? 0) > 8) {
      race.finished = true;
      race.screen = SCREEN_FINISH;
      race.results = order.map((c) => ({
        name: c.name,
        number: c.number,
        colour: c.spec.colour,
        isPlayer: c.spec.isPlayer,
        totalTime: c.finishTime ?? race.time,
        bestLap: c.bestLap,
        position: c.position,
      }));
    }
  }
}

/** Format seconds as M:SS.mmm. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export { STEP };
