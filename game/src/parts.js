// Spawning and erasing parts: every thing the player (or a level) can put
// in the yard. A part is a bag of particles + sticks with a home position,
// so the game can tell how far it has been knocked from where it started.
import { CFG } from './config.js';
import { addParticle, addStick, removePart, partCentre } from './physics.js';

function newPart(w, kind, pids, sids, opts = {}) {
  const part = {
    id: w.nextId++,
    kind,
    pids,
    sids,
    home: { x: 0, y: 0 },
    sleeping: !!opts.sleeping,
    target: !!opts.target,
    player: opts.player !== false,
    size: opts.size || 0,
  };
  w.parts.push(part);
  const c = partCentre(w, part);
  part.home = c;
  for (const pid of pids) {
    const p = w.particles.find((q) => q.id === pid);
    if (p && p.partId === 0) p.partId = part.id;
  }
  if (opts.sleeping) {
    for (const pid of pids) {
      const p = w.particles.find((q) => q.id === pid);
      if (p) p.sleeping = true;
    }
  }
  return part;
}

export function addBlock(w, x, y, opts = {}) {
  const size = opts.size || CFG.BLOCK;
  const h = size / 2;
  const corners = [
    [x - h, y - h],
    [x + h, y - h],
    [x + h, y + h],
    [x - h, y + h],
  ];
  const ps = corners.map(([cx, cy]) => addParticle(w, cx, cy, CFG.BLOCK_R, 1));
  const edges = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [0, 2],
    [1, 3],
  ];
  const sids = edges.map(([a, b]) => addStick(w, ps[a], ps[b], { breakAt: 2 }).id);
  return newPart(w, opts.kind || 'block', ps.map((p) => p.id), sids, {
    ...opts,
    size,
  });
}

export function nearestJoint(w, x, y, radius = CFG.SNAP) {
  let best = null;
  let bestScore = Infinity;
  for (const p of w.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d > radius) continue;
    const score = d - (p.fixed ? 10 : 0); // prefer a bolt over a loose corner
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

export function addBeam(w, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < CFG.BEAM_MIN) return null;
  const a = nearestJoint(w, x1, y1) ?? addParticle(w, snapGrid(x1), snapGrid(y1), 5, 1);
  const b = nearestJoint(w, x2, y2) ?? addParticle(w, snapGrid(x2), snapGrid(y2), 5, 1);
  if (a === b) return null;
  const stick = addStick(w, a, b, { breakAt: 1.25 });
  return newPart(w, 'beam', [a.id, b.id], [stick.id], { size: Math.round(len) });
}

export function addWheel(w, x, y) {
  const p = addParticle(w, x, y, CFG.WHEEL_R, CFG.WHEEL_MASS);
  return newPart(w, 'wheel', [p.id], [], { size: CFG.WHEEL_R * 2 });
}

export function addBall(w, x, y) {
  const p = addParticle(w, x, y, CFG.BALL_R, CFG.BALL_MASS);
  return newPart(w, 'ball', [p.id], [], { size: CFG.BALL_R * 2 });
}

export function addBomb(w, x, y) {
  const p = addParticle(w, x, y, CFG.BOMB_R, 1);
  const part = newPart(w, 'bomb', [p.id], [], { size: CFG.BOMB_R * 2 });
  w.bombs.push({ part, p, fuse: CFG.BOMB_FUSE });
  return part;
}

export function addAnchor(w, x, y) {
  const p = addParticle(w, x, y, 6, 1, { fixed: true });
  return newPart(w, 'anchor', [p.id], [], { size: 12 });
}

export function eraseAt(w, x, y) {
  let best = null;
  let bestD = 46;
  for (const part of w.parts) {
    if (!part.player || part.target) continue; // never erase the goal itself
    const c = partCentre(w, part);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      best = part;
    }
  }
  if (!best) return null;
  removePart(w, best);
  return best;
}

export function snapGrid(v) {
  return Math.round(v / CFG.GRID) * CFG.GRID;
}
