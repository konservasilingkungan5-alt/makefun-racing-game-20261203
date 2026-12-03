// The cars: one state object each, a physics step for the player and a
// driver for the rivals. Everything moves in fixed steps, so the same inputs
// always give the same race.
import { CAR, CARS, STEP, TRACK } from './config.js';
import { TRACK_DATA, curvatureAhead, nearestOnTrack } from './track.js';

/** A fresh car on the grid, facing along the track. */
export function makeCar(spec, gridSlot, startIndex) {
  const [sx, sy] = TRACK_DATA.points[startIndex];
  const heading = TRACK_DATA.headings[startIndex];
  const side = (gridSlot % 2 === 0 ? -1 : 1) * 26;
  const back = Math.floor(gridSlot / 2) * 55;
  const x = sx - Math.cos(heading) * back + -Math.sin(heading) * side;
  const y = sy - Math.sin(heading) * back + Math.cos(heading) * side;
  return {
    spec,
    name: spec.name,
    number: spec.number,
    x,
    y,
    heading,
    speed: 0,
    steer: 0,
    lap: 1,
    progress: 0,
    maxProgress: 0,
    trackIndex: startIndex,
    offTrack: false,
    drifting: false,
    scrape: 0, // frames of wall contact left to show
    finished: false,
    finishTime: null,
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    lapTimes: [],
    wrongWay: false,
    wobble: 0,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * One physics step. `drive` is { throttle 0..1, brake 0..1, steer -1..1,
 * handbrake } and `dt` is the fixed step. Steering bites harder the slower
 * the car goes; the handbrake loosens the rear so the car drifts.
 */
export function stepCar(car, drive, dt) {
  const onRoad = car.offTrack === false;
  const grip = (onRoad ? 1 : TRACK.grassSlowdown) * car.spec.grip * (drive.handbrake ? 0.55 : 1);
  const speedFactor = clamp(Math.abs(car.speed) / 120, 0, 1);
  const steerRate = CAR.steer * (1 - speedFactor * 0.55) * grip;
  car.steer += (drive.steer * steerRate - car.steer) * Math.min(1, dt * 8);
  car.heading += car.steer * dt * clamp(car.speed / 60, -1, 1) * (car.speed >= 0 ? 1 : -1);

  if (drive.throttle > 0) car.speed += car.spec.accel * drive.throttle * dt;
  if (drive.brake > 0) {
    if (car.speed > 5) car.speed -= CAR.brake * drive.brake * dt;
    else car.speed -= car.spec.accel * 0.5 * drive.brake * dt; // reverse
  }
  car.speed -= car.speed * CAR.drag * dt * 0.25;
  if (!onRoad) car.speed -= car.speed * CAR.offTrackDrag * dt;
  car.speed = clamp(car.speed, -CAR.reverseTop, car.spec.topSpeed);
  if (Math.abs(car.speed) < 2 && drive.throttle === 0 && drive.brake === 0) car.speed = 0;

  const nextX = car.x + Math.cos(car.heading) * car.speed * dt;
  const nextY = car.y + Math.sin(car.heading) * car.speed * dt;
  car.x = nextX;
  car.y = nextY;

  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = near.distance > TRACK.halfWidth;
  car.drifting = drive.handbrake && Math.abs(car.speed) > 120;
  // The invisible wall at the edge of the grass: bounce off it, scraping speed.
  if (near.distance > TRACK.wallAt) {
    const [cx, cy] = TRACK_DATA.points[near.index];
    const dx = car.x - cx;
    const dy = car.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    car.x = cx + (dx / len) * TRACK.wallAt;
    car.y = cy + (dy / len) * TRACK.wallAt;
    car.speed *= 0.82;
    car.scrape = 12;
  }
  if (car.scrape > 0) car.scrape -= 1;
  return near;
}

/** Keep two cars from driving through each other: push apart, lose a little speed. */
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = 30;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        a.speed *= 0.995;
        b.speed *= 0.995;
      }
    }
  }
}

/**
 * The rival driver: aim at a point ahead on the centreline, brake early for
 * corners, and stay near the player's pace so the field never spreads out.
 * `pace` is the player's progress, used for rubber-banding.
 */
export function driveAI(car, pace, random, dt) {
  void dt;
  const n = TRACK_DATA.points.length;
  const lookAhead = clamp(14 + Math.abs(car.speed) * 0.09, 14, 60);
  const targetIndex = (car.trackIndex + Math.round(lookAhead)) % n;
  const [tx, ty] = TRACK_DATA.points[targetIndex];
  const dx = tx - car.x;
  const dy = ty - car.y;
  const wantHeading = Math.atan2(dy, dx);
  let diff = wantHeading - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = clamp(diff * 2.2, -1, 1);

  // Brake early for corners: the sharper the road ahead, the slower the target.
  const turn = Math.abs(curvatureAhead(car.trackIndex, 30)) + Math.abs(curvatureAhead(car.trackIndex, 55)) * 0.6;
  let targetSpeed = car.spec.topSpeed * (1 - clamp(turn * 1.15, 0, 0.62));
  // Rubber-band: a rival far ahead eases off, one far behind pushes on.
  const gap = pace - car.progress;
  if (gap < -900) targetSpeed *= 0.94;
  else if (gap > 900) targetSpeed *= 1.05;
  // A little seeded wobble, so rivals do not drive like trains.
  car.wobble += (random() - 0.5) * 0.3;
  car.wobble = clamp(car.wobble, -0.12, 0.12);
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer: clamp(steer + car.wobble, -1, 1), handbrake: false };
}

/** Build the whole grid, player at the back so the race starts with a chase. */
export function makeGrid(random) {
  void random;
  const startIndex = 0;
  const order = [...CARS].reverse(); // player last on the grid
  return order.map((spec, slot) => makeCar(spec, slot, startIndex));
}

export { STEP };
