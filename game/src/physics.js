// Verlet particle + stick engine: the heart of Tumbleworks.
// Particles carry their previous position, so velocity is implicit;
// sticks hold shapes together, circles push each other apart, and the
// ground (with one pit) catches everything that falls on it.
// Nothing here touches the DOM, so the headless sim can import it.
import { CFG } from './config.js';
import { makeRng } from './random.js';

export function createWorld(seed = 1) {
  return {
    seed,
    rng: makeRng(seed),
    particles: [],
    sticks: [],
    parts: [],
    bombs: [],
    events: [],
    playing: true,
    time: 0,
    shake: 0,
    pit: null,
    motorPid: 0,
    nextId: 1,
  };
}

export function addParticle(w, x, y, r, mass, opts = {}) {
  const p = {
    id: w.nextId++,
    x,
    y,
    px: x,
    py: y,
    r,
    mass,
    invMass: opts.fixed ? 0 : 1 / mass,
    fixed: !!opts.fixed,
    sleeping: false,
    partId: 0,
  };
  w.particles.push(p);
  return p;
}

export function addStick(w, a, b, opts = {}) {
  const s = {
    id: w.nextId++,
    a,
    b,
    rest: Math.hypot(b.x - a.x, b.y - a.y),
    breakAt: opts.breakAt ?? 1.5,
  };
  w.sticks.push(s);
  return s;
}

export function partOf(w, partId) {
  return w.parts.find((p) => p.id === partId) ?? null;
}

export function partCentre(w, part) {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const pid of part.pids) {
    const p = w.particles.find((q) => q.id === pid);
    if (p) {
      sx += p.x;
      sy += p.y;
      n += 1;
    }
  }
  if (n === 0) return { x: part.home.x, y: part.home.y };
  return { x: sx / n, y: sy / n };
}

export function partDisplacement(w, part) {
  const c = partCentre(w, part);
  return Math.hypot(c.x - part.home.x, c.y - part.home.y);
}

export function displacedCount(w, parts) {
  let n = 0;
  for (const part of parts) {
    if (partDisplacement(w, part) > CFG.DISPLACE) n += 1;
  }
  return n;
}

export function wakePart(w, part) {
  if (!part || !part.sleeping) return;
  part.sleeping = false;
  for (const pid of part.pids) {
    const p = w.particles.find((q) => q.id === pid);
    if (p) p.sleeping = false;
  }
}

function wakeParticle(w, p) {
  if (!p.sleeping) return;
  p.sleeping = false;
  // Every part that owns this particle wakes with it (a beam shares its
  // endpoint joints with anchors and blocks).
  for (const part of w.parts) {
    if (part.pids.includes(p.id)) wakePart(w, part);
  }
}

export function removePart(w, part) {
  if (!part) return;
  const centre = partCentre(w, part);
  w.parts = w.parts.filter((p) => p !== part);
  const sids = new Set(part.sids);
  w.sticks = w.sticks.filter((s) => !sids.has(s.id));
  w.particles = w.particles.filter((p) => p.partId !== part.id);
  w.bombs = w.bombs.filter((b) => b.part !== part);
  if (w.motorPid && part.pids.includes(w.motorPid)) w.motorPid = 0;
  // Pulling a support out wakes whatever was resting on it.
  for (const other of [...w.parts]) {
    const c = partCentre(w, other);
    if (Math.hypot(c.x - centre.x, c.y - centre.y) < 220) wakePart(w, other);
  }
}

function removeStick(w, s) {
  w.sticks = w.sticks.filter((q) => q !== s);
  for (const part of w.parts) {
    const i = part.sids.indexOf(s.id);
    if (i !== -1) part.sids.splice(i, 1);
  }
}

function solveStick(s) {
  const a = s.a;
  const b = s.b;
  const aHeld = a.fixed || a.sleeping;
  const bHeld = b.fixed || b.sleeping;
  if (aHeld && bHeld) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  const diff = (d - s.rest) / d;
  const wa = aHeld ? 0 : a.invMass;
  const wb = bHeld ? 0 : b.invMass;
  const sum = wa + wb;
  if (sum === 0) return;
  const fa = wa / sum;
  const fb = wb / sum;
  a.x += dx * diff * fa;
  a.y += dy * diff * fa;
  b.x -= dx * diff * fb;
  b.y -= dy * diff * fb;
}

function collideParticles(w) {
  const ps = w.particles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (a.partId !== 0 && a.partId === b.partId) continue; // same part: sticks hold it
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const rs = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rs * rs || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = rs - d;
      const nx = dx / d;
      const ny = dy / d;
      const aHeld = a.fixed || a.sleeping;
      const bHeld = b.fixed || b.sleeping;
      // A fast hit wakes a sleeping part; a gentle touch does not.
      const rvx = (b.x - b.px) - (a.x - a.px);
      const rvy = (b.y - b.py) - (a.y - a.py);
      if (Math.hypot(rvx, rvy) / CFG.DT > CFG.WAKE_SPEED) {
        if (a.sleeping) wakeParticle(w, a);
        if (b.sleeping) wakeParticle(w, b);
      }
      const wa = aHeld ? 0 : a.invMass;
      const wb = bHeld ? 0 : b.invMass;
      const sum = wa + wb;
      if (sum === 0) continue;
      const fa = wa / sum;
      const fb = wb / sum;
      a.x -= nx * overlap * fa;
      a.y -= ny * overlap * fa;
      b.x += nx * overlap * fb;
      b.y += ny * overlap * fb;
    }
  }
}

function collideGround(w) {
  for (const p of w.particles) {
    if (p.fixed || p.sleeping) continue;
    if (p.x < p.r) p.x = p.r;
    if (p.x > CFG.W - p.r) p.x = CFG.W - p.r;
    const inPit = w.pit && p.x > w.pit.x0 && p.x < w.pit.x1;
    if (!inPit && p.y + p.r > CFG.GROUND_Y) {
      p.y = CFG.GROUND_Y - p.r;
      if (p.py > p.y) p.py = p.y; // kill the downward speed: it rests
      p.px = p.x - (p.x - p.px) * CFG.GROUND_FRICTION;
    }
  }
}

function detonate(w, bomb) {
  const idx = w.bombs.indexOf(bomb);
  if (idx >= 0) w.bombs.splice(idx, 1);
  const cx = bomb.p.x;
  const cy = bomb.p.y;
  w.events.push({ type: 'boom', x: cx, y: cy, t: w.time });
  for (const p of w.particles) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d = Math.hypot(dx, dy);
    if (d === 0 || d > CFG.BOMB_RADIUS) continue;
    const speed = CFG.BOMB_POWER * (1 - d / CFG.BOMB_RADIUS);
    const nx = dx / d;
    const ny = dy / d;
    if (p.sleeping) wakeParticle(w, p);
    if (!p.fixed) {
      p.px -= nx * speed * CFG.DT;
      p.py -= ny * speed * CFG.DT;
    }
  }
  for (const part of [...w.parts]) {
    const c = partCentre(w, part);
    if (Math.hypot(c.x - cx, c.y - cy) < CFG.BOMB_WAKE) wakePart(w, part);
  }
  if (bomb.part) removePart(w, bomb.part);
}

export function stepWorld(w) {
  if (!w.playing) return;
  w.time += CFG.DT;
  const dt = CFG.DT;
  const dt2 = dt * dt;
  if (w.shake > 0.5) w.shake *= 0.96;
  else w.shake = 0;
  const shakeA = w.shake > 0 ? w.shake * Math.sin(w.time * 10) : 0;

  for (const p of w.particles) {
    if (p.fixed || p.sleeping) continue;
    const vx = (p.x - p.px) * CFG.AIR_DAMP;
    const vy = (p.y - p.py) * CFG.AIR_DAMP;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + shakeA * dt2;
    p.y += vy + CFG.GRAVITY * dt2;
  }

  // The bridge cart's little motor: it creeps right until it rolls free.
  if (w.motorPid) {
    const p = w.particles.find((q) => q.id === w.motorPid);
    if (p && !p.fixed && !p.sleeping) {
      const vx = (p.x - p.px) / dt;
      if (vx < 85) p.px -= 260 * dt2;
    }
  }

  for (const bomb of [...w.bombs]) {
    bomb.fuse -= dt;
    if (bomb.fuse <= 0) detonate(w, bomb);
  }

  for (let it = 0; it < CFG.STICK_ITERS; it++) {
    for (const s of w.sticks) solveStick(s);
  }
  for (const s of [...w.sticks]) {
    const d = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    if (d > s.rest * s.breakAt) {
      removeStick(w, s);
      w.events.push({ type: 'snap', x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2, t: w.time });
    }
  }

  for (let it = 0; it < CFG.COLLIDE_ITERS; it++) collideParticles(w);
  collideGround(w);
}
