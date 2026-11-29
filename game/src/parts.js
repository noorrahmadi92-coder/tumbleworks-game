// Tumbleworks — Crash Yard: the parts a player can place. Each spawner adds
// particles and sticks to the world and registers one part, so the renderer,
// the scorer and the eraser all see the same thing.
//
// Beams snap their ends to a nearby joint (another part's particle, or an
// anchor) so structures actually connect instead of floating past each
// other. Placement snaps to the 10 px grid so towers stack neatly.

import { CFG } from './config.js';
import { addParticle, addStick, addPart, partCentre, removePart } from './physics.js';

export function snapGrid(v) {
  return Math.round(v / CFG.GRID) * CFG.GRID;
}

// The nearest joint within snap range, or null. Fixed anchors count too.
export function nearestJoint(world, x, y, maxDist = CFG.BEAM_SNAP) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export function addBlock(world, x, y, opts = {}) {
  // The collision square is smaller than the drawn square (48 vs 56): the
  // drawn corners overhang the collision points by 4 px, so two stacked
  // blocks look flush while their collision corners rest 8 px apart.
  const s = 24;
  const r = 4;
  const mass = opts.mass ?? CFG.BLOCK_MASS;
  const tl = addParticle(world, x - s, y - s, r, mass, { kind: 'wood' });
  const tr = addParticle(world, x + s, y - s, r, mass, { kind: 'wood' });
  const br = addParticle(world, x + s, y + s, r, mass, { kind: 'wood' });
  const bl = addParticle(world, x - s, y + s, r, mass, { kind: 'wood' });
  const sticks = [
    addStick(world, tl, tr, { kind: 'wood', width: 8 }),
    addStick(world, tr, br, { kind: 'wood', width: 8 }),
    addStick(world, br, bl, { kind: 'wood', width: 8 }),
    addStick(world, bl, tl, { kind: 'wood', width: 8 }),
    addStick(world, tl, br, { kind: 'wood', width: 4 }),
    addStick(world, tr, bl, { kind: 'wood', width: 4 }),
  ];
  const part = addPart(
    world,
    'block',
    [tl.id, tr.id, br.id, bl.id],
    sticks.map((st) => st.id),
    { label: 'Block', star: !!opts.star, isTarget: !!opts.isTarget },
  );
  part.home = partCentre(world, part);
  part.size = CFG.BLOCK_SIZE;
  return part;
}

export function addBeam(world, x1, y1, x2, y2, opts = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < CFG.BEAM_MIN_LEN) return null;
  // Snap each end to a nearby joint when one is close; otherwise plant a
  // fresh particle there. Snapping is what lets beams join blocks, wheels
  // and anchors into one structure.
  let a = nearestJoint(world, x1, y1);
  if (!a) a = addParticle(world, x1, y1, 6, 0.5, { kind: 'beam' });
  let b = nearestJoint(world, x2, y2);
  if (!b) b = addParticle(world, x2, y2, 6, 0.5, { kind: 'beam' });
  if (a.id === b.id) return null;
  const stick = addStick(world, a, b, {
    kind: 'beam',
    breakAt: CFG.BEAM_BREAK,
    width: 7,
  });
  const part = addPart(world, 'beam', [a.id, b.id], [stick.id], { label: 'Beam' });
  part.home = partCentre(world, part);
  return part;
}

export function addWheel(world, x, y) {
  const p = addParticle(world, x, y, CFG.WHEEL_R, CFG.WHEEL_MASS, {
    kind: 'wheel',
    friction: CFG.WHEEL_FRICTION,
  });
  const part = addPart(world, 'wheel', [p.id], [], { label: 'Wheel' });
  part.home = partCentre(world, part);
  part.angle = 0;
  return part;
}

export function addBall(world, x, y) {
  const p = addParticle(world, x, y, CFG.BALL_R, CFG.BALL_MASS, {
    kind: 'ball',
    friction: CFG.BALL_FRICTION,
  });
  const part = addPart(world, 'ball', [p.id], [], { label: 'Iron Ball' });
  part.home = partCentre(world, part);
  return part;
}

export function addBomb(world, x, y) {
  const p = addParticle(world, x, y, CFG.BOMB_R, CFG.BOMB_MASS, { kind: 'bomb' });
  const part = addPart(world, 'bomb', [p.id], [], { label: 'Bomb' });
  part.home = partCentre(world, part);
  world.bombs.push({
    id: part.id,
    partId: part.id,
    pid: p.id,
    x,
    y,
    fuse: CFG.BOMB_FUSE,
  });
  return part;
}

export function addAnchor(world, x, y) {
  const p = addParticle(world, x, y, 7, 0, { kind: 'anchor', fixed: true });
  const part = addPart(world, 'anchor', [p.id], [], { label: 'Anchor' });
  part.home = partCentre(world, part);
  return part;
}

// The part whose centre is nearest the point, within reach, or null.
export function partAt(world, x, y, maxDist = 34) {
  let best = null;
  let bestD = maxDist;
  for (const part of world.parts) {
    const c = partCentre(world, part);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      best = part;
      bestD = d;
    }
  }
  return best;
}

export function eraseAt(world, x, y) {
  const part = partAt(world, x, y);
  if (!part) return null;
  // Level furniture (targets, the star) is not the player's to erase.
  if (part.isTarget || part.star) return null;
  removePart(world, part);
  return part;
}
