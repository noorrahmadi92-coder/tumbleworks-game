// Tumbleworks — Crash Yard: the four screenshot scenes. Each one builds a
// fixed, seeded world and (for the action shots) steps the simulation a
// fixed number of times, so a screenshot is the same render every time it
// is taken. The main loop calls applyShot once at load when the URL carries
// ?shot=<name>&seed=<n>; it returns the UI state the shot wants.
//
// 1-start: title over a tower scene, toolbar on show.
// 2-build: a half-built bridge + cart, Beam tool selected, build mode.
// 3-collapse: tower mid-collapse — a ball has just smashed in, beams are
//   snapping, crates are in the air.
// 4-result: the goal-complete panel over a flattened tower, star down.

import { CFG } from './config.js';
import { stepWorld } from './physics.js';
import { buildLevel, scoreLevel } from './levels.js';
import { addBlock, addBeam, addWheel, addBall, addBomb, addAnchor } from './parts.js';

export const SHOTS = ['start', 'build', 'collapse', 'result'];

export function applyShot(name, seed) {
  if (name === 'start') return shotStart(seed);
  if (name === 'build') return shotBuild(seed);
  if (name === 'collapse') return shotCollapse(seed);
  if (name === 'result') return shotResult(seed);
  return null;
}

function shotStart(seed) {
  const { world, level } = buildLevel('tower', seed);
  // A demo contraption on the left: ramp beams, a cart and a ball, frozen
  // before play so the title reads over a built scene.
  addAnchor(world, 250, 300);
  addBeam(world, 250, 300, 420, 430);
  addBeam(world, 420, 430, 560, 470);
  addBlock(world, 480, 420);
  addWheel(world, 380, CFG.GROUND_Y - 26);
  addWheel(world, 520, CFG.GROUND_Y - 26);
  addBall(world, 200, CFG.GROUND_Y - 22);
  return { world, level, state: 'title', tool: 'beam', score: 0 };
}

function shotBuild(seed) {
  const { world, level } = buildLevel('bridge', seed);
  // Half a bridge: two beams across the pit, a cart waiting to roll, and
  // the Beam tool in hand.
  addBeam(world, 620, 300, 700, 470);
  addBeam(world, 700, 470, 780, 560);
  addBeam(world, 780, 560, 880, 300);
  addBlock(world, 480, CFG.GROUND_Y - 28);
  addWheel(world, 420, CFG.GROUND_Y - 26);
  addWheel(world, 560, CFG.GROUND_Y - 26);
  return { world, level, state: 'build', tool: 'beam', score: 0 };
}

function shotCollapse(seed) {
  const { world, level } = buildLevel('tower', seed);
  // A heavy ball hurled at the tower + a bomb at its base, then 50 fixed
  // steps of physics: crates in the air, beams snapping, star tipping.
  const ball = addBall(world, 620, 300);
  const bp = world.particles.find((p) => p.id === ball.pids[0]);
  bp.px = bp.x - 260 * CFG.DT; // launch it rightwards, fast
  bp.py = bp.y - 60 * CFG.DT;
  addBomb(world, 900, CFG.GROUND_Y - 40);
  const bomb = world.bombs[world.bombs.length - 1];
  bomb.fuse = 0.45; // goes off mid-flight
  world.playing = true;
  for (let i = 0; i < 50; i++) stepWorld(world);
  const s = scoreLevel(world, level);
  return { world, level, state: 'play', tool: 'ball', score: s.score };
}

function shotResult(seed) {
  const { world, level } = buildLevel('tower', seed);
  // The same smash, run longer, until the tower is flat and the star is
  // down — then the result panel goes up.
  const ball = addBall(world, 620, 280);
  const bp = world.particles.find((p) => p.id === ball.pids[0]);
  bp.px = bp.x - 320 * CFG.DT;
  bp.py = bp.y - 80 * CFG.DT;
  addBomb(world, 900, CFG.GROUND_Y - 40);
  world.bombs[world.bombs.length - 1].fuse = 0.4;
  const ball2 = addBall(world, 500, 200);
  const bp2 = world.particles.find((p) => p.id === ball2.pids[0]);
  bp2.px = bp2.x - 380 * CFG.DT;
  world.playing = true;
  for (let i = 0; i < 260; i++) stepWorld(world);
  const s = scoreLevel(world, level);
  level.done = true;
  level.result = s.label;
  level.score = s.score;
  return { world, level, state: 'play', tool: 'ball', score: s.score };
}
