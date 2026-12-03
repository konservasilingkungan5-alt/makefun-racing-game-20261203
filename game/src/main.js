// Senja Sprint: the boot, the fixed-step loop, the camera and the wiring
// between input, race, particles and render. In shot mode (?shot=) the race
// is staged once and the frame is drawn frozen, so a screenshot is a real
// frame of a real race.
import { CAR, STEP } from './config.js';
import { attachInput, makeInput, readDrive } from './input.js';
import { addDust, addSkid, addSparks, addStreak, makeParticles, stepParticles } from './particles.js';
import { makeRandom } from './random.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE, makeRace, startRace, stepRace } from './race.js';
import { drawCountdown, drawFinish, drawHud, drawTitle, drawWorld, makeTrackLayer } from './render.js';
import { stageShot } from './shots.js';
import { trackBounds } from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? (Date.now() % 100000)) | 0;

const layer = makeTrackLayer();
const race = makeRace(seed);
const input = makeInput();
attachInput(input);
const particles = makeParticles();
const random = makeRandom(seed);

let view = { width: 1280, height: 800, camera: { x: 1400, y: 900 }, scale: 0.4 };
let shotCamera = 'follow';

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  view.width = w;
  view.height = h;
}

function fitTrackCamera() {
  const bounds = trackBounds();
  const scale = Math.min(view.width / (bounds.maxX - bounds.minX + 240), view.height / (bounds.maxY - bounds.minY + 240));
  view.scale = scale;
  view.camera = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
}

function followCamera(player, dt) {
  const targetScale = 0.8;
  view.scale += (targetScale - view.scale) * Math.min(1, dt * 2);
  const tx = player.x + Math.cos(player.heading) * 90;
  const ty = player.y + Math.sin(player.heading) * 90;
  view.camera.x += (tx - view.camera.x) * Math.min(1, dt * 3.5);
  view.camera.y += (ty - view.camera.y) * Math.min(1, dt * 3.5);
}

function updateCamera(dt) {
  const player = race.cars.find((c) => c.spec.isPlayer);
  if (shotName) {
    if (shotCamera === 'track') fitTrackCamera();
    else if (player) followCamera(player, 10);
    return;
  }
  if (race.screen === SCREEN_TITLE || race.screen === SCREEN_COUNTDOWN || race.screen === SCREEN_FINISH) {
    fitTrackCamera();
  } else if (player) {
    followCamera(player, dt);
  }
}

/** The frame's small effects: skids, sparks, dust and speed streaks. */
function updateParticles(dt) {
  const player = race.cars.find((c) => c.spec.isPlayer);
  if (!player) return;
  if (player.drifting) {
    const back = -CAR.length / 2 + 2;
    const side = CAR.width / 2;
    const sin = Math.sin(player.heading);
    const cos = Math.cos(player.heading);
    addSkid(particles, player.x + cos * back - sin * side, player.y + sin * back + cos * side, player.heading);
    addSkid(particles, player.x + cos * back + sin * side, player.y + sin * back - cos * side, player.heading);
  }
  if (player.scrape > 0 && player.scrape % 3 === 0) {
    addSparks(particles, player.x, player.y, player.heading);
  }
  if (player.offTrack && Math.abs(player.speed) > 60) {
    addDust(particles, player.x, player.y);
  }
  if (Math.abs(player.speed) > 300 && Math.random() < 0.3) {
    const edge = Math.random() < 0.5 ? 0 : view.width;
    addStreak(particles, edge, Math.random() * view.height, 60 + Math.random() * 120);
  }
  stepParticles(particles, dt);
}

function render() {
  ctx.clearRect(0, 0, view.width, view.height);
  if (race.screen === SCREEN_TITLE) drawTitle(ctx, view, race, layer);
  else if (race.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, view, race, layer, particles);
  else if (race.screen === SCREEN_FINISH) drawFinish(ctx, view, race, layer);
  else {
    drawWorld(ctx, view, race, layer, particles);
    drawHud(ctx, view, race);
  }
}

resize();
window.addEventListener('resize', resize);

if (shotName) {
  // A screenshot scene: stage it, frame it, and draw the frozen frame.
  const staged = stageShot(shotName, race, seed);
  shotCamera = staged.camera;
  updateCamera(1);
  render();
  // Keep redrawing the same frozen frame, so the shot is there whenever the
  // browser takes it.
  const redraw = () => {
    render();
    requestAnimationFrame(redraw);
  };
  requestAnimationFrame(redraw);
} else {
  // The live game: title, countdown, race, results.
  startRace(race, random);
  race.screen = SCREEN_TITLE;
  fitTrackCamera();
  let last = performance.now();
  let accumulator = 0;
  const loop = (now) => {
    const frame = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.enter && race.screen === SCREEN_TITLE) {
      input.enter = false;
      startRace(race, makeRandom((Date.now() % 100000) | 0));
    }
    if (input.restart && race.screen !== SCREEN_TITLE) {
      input.restart = false;
      startRace(race, makeRandom((Date.now() % 100000) | 0));
    }
    if (input.pause && race.screen === SCREEN_RACE) {
      input.pause = false;
      race.paused = !race.paused;
    }
    accumulator += frame;
    while (accumulator >= STEP) {
      if (race.screen === SCREEN_COUNTDOWN || race.screen === SCREEN_RACE) {
        stepRace(race, readDrive(input), random, STEP);
      }
      accumulator -= STEP;
    }
    updateCamera(frame);
    updateParticles(frame);
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
