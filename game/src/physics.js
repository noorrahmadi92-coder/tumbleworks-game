// Tumbleworks — Crash Yard: the physics core. Verlet particles joined by
// sticks, stepped at a fixed dt from a seeded RNG, so the same seed and the
// same inputs always produce the same collapse. No DOM, no canvas, no
// clock: a plain Node sim can import this file and prove the rules.
//
// A particle is one point with a radius and a mass. A block is four
// particles held by rigid sticks; a beam is two particles with one
// breakable stick; a wheel, ball or bomb is a single heavy particle.
// Circles collide as particles; blocks collide through their corner
// particles, and their edges are solid bars (see solveSegments).

import { CFG } from './config.js';
import { makeRng } from './random.js';

let nextId = 1;

export function createWorld(seed) {
  return {
    seed,
    rng: makeRng(seed),
    time: 0,
    playing: false,
    particles: [],
    sticks: [],
    parts: [],
    bombs: [],
    effects: [],
    events: [],
    pit: null, // {x0, x1} or null: a gap in the ground to bridge
    shake: 0, // quake impulse still to apply, px/s
  };
}

export function addParticle(world, x, y, r, mass, opts = {}) {
  const p = {
    id: nextId++,
    x,
    y,
    px: x,
    py: y,
    r,
    mass,
    invMass: opts.fixed ? 0 : mass > 0 ? 1 / mass : 0,
    fixed: !!opts.fixed,
    friction: opts.friction ?? CFG.GROUND_FRICTION,
    bouncy: !!opts.bouncy,
    kind: opts.kind || 'dot',
    color: opts.color || '#888888',
  };
  world.particles.push(p);
  return p;
}

export function addStick(world, a, b, opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const s = {
    id: nextId++,
    a,
    b,
    rest: Math.hypot(dx, dy),
    breakAt: opts.breakAt ?? Infinity,
    kind: opts.kind || 'stick',
    color: opts.color || '#8a5a28',
    width: opts.width ?? 6,
  };
  world.sticks.push(s);
  return s;
}

export function addPart(world, kind, pids, sids, opts = {}) {
  const part = {
    id: nextId++,
    kind,
    pids,
    sids,
    home: opts.home || null, // [{x, y}] centre at build time, for scoring
    label: opts.label || '',
    star: !!opts.star,
    isTarget: !!opts.isTarget,
    isWheel: kind === 'wheel',
    sleeping: false, // a sleeping part is pinned until something wakes it
  };
  for (const pid of pids) {
    const p = world.particles.find((q) => q.id === pid);
    if (p) p.partId = part.id;
  }
  world.parts.push(part);
  return part;
}

// Pin a part in place until it is woken: its particles stop moving and stop
// being pushed. The tower is built asleep, so it stands exactly as placed
// until the player hits it — no slow creep, no self-collapse.
export function sleepPart(world, part) {
  part.sleeping = true;
  for (const pid of part.pids) {
    const p = world.particles.find((q) => q.id === pid);
    if (p) {
      p.fixed = true;
      p.invMass = 0;
      p.px = p.x;
      p.py = p.y;
    }
  }
}

export function wakePart(world, part) {
  if (!part.sleeping) return;
  part.sleeping = false;
  for (const pid of part.pids) {
    const p = world.particles.find((q) => q.id === pid);
    if (p) {
      p.fixed = false;
      p.invMass = p.mass > 0 ? 1 / p.mass : 0;
    }
  }
}

// A sleeping part wakes when it loses its support (nothing under it any
// more) or when a quake shakes the yard. Checked at the top of every step.
// Support means the ground, or at least two of its particles resting on
// particles below — one corner alone is not enough, a block on one corner tips.
export function wakeUnsupported(world) {
  for (const part of world.parts) {
    if (!part.sleeping) continue;
    let supported = false;
    let held = 0;
    for (const pid of part.pids) {
      const p = world.particles.find((q) => q.id === pid);
      if (!p) continue;
      if (p.y + p.r >= CFG.GROUND_Y - 12) {
        supported = true;
        break;
      }
      for (const q of world.particles) {
        if (q.partId === part.id) continue;
        if (q.y <= p.y) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < p.r + q.r + 14) {
          held += 1;
          break;
        }
      }
    }
    if (!supported && held >= 2) supported = true;
    if (!supported) wakePart(world, part);
  }
  if (world.shake !== 0) {
    for (const part of world.parts) wakePart(world, part);
  }
}

export function partCentre(world, part) {
  let x = 0;
  let y = 0;
  let n = 0;
  for (const pid of part.pids) {
    const p = world.particles.find((q) => q.id === pid);
    if (!p) continue;
    x += p.x;
    y += p.y;
    n += 1;
  }
  return n === 0 ? { x: 0, y: 0 } : { x: x / n, y: y / n };
}

export function removePart(world, part) {
  const pids = new Set(part.pids);
  const sids = new Set(part.sids);
  world.particles = world.particles.filter((p) => !pids.has(p.id));
  world.sticks = world.sticks.filter(
    (s) => !sids.has(s.id) && !pids.has(s.a.id) && !pids.has(s.b.id),
  );
  world.parts = world.parts.filter((q) => q.id !== part.id);
  world.bombs = world.bombs.filter((b) => b.partId !== part.id);
}

// One fixed step. Deterministic: reads only world state and the seeded RNG.
export function stepWorld(world, dt = CFG.DT) {
  world.time += dt;
  world.partById = new Map(world.parts.map((p) => [p.id, p]));
  wakeUnsupported(world);

  // Quake: one sideways shove shared across the whole yard.
  if (world.shake !== 0) {
    const kick = world.shake * dt;
    for (const p of world.particles) {
      if (!p.fixed) p.px -= kick;
    }
    world.shake *= 0.86;
    if (Math.abs(world.shake) < 1) world.shake = 0;
  }

  // Integrate: verlet with gravity and a whisper of air drag.
  const gStep = CFG.GRAVITY * dt * dt;
  for (const p of world.particles) {
    if (p.fixed) continue;
    const vx = (p.x - p.px) * CFG.DAMPING;
    const vy = (p.y - p.py) * CFG.DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + gStep;
  }

  // Bombs tick down, then go off.
  for (const bomb of [...world.bombs]) {
    bomb.fuse -= dt;
    if (bomb.fuse <= 0) {
      detonate(world, bomb);
    }
  }

  // Constraints, several passes: sticks, then ground, walls, circles and
  // block edges (a corner resting on an edge is what lets crates stack).
  for (const p of world.particles) {
    p.contact = false;
    p.cnx = 0;
    p.cny = 0;
  }
  for (let i = 0; i < CFG.ITERATIONS; i++) {
    solveSticks(world);
    solveGround(world);
    solveWalls(world);
    solveCircles(world);
    solveSegments(world);
  }

  // Project out velocity into a contact surface. A resting load's velocity
  // grows step by step otherwise: gravity adds it, the sticks preserve it
  // (they only move positions), and only the ground kills it for the
  // particles actually touching the ground — the ones above keep sinking
  // until the stack compresses and tips. Killing the into-surface velocity
  // for every contacting particle is what lets a tower stand.
  for (const p of world.particles) {
    if (!p.contact || p.fixed) continue;
    const vn = (p.x - p.px) * p.cnx + (p.y - p.py) * p.cny;
    if (vn < 0) {
      p.px += p.cnx * vn;
      p.py += p.cny * vn;
    }
  }

  // Support projection: a part that rests on something is supported as a
  // whole. The free corners of a resting block accumulate downward velocity
  // through their sticks (nothing touches them to kill it), and that churns
  // the stack apart from the inside. So when any particle of a part is in
  // contact, the into-support velocity of every particle of that part goes.
  const byId = new Map(world.particles.map((p) => [p.id, p]));
  for (const part of world.parts) {
    let nx = 0;
    let ny = 0;
    let n = 0;
    for (const pid of part.pids) {
      const p = byId.get(pid);
      if (p && p.contact) {
        nx += p.cnx;
        ny += p.cny;
        n += 1;
      }
    }
    if (n === 0) continue;
    const len = Math.hypot(nx, ny);
    if (len === 0) continue;
    nx /= len;
    ny /= len;
    for (const pid of part.pids) {
      const p = byId.get(pid);
      if (!p || p.fixed) continue;
      const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
      if (vn < 0) {
        p.px += nx * vn;
        p.py += ny * vn;
      }
    }
  }

  // Settle damping: a slow particle that is touching something stops
  // creeping. A point load on a plank tips the plank by numerical noise
  // alone, and without this the tower walks itself apart at rest. Fast
  // motion is untouched, so impacts and collapses play out normally, and
  // a falling particle (no contact yet) is never damped.
  for (const p of world.particles) {
    if (!p.contact || p.fixed) continue;
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    if (Math.hypot(vx, vy) < 0.05) {
      p.px = p.x - vx * 0.5;
      p.py = p.y - vy * 0.5;
    }
  }

  // A stick stretched past its limit snaps. Blocks are rigid (Infinity);
  // beams break, which is how towers come down.
  for (const s of [...world.sticks]) {
    if (s.breakAt === Infinity) continue;
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist > s.rest * s.breakAt) {
      world.sticks = world.sticks.filter((q) => q.id !== s.id);
      for (const part of world.parts) {
        part.sids = part.sids.filter((id) => id !== s.id);
      }
      world.events.push({ type: 'creak' });
      spawnDust(world, (s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, 6);
    }
  }

  updateEffects(world, dt);
}

function solveSticks(world) {
  for (const s of world.sticks) {
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) continue;
    const diff = (dist - s.rest) / dist;
    const wSum = s.a.invMass + s.b.invMass;
    if (wSum === 0) continue;
    const wa = s.a.invMass / wSum;
    const wb = s.b.invMass / wSum;
    // Move the previous position by the same delta: a constraint correction
    // is not a velocity, and leaving px behind would inject energy.
    const ax = dx * diff * wa;
    const ay = dy * diff * wa;
    const bx = dx * diff * wb;
    const by = dy * diff * wb;
    s.a.x += ax;
    s.a.y += ay;
    s.a.px += ax;
    s.a.py += ay;
    s.b.x -= bx;
    s.b.y -= by;
    s.b.px -= bx;
    s.b.py -= by;
  }
}

function onGround(world, x) {
  if (!world.pit) return true;
  return x < world.pit.x0 || x > world.pit.x1;
}

function solveGround(world) {
  for (const p of world.particles) {
    if (p.fixed) continue;
    if (!onGround(world, p.x)) continue;
    if (p.y + p.r > CFG.GROUND_Y) {
      p.contact = true;
      p.cnx = 0;
      p.cny = -1;
      // How hard did it land? That decides the thud.
      const vy = p.y - p.py;
      const speed = Math.abs(vy) / CFG.DT;
      if (speed > CFG.REST_THRESHOLD) {
        world.events.push({ type: 'thud', strength: Math.min(1, speed / 900) });
        spawnDust(world, p.x, CFG.GROUND_Y, 3);
      }
      p.y = CFG.GROUND_Y - p.r;
      p.py = p.y;
      // Friction: bleed off some horizontal speed on contact.
      const vx = p.x - p.px;
      p.px = p.x - vx * (1 - p.friction);
    }
  }
}

function solveWalls(world) {
  for (const p of world.particles) {
    if (p.fixed) continue;
    if (p.x - p.r < CFG.LEFT_WALL) {
      p.x = CFG.LEFT_WALL + p.r;
      p.px = p.x;
    }
    if (p.x + p.r > CFG.RIGHT_WALL) {
      p.x = CFG.RIGHT_WALL - p.r;
      p.px = p.x;
    }
    if (p.y - p.r < CFG.HUD_H) {
      p.y = CFG.HUD_H + p.r;
      p.py = p.y;
    }
  }
}

function solveCircles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      // A fast impact wakes a sleeping part: a ball smashing into the
      // tower must bring it down, not bounce off a statue.
      {
        const rvx = b.x - b.px - (a.x - a.px);
        const rvy = b.y - b.py - (a.y - a.py);
        const relSpeed = Math.hypot(rvx, rvy) / CFG.DT;
        if (relSpeed > 60) {
          if (a.partId) {
            const pa = world.partById.get(a.partId);
            if (pa && pa.sleeping) wakePart(world, pa);
          }
          if (b.partId) {
            const pb = world.partById.get(b.partId);
            if (pb && pb.sleeping) wakePart(world, pb);
          }
        }
      }
      a.contact = true;
      b.contact = true;
      const dist = Math.sqrt(d2);
      const nx = dx / dist;
      const ny = dy / dist;
      a.cnx = -nx;
      a.cny = -ny;
      b.cnx = nx;
      b.cny = ny;
      const overlap = (min - dist) / dist;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const wa = a.invMass / wSum;
      const wb = b.invMass / wSum;
      const ax = dx * overlap * wa;
      const ay = dy * overlap * wa;
      const bx = dx * overlap * wb;
      const by = dy * overlap * wb;
      a.x -= ax;
      a.y -= ay;
      a.px -= ax;
      a.py -= ay;
      b.x += bx;
      b.y += by;
      b.px += bx;
      b.py += by;
      // Kill the approach velocity along the contact normal, or a fast
      // particle tunnels through the other one on the next step.
      const rvx = b.x - b.px - (a.x - a.px);
      const rvy = b.y - b.py - (a.y - a.py);
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const kill = vn;
        a.px -= nx * kill * wb;
        a.py -= ny * kill * wb;
        b.px += nx * kill * wa;
        b.py += ny * kill * wa;
      }
    }
  }
}

function solveSegments(world) {
  // Every block edge is a solid bar: any particle that is not part of the
  // block is pushed out of it. Without this, crates only touch at their
  // corners and a stacked tower falls over on its own.
  for (const part of world.parts) {
    if (part.kind !== 'block' && part.kind !== 'beam') continue;
    const pts = part.pids.map((id) => world.particles.find((p) => p.id === id));
    if (pts.some((p) => !p)) continue;
    // Blocks are four solid edges; a beam is one solid edge, so a wheel
    // can roll across a bridge the player built.
    const edges =
      part.kind === 'block'
        ? [
            [0, 1],
            [1, 2],
            [2, 3],
            [3, 0],
          ]
        : [[0, 1]];
    const edgeR = part.kind === 'block' ? 4 : 3;
    for (const [i, j] of edges) {
      const a = pts[i];
      const b = pts[j];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const len2 = abx * abx + aby * aby;
      if (len2 === 0) continue;
      for (const p of world.particles) {
        if (part.pids.includes(p.id)) continue;
        let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = a.x + abx * t;
        const cy = a.y + aby * t;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.hypot(dx, dy);
        const min = p.r + edgeR;
        if (dist >= min || dist === 0) continue;
        // A fast impact wakes a sleeping part (see solveCircles).
        {
          const evx = (a.x - a.px) * (1 - t) + (b.x - b.px) * t;
          const evy = (a.y - a.py) * (1 - t) + (b.y - b.py) * t;
          const relSpeed = Math.hypot(p.x - p.px - evx, p.y - p.py - evy) / CFG.DT;
          if (relSpeed > 60) {
            if (p.partId) {
              const pp = world.partById.get(p.partId);
              if (pp && pp.sleeping) wakePart(world, pp);
            }
            if (part.sleeping) wakePart(world, part);
          }
        }
        p.contact = true;
        a.contact = true;
        b.contact = true;
        p.cnx = dx / dist;
        p.cny = dy / dist;
        a.cnx = dx / dist;
        a.cny = dy / dist;
        b.cnx = dx / dist;
        b.cny = dy / dist;
        const overlap = (min - dist) / dist;
        const wP = p.invMass;
        const wE = (a.invMass + b.invMass) / 2;
        const wSum = wP + wE;
        if (wSum === 0) continue;
        const pushP = overlap * (wP / wSum);
        const pushE = overlap * (wE / wSum);
        const mx = dx * pushP;
        const my = dy * pushP;
        p.x += mx;
        p.y += my;
        p.px += mx;
        p.py += my;
        const ex = dx * pushE;
        const ey = dy * pushE;
        a.x -= ex * (1 - t);
        a.y -= ey * (1 - t);
        a.px -= ex * (1 - t);
        a.py -= ey * (1 - t);
        b.x -= ex * t;
        b.y -= ey * t;
        b.px -= ex * t;
        b.py -= ey * t;
        // Kill the approach velocity along the contact normal, split by
        // mass between the particle and the edge — the same rule as circle
        // contact. Without this, a resting load's velocity grows step by
        // step (gravity keeps adding it, nothing removes it) and the
        // supporting block compresses until it tips over.
        const nx0 = dx / dist;
        const ny0 = dy / dist;
        const evx0 = (a.x - a.px) * (1 - t) + (b.x - b.px) * t;
        const evy0 = (a.y - a.py) * (1 - t) + (b.y - b.py) * t;
        const vn0 = (p.x - p.px - evx0) * nx0 + (p.y - p.py - evy0) * ny0;
        if (vn0 < 0) {
          p.px += nx0 * vn0 * (wE / wSum);
          p.py += ny0 * vn0 * (wE / wSum);
          a.px -= nx0 * vn0 * (wP / wSum) * (1 - t);
          a.py -= ny0 * vn0 * (wP / wSum) * (1 - t);
          b.px -= nx0 * vn0 * (wP / wSum) * t;
          b.py -= ny0 * vn0 * (wP / wSum) * t;
        }
        // Tangential friction: a corner resting on an edge should not creep
        // sideways off it. Damp the particle's sliding velocity along the
        // edge; wheels keep almost none, so they still roll.
        const nx = nx0;
        const ny = ny0;
        const tx = -ny;
        const ty = nx;
        const evx = (a.x - a.px) * (1 - t) + (b.x - b.px) * t;
        const evy = (a.y - a.py) * (1 - t) + (b.y - b.py) * t;
        const rvx = p.x - p.px - evx;
        const rvy = p.y - p.py - evy;
        const vt = rvx * tx + rvy * ty;
        const mu = p.kind === 'wheel' ? 0.02 : 0.3;
        const damp = vt * mu;
        p.px += tx * damp;
        p.py += ty * damp;
      }
    }
  }
}

export function detonate(world, bomb) {
  world.bombs = world.bombs.filter((b) => b.id !== bomb.id);
  const bp = world.particles.find((p) => p.id === bomb.pid);
  const bx = bp ? bp.x : bomb.x;
  const by = bp ? bp.y : bomb.y;
  // The bomb itself is gone.
  if (bp) {
    world.particles = world.particles.filter((p) => p.id !== bp.id);
    for (const part of world.parts) {
      part.pids = part.pids.filter((id) => id !== bp.id);
    }
    world.parts = world.parts.filter((part) => part.id !== bomb.partId);
  }
  world.events.push({ type: 'boom' });
  world.effects.push({ kind: 'flash', x: bx, y: by, life: 0, ttl: 0.25 });
  spawnDust(world, bx, by, 18);
  // A blast wakes every sleeping part nearby.
  for (const part of world.parts) {
    if (!part.sleeping) continue;
    const c = partCentre(world, part);
    if (Math.hypot(c.x - bx, c.y - by) < CFG.BOMB_RADIUS * 1.5) wakePart(world, part);
  }
  // Radial kick: closer parts fly harder, fixed anchors do not move.
  for (const p of world.particles) {
    if (p.fixed) continue;
    const dx = p.x - bx;
    const dy = p.y - by;
    const d = Math.hypot(dx, dy);
    if (d > CFG.BOMB_RADIUS || d === 0) continue;
    const force = CFG.BOMB_POWER * (1 - d / CFG.BOMB_RADIUS) * CFG.DT;
    p.px -= (dx / d) * force;
    p.py -= (dy / d) * force;
  }
  // Sticks near the blast snap.
  for (const s of [...world.sticks]) {
    if (s.breakAt === Infinity) continue;
    const mx = (s.a.x + s.b.x) / 2;
    const my = (s.a.y + s.b.y) / 2;
    if (Math.hypot(mx - bx, my - by) < CFG.BOMB_RADIUS * 0.7) {
      world.sticks = world.sticks.filter((q) => q.id !== s.id);
      for (const part of world.parts) {
        part.sids = part.sids.filter((id) => id !== s.id);
      }
    }
  }
}

export function spawnDust(world, x, y, n) {
  for (let i = 0; i < n; i++) {
    world.effects.push({
      kind: 'dust',
      x: x + (world.rng ? world.rng.range(-8, 8) : 0),
      y: y + (world.rng ? world.rng.range(-6, 6) : 0),
      vx: world.rng ? world.rng.range(-40, 40) : 0,
      vy: world.rng ? world.rng.range(-70, -10) : -30,
      life: 0,
      ttl: world.rng ? world.rng.range(0.4, 0.9) : 0.6,
      size: world.rng ? world.rng.range(3, 8) : 5,
    });
  }
}

function updateEffects(world, dt) {
  for (const e of world.effects) {
    e.life += dt;
    if (e.kind === 'dust') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.vy += 60 * dt;
    }
  }
  world.effects = world.effects.filter((e) => e.life < e.ttl);
}

// How far a part's centre has moved from where it was built.
export function partDisplacement(world, part) {
  if (!part.home) return 0;
  const c = partCentre(world, part);
  return Math.hypot(c.x - part.home.x, c.y - part.home.y);
}

export function displacedCount(world, parts) {
  let n = 0;
  for (const part of parts) {
    if (partDisplacement(world, part) > CFG.DISPLACE_PX) n += 1;
  }
  return n;
}

// Drain this frame's sound events (thuds, creaks, booms) for the audio layer.
export function drainEvents(world) {
  const out = world.events;
  world.events = [];
  return out;
}
