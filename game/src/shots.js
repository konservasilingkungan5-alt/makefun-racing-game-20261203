// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, the player's
// car steered by the autopilot, so the frame is what a real race looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { autopilotDrive } from './autopilot.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE, startRace, stepRace } from './race.js';
import { makeRandom } from './random.js';

const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/**
 * Set `race` to the named scene and return the screen to draw and how the
 * camera should frame it: 'track' fits the whole circuit, 'follow' chases
 * the player's car.
 */
export function stageShot(name, race, seed) {
  const random = makeRandom(seed);
  startRace(race, random);
  if (name !== 'play' && name !== 'end') {
    // The grid under the lights, the count at 3.
    race.countdown = 3;
    race.countdownTimer = 0;
    race.screen = SCREEN_COUNTDOWN;
    return { screen: SCREEN_COUNTDOWN, camera: 'track' };
  }
  // Skip the lights: the race is already running.
  race.screen = SCREEN_RACE;
  race.countdown = 0;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const player = race.cars.find((c) => c.spec.isPlayer);
  for (let index = 0; index < limit / STEP; index += 1) {
    stepRace(race, autopilotDrive(player, random), random, STEP);
    if (race.screen === SCREEN_FINISH) break;
  }
  if (race.screen === SCREEN_FINISH) return { screen: SCREEN_FINISH, camera: 'track' };
  return { screen: SCREEN_RACE, camera: 'follow' };
}

export { SCREEN_TITLE };
