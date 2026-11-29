// Tumbleworks — Crash Yard: the three modes and what winning means in each.
// A level is a seeded arrangement of furniture in the world plus a goal
// function that turns the physics state into a score and a verdict.
//
// Tower Takedown: a seeded crate tower on the right with a golden star
// block on top. Score = share of tower blocks knocked off their perch,
// +250 for the star, +100 when every block is down.
// Bridge the Gap: a pit in the ground, a flag on the far side, one wheel
// waiting on the near side. Roll the wheel to the flag — the player must
// build the bridge (or the launch) that gets it there.
// Free Build: an empty yard with a quake button. Build tall, shake it,
// score = the height of the tallest part still standing.

import { CFG, MODES } from './config.js';
import { createWorld, partCentre, partDisplacement, displacedCount, sleepPart } from './physics.js';
import { addBlock, addWheel, addBall, addAnchor } from './parts.js';

export function buildLevel(mode, seed) {
  const world = createWorld(seed);
  const level = {
    mode,
    name: MODES[mode].name,
    goal: MODES[mode].goal,
    targets: [],
    star: null,
    wheel: null,
    flag: null,
    done: false,
    result: '',
    score: 0,
    best: 0,
  };
  if (mode === 'tower') buildTower(world, level);
  else if (mode === 'bridge') buildBridge(world, level);
  else buildFree(world, level);
  // Furniture the level placed (never the player's to clear or erase).
  level.furniture = new Set(world.parts.map((p) => p.id));
  return { world, level };
}

function buildTower(world, level) {
  // A tower of crates, 4 wide at the base, tapering to 1, with a golden
  // star block on top. Blocks are placed exactly aligned: a corner resting
  // dead-centre on the edge below has a vertical contact normal, so the
  // tower stands until something hits it. (A seeded wobble here would make
  // the tower creep apart on its own — the physics has no reason to hold
  // a tilted contact still.)
  const baseX = 930;
  const s = CFG.BLOCK_SIZE;
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const count = 4 - Math.min(row, 2);
    const y = CFG.GROUND_Y - s / 2 - row * s;
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - (count - 1) / 2) * s;
      const block = addBlock(world, x, y, { isTarget: true });
      level.targets.push(block);
    }
  }
  // The golden star block crowns the tower.
  const star = addBlock(world, baseX, CFG.GROUND_Y - s / 2 - rows * s, {
    isTarget: true,
    star: true,
  });
  level.targets.push(star);
  level.star = star;
  // The tower sleeps: it stands exactly as placed until the player hits
  // it. (Without this, the stack creeps apart on its own — see physics.js.)
  for (const target of level.targets) sleepPart(world, target);
  // A couple of beams lean against the tower as ready-made weak points.
  addAnchor(world, 700, 180);
  // A starter ball sits on the launch shelf, so PLAY alone does something.
  addBall(world, 180, CFG.GROUND_Y - CFG.BALL_R - 2);
}

function buildBridge(world, level) {
  // A 260 px pit; the flag waits on the far side.
  world.pit = { x0: 620, x1: 880 };
  level.flag = { x: 1010, y: CFG.GROUND_Y };
  // The wheel waits on the near side, and two anchors hang over the pit
  // for beams to bite onto.
  const wheel = addWheel(world, 420, CFG.GROUND_Y - CFG.WHEEL_R - 2);
  level.wheel = wheel;
  addAnchor(world, 620, 300);
  addAnchor(world, 880, 300);
  // A spare ball, in case the player would rather launch than bridge.
  addBall(world, 240, CFG.GROUND_Y - CFG.BALL_R - 2);
}

function buildFree(world, level) {
  // An empty yard: two anchors high up, for hanging contraptions.
  addAnchor(world, 340, 170);
  addAnchor(world, 940, 170);
  level.best = 0;
}

// Score the world for this level. Pure function of world + level state.
export function scoreLevel(world, level) {
  if (level.mode === 'tower') {
    const total = level.targets.length;
    const down = displacedCount(world, level.targets);
    const starDown =
      level.star && partDisplacement(world, level.star) > CFG.DISPLACE_PX;
    let score = Math.round((100 * down) / total);
    if (starDown) score += CFG.STAR_BONUS;
    if (down === total) score += CFG.ALL_DOWN_BONUS;
    const done = down === total;
    const label = done
      ? `TOWER DOWN! ${down}/${total} blocks + star`
      : starDown
        ? `STAR DOWN! ${down}/${total} blocks`
        : `${down}/${total} blocks down`;
    return { score, done, label, down, total, starDown };
  }
  if (level.mode === 'bridge') {
    const wheel = level.wheel;
    if (!wheel) return { score: 0, done: false, label: 'Wheel missing' };
    const c = partCentre(world, wheel);
    const reached =
      level.flag && Math.abs(c.x - level.flag.x) < 60 && c.y < CFG.GROUND_Y - 10;
    const fell = c.y > CFG.GROUND_Y + 40;
    const score = reached ? CFG.BRIDGE_WIN + Math.max(0, 300 - Math.round(world.time) * 5) : 0;
    const label = reached
      ? 'FLAG REACHED! The wheel made it across'
      : fell
        ? 'SPLASH! The wheel fell in the pit — rebuild'
        : 'Roll the wheel to the flag';
    return { score, done: !!reached, label, reached, fell };
  }
  // Free build: tallest standing part after a quake.
  let top = CFG.GROUND_Y;
  for (const part of world.parts) {
    if (part.kind === 'anchor') continue;
    const c = partCentre(world, part);
    if (c.y < top) top = c.y;
  }
  const heightM = Math.max(0, (CFG.GROUND_Y - top) / 100);
  const score = Math.round(heightM * 100);
  if (score > level.best) level.best = score;
  return {
    score: level.best,
    done: false,
    label: `Tallest standing: ${heightM.toFixed(1)} m — best ${level.best}`,
  };
}

// Reset a level to its seeded start (used by R and by the shots).
export function resetLevel(mode, seed) {
  return buildLevel(mode, seed);
}
