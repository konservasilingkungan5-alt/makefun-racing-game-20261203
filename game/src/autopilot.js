// The autopilot that drives the player's car in the screenshot scenes: it
// steers for the racing line and brakes late, so a staged frame looks like a
// real race and not a parked car.
import { TRACK } from './config.js';
import { TRACK_DATA, curvatureAhead, nearestOnTrack } from './track.js';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Steering and pedals for `car`, chasing the centreline at full pace. */
export function autopilotDrive(car, random) {
  const n = TRACK_DATA.points.length;
  const lookAhead = clamp(16 + Math.abs(car.speed) * 0.1, 16, 64);
  const targetIndex = (car.trackIndex + Math.round(lookAhead)) % n;
  const [tx, ty] = TRACK_DATA.points[targetIndex];
  const wantHeading = Math.atan2(ty - car.y, tx - car.x);
  let diff = wantHeading - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = clamp(diff * 2.4, -1, 1);

  // Brake late, not early: only when the road ahead really bends.
  const turn = Math.abs(curvatureAhead(car.trackIndex, 26)) + Math.abs(curvatureAhead(car.trackIndex, 50)) * 0.5;
  const targetSpeed = car.spec.topSpeed * (1 - clamp(turn * 0.95, 0, 0.55));
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 15 ? 1 : 0;
  void random;
  void TRACK;
  return { throttle, brake, steer, handbrake: false };
}

/** Where a staged car should be: the nearest point on the road, facing along it. */
export function placeOnTrack(car, index, sideOffset) {
  const [x, y] = TRACK_DATA.points[index % TRACK_DATA.points.length];
  const heading = TRACK_DATA.headings[index % TRACK_DATA.points.length];
  car.x = x + -Math.sin(heading) * sideOffset;
  car.y = y + Math.cos(heading) * sideOffset;
  car.heading = heading;
  car.trackIndex = index % TRACK_DATA.points.length;
  car.speed = 0;
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
}
