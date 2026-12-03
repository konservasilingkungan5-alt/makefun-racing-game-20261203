// The circuit: a smooth closed loop through the control points, sampled into
// a polyline the game steers by, measures progress on and draws.
import { TRACK, TRACK_POINTS } from './config.js';

/** One Catmull-Rom point between p1 and p2, pulled by p0 and p3. */
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/** Sample the closed spline into evenly spaced points with headings. */
function sampleTrack() {
  const n = TRACK_POINTS.length;
  const raw = [];
  const perSegment = 40;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let k = 0; k < perSegment; k += 1) raw.push(splinePoint(p0, p1, p2, p3, k / perSegment));
  }
  // Resample to even spacing so progress is measured in equal steps.
  const lengths = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[raw.length];
  const step = total / TRACK.samples;
  const points = [];
  let j = 0;
  for (let i = 0; i < TRACK.samples; i += 1) {
    const target = i * step;
    while (j < raw.length - 1 && lengths[j + 1] < target) j += 1;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const segLen = lengths[j + 1] - lengths[j] || 1;
    const t = (target - lengths[j]) / segLen;
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  const headings = points.map((_, i) => {
    const a = points[(i - 1 + points.length) % points.length];
    const b = points[(i + 1) % points.length];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  return { points, headings, length: total };
}

export const TRACK_DATA = sampleTrack();

/** Bounding box of the circuit, for the camera and the minimap. */
export function trackBounds() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of TRACK_DATA.points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

/**
 * The nearest sample to a position, with the sideways distance from the
 * centreline. Searches around the last known index, so it stays cheap and
 * never jumps across the track.
 */
export function nearestOnTrack(x, y, hint) {
  const n = TRACK_DATA.points.length;
  let best = hint;
  let bestDist = Infinity;
  for (let k = -12; k <= 12; k += 1) {
    const i = (hint + k + n * 2) % n;
    const [px, py] = TRACK_DATA.points[i];
    const d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  // If the hint was far off (a fresh start, a reset), scan the whole loop once.
  if (bestDist > 400 * 400) {
    for (let i = 0; i < n; i += 1) {
      const [px, py] = TRACK_DATA.points[i];
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
  }
  const [cx, cy] = TRACK_DATA.points[best];
  const heading = TRACK_DATA.headings[best];
  // Sideways offset: positive is to the left of the direction of travel.
  const side = (x - cx) * -Math.sin(heading) + (y - cy) * Math.cos(heading);
  return { index: best, distance: Math.sqrt(bestDist), side, heading };
}

/** Curvature ahead of a sample: how sharp the road turns in the next stretch. */
export function curvatureAhead(index, ahead) {
  const n = TRACK_DATA.points.length;
  const h0 = TRACK_DATA.headings[index];
  const h1 = TRACK_DATA.headings[(index + ahead) % n];
  let turn = h1 - h0;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return turn;
}
