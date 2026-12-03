// Everything the player sees: the track, the cars, the speed of the frame
// and the interface, drawn on one canvas. The camera follows the player's
// car; the HUD stays off the road.
import { CAR, GAME_NAME, KMH_PER_UNIT, RACE, TRACK, TRACK_NAME } from './config.js';
import { TRACK_DATA, trackBounds } from './track.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_RACE, SCREEN_TITLE, formatTime } from './race.js';

export { SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_FINISH };

const GRASS_A = '#2c5d3f';
const GRASS_B = '#27543a';
const ASPHALT = '#3d414d';
const ASPHALT_EDGE = '#2e323d';
const KERB_RED = '#d64541';
const KERB_WHITE = '#f2ede4';

/** Pre-render the whole track once, so every frame is just one image blit. */
export function makeTrackLayer() {
  const bounds = trackBounds();
  const pad = 500;
  const width = Math.ceil(bounds.maxX - bounds.minX + pad * 2);
  const height = Math.ceil(bounds.maxY - bounds.minY + pad * 2);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const ox = pad - bounds.minX;
  const oy = pad - bounds.minY;

  // Grass, mown in stripes.
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = GRASS_B;
  for (let y = 0; y < height; y += 120) ctx.fillRect(0, y, width, 60);
  // A few trees outside the road, so the infield is not a flat green.
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 613) % width;
    const y = (i * 977) % height;
    ctx.fillStyle = '#1f4a2f';
    ctx.beginPath();
    ctx.arc(x, y, 16 + ((i * 7) % 10), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f7a48';
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, 10 + ((i * 5) % 8), 0, Math.PI * 2);
    ctx.fill();
  }

  const path = new Path2D();
  TRACK_DATA.points.forEach(([x, y], i) => {
    if (i === 0) path.moveTo(x + ox, y + oy);
    else path.lineTo(x + ox, y + oy);
  });
  path.closePath();

  // The road: a wide dark band, then the asphalt, then the centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = ASPHALT_EDGE;
  ctx.lineWidth = TRACK.halfWidth * 2 + 14;
  ctx.stroke(path);
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke(path);
  ctx.setLineDash([]);

  // Kerbs on the outside of the corners: short red and white blocks.
  const n = TRACK_DATA.points.length;
  for (let i = 0; i < n; i += 6) {
    const [x, y] = TRACK_DATA.points[i];
    const heading = TRACK_DATA.headings[i];
    const turn = TRACK_DATA.headings[(i + 12) % n] - heading;
    if (Math.abs(turn) < 0.12) continue;
    const side = turn > 0 ? 1 : -1;
    const kx = x + ox + Math.cos(heading + (Math.PI / 2) * side) * (TRACK.halfWidth + 4);
    const ky = y + oy + Math.sin(heading + (Math.PI / 2) * side) * (TRACK.halfWidth + 4);
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0 ? KERB_RED : KERB_WHITE);
    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(heading);
    ctx.fillRect(-14, -7, 28, 14);
    ctx.restore();
  }

  // The start/finish line: a chequered band across the road at sample 0.
  const [sx, sy] = TRACK_DATA.points[0];
  const sh = TRACK_DATA.headings[0];
  ctx.save();
  ctx.translate(sx + ox, sy + oy);
  ctx.rotate(sh + Math.PI / 2);
  for (let row = -2; row < 2; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(-TRACK.halfWidth + col * (TRACK.halfWidth * 2 / 10), row * 8, TRACK.halfWidth * 2 / 10, 8);
    }
  }
  ctx.restore();

  // Corner numbers, so the track reads like a real circuit.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const corners = [20, 90, 160, 230, 300, 370];
  corners.forEach((index, i) => {
    const [x, y] = TRACK_DATA.points[index % n];
    ctx.fillText(`T${i + 1}`, x + ox, y + oy - TRACK.halfWidth - 26);
  });

  return { canvas, ox, oy, width, height };
}

/** Draw one car: a body with a stripe, a windshield, a spoiler and a number. */
function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 6);
  ctx.fill();
  ctx.fillStyle = car.spec.dark;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
  ctx.fill();
  ctx.fillStyle = car.spec.colour;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 2, CAR.length - 4, CAR.width - 4, 6);
  ctx.fill();
  // Nose stripe and windshield.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-2, -CAR.width / 2 + 2, 5, CAR.width - 4);
  ctx.fillStyle = '#1c2433';
  ctx.beginPath();
  ctx.roundRect(-4, -CAR.width / 2 + 4, 9, CAR.width - 8, 3);
  ctx.fill();
  // Spoiler and headlights.
  ctx.fillStyle = car.spec.dark;
  ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 1, 4, CAR.width + 2);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(CAR.length / 2 - 2, -CAR.width / 2 + 3, 2, 4);
  ctx.fillRect(CAR.length / 2 - 2, CAR.width / 2 - 7, 2, 4);
  // Number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), 4, 0);
  ctx.restore();
}

/** The whole world: track, marks, cars and particles, under the camera. */
export function drawWorld(ctx, view, race, layer, particles) {
  const { camera, scale } = view;
  // Grass under everything, so the ground past the track's edge is grass, not void.
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(scale, scale);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(layer.canvas, -layer.ox, -layer.oy);

  // Skid marks.
  ctx.strokeStyle = 'rgba(20,20,24,0.5)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const skid of particles.skids) {
    ctx.globalAlpha = Math.min(1, skid.life);
    ctx.beginPath();
    ctx.moveTo(skid.x - Math.cos(skid.heading) * 10, skid.y - Math.sin(skid.heading) * 10);
    ctx.lineTo(skid.x + Math.cos(skid.heading) * 10, skid.y + Math.sin(skid.heading) * 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // The cars, slowest first so the leader draws on top.
  const cars = [...race.cars].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  for (const car of cars) drawCar(ctx, car);

  // Sparks and dust.
  for (const s of particles.sparks) {
    ctx.fillStyle = `rgba(255, 214, 90, ${Math.min(1, s.life * 2)})`;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  for (const d of particles.dust) {
    ctx.fillStyle = `rgba(214, 196, 160, ${Math.max(0, d.life * 0.4)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Speed streaks at the screen edges, so speed is visible in the frame.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const s of particles.streaks) {
    ctx.globalAlpha = Math.min(1, s.life * 4);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.len, s.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The start lights: three lamps, then green. */
function drawLights(ctx, x, y, lit) {
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 46, y, 17, 0, Math.PI * 2);
    ctx.fillStyle = i < lit ? '#ff3b30' : '#3a0d0b';
    ctx.fill();
    ctx.strokeStyle = '#0b0b0b';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

/** The interface: lap, position, speed, times and the minimap. */
export function drawHud(ctx, view, race) {
  const player = race.cars.find((c) => c.spec.isPlayer);
  if (!player) return;
  const w = view.width;
  const h = view.height;
  ctx.textBaseline = 'alphabetic';

  // Top-left: lap and position.
  panel(ctx, 16, 16, 190, 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 46);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffb37a';
  ctx.fillText(`P${player.position ?? 4} / ${race.cars.length}`, 30, 74);

  // Top-centre: the race name and the track.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${GAME_NAME} — ${TRACK_NAME}`, w / 2, 34);

  // Top-right: race time and best lap.
  panel(ctx, w - 206, 16, 190, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(formatTime(race.time), w - 30, 46);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText(`BEST ${formatTime(player.bestLap)}`, w - 30, 72);

  // Bottom-right: the speed readout.
  const kmh = Math.round(Math.abs(player.speed) * KMH_PER_UNIT);
  panel(ctx, w - 176, h - 96, 160, 80);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(String(kmh), w - 82, h - 40);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffb37a';
  ctx.fillText('km/h', w - 30, h - 40);

  // Bottom-left: the minimap, with every car a dot.
  drawMinimap(ctx, 16, h - 116, 150, 100, race);

  // Centre messages: GO, FINAL LAP, WRONG WAY.
  if (race.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(race.message, w / 2 + 3, 133);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(race.message, w / 2, 130);
  }
  if (player.wrongWay) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#ff5a4e';
    ctx.fillText('WRONG WAY!', w / 2, 168);
  }
  if (race.paused) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED — P to resume', w / 2, h / 2);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawMinimap(ctx, x, y, w, h, race) {
  const bounds = trackBounds();
  const sx = w / (bounds.maxX - bounds.minX);
  const sy = h / (bounds.maxY - bounds.minY);
  const scale = Math.min(sx, sy) * 0.92;
  const ox = x + (w - (bounds.maxX - bounds.minX) * scale) / 2;
  const oy = y + (h - (bounds.maxY - bounds.minY) * scale) / 2;
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK_DATA.points.forEach(([px, py], i) => {
    const mx = ox + (px - bounds.minX) * scale;
    const my = oy + (py - bounds.minY) * scale;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    const mx = ox + (car.x - bounds.minX) * scale;
    const my = oy + (car.y - bounds.minY) * scale;
    ctx.fillStyle = car.spec.colour;
    ctx.beginPath();
    ctx.arc(mx, my, car.spec.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.spec.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The title screen: the name, the track, the controls. */
export function drawTitle(ctx, view, race, layer) {
  drawWorld(ctx, view, race, layer, { skids: [], sparks: [], dust: [], streaks: [] });
  const w = view.width;
  const h = view.height;
  ctx.fillStyle = 'rgba(8, 10, 16, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b35';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(GAME_NAME.toUpperCase(), w / 2, h / 2 - 90);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${TRACK_NAME}  ·  ${RACE.laps} laps  ·  4 cars`, w / 2, h / 2 - 48);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#c8d3de';
  ctx.fillText('Arrows / WASD to drive  ·  Space to drift  ·  P to pause  ·  R to restart', w / 2, h / 2 + 6);
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race', w / 2, h / 2 + 52);
}

/** The countdown: the grid, the lights, the numbers. */
export function drawCountdown(ctx, view, race, layer, particles) {
  drawWorld(ctx, view, race, layer, particles);
  const w = view.width;
  drawLights(ctx, w / 2 - 46, 120, race.countdown > 0 ? 4 - race.countdown : 0);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  const shown = race.countdown > 0 ? String(race.countdown) : 'GO!';
  ctx.fillText(shown, w / 2, 210);
  drawHud(ctx, view, race);
}

/** The results: every car's place, time and best lap. */
export function drawFinish(ctx, view, race, layer) {
  drawWorld(ctx, view, race, layer, { skids: [], sparks: [], dust: [], streaks: [] });
  const w = view.width;
  const h = view.height;
  ctx.fillStyle = 'rgba(8, 10, 16, 0.62)';
  ctx.fillRect(0, 0, w, h);
  const panelW = 520;
  const panelH = 300;
  const x = (w - panelW) / 2;
  const y = (h - panelH) / 2;
  panel(ctx, x, y, panelW, panelH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', w / 2, y + 52);
  ctx.font = 'bold 19px system-ui, sans-serif';
  race.results.forEach((row, i) => {
    const rowY = y + 96 + i * 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.isPlayer ? '#ffb37a' : '#ffffff';
    ctx.fillText(`${row.position}.  ${row.name}`, x + 36, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c8d3de';
    ctx.fillText(`${formatTime(row.totalTime)}   BEST ${formatTime(row.bestLap)}`, x + panelW - 36, rowY);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to race again', w / 2, y + panelH - 24);
}
