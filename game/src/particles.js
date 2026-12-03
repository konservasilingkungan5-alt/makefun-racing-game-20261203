// The small things that sell speed: skid marks, sparks off the wall, dust
// off the grass and the streaks that rush past at full throttle.
export function makeParticles() {
  return {
    skids: [], // {x, y, heading, life} — dark tyre marks, they linger
    sparks: [], // {x, y, vx, vy, life}
    dust: [], // {x, y, vx, vy, life, size}
    streaks: [], // {x, y, len, life} — speed lines at the screen edge
  };
}

export function addSkid(particles, x, y, heading) {
  const last = particles.skids[particles.skids.length - 1];
  if (last && Math.hypot(last.x - x, last.y - y) < 14) return;
  particles.skids.push({ x, y, heading, life: 1 });
  if (particles.skids.length > 400) particles.skids.shift();
}

export function addSparks(particles, x, y, heading) {
  for (let i = 0; i < 6; i += 1) {
    const a = heading + Math.PI + (Math.random() - 0.5) * 1.6;
    const speed = 120 + Math.random() * 180;
    particles.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.5 });
  }
}

export function addDust(particles, x, y) {
  particles.dust.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.9, size: 5 + Math.random() * 7 });
  if (particles.dust.length > 120) particles.dust.shift();
}

export function addStreak(particles, x, y, len) {
  particles.streaks.push({ x, y, len, life: 0.22 });
}

/** Age every particle by dt; skid marks fade slowly, sparks fast. */
export function stepParticles(particles, dt) {
  for (const s of particles.skids) s.life -= dt * 0.12;
  particles.skids = particles.skids.filter((s) => s.life > 0);
  for (const s of particles.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 0.94;
    s.vy *= 0.94;
    s.life -= dt;
  }
  particles.sparks = particles.sparks.filter((s) => s.life > 0);
  for (const d of particles.dust) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.size += dt * 14;
    d.life -= dt;
  }
  particles.dust = particles.dust.filter((d) => d.life > 0);
  for (const s of particles.streaks) s.life -= dt;
  particles.streaks = particles.streaks.filter((s) => s.life > 0);
}
