// The three modes: what the yard starts with, and what counts as winning.
// Tower Takedown: a crate tower with a gold star on top. Bridge the Gap: a
// pit, two bolt anchors, and a motorised wheel that wants the flag. Free
// Build: an empty yard and a quake button.
import { CFG } from './config.js';
import { createWorld, displacedCount, partDisplacement } from './physics.js';
import { addBlock, addWheel, addAnchor } from './parts.js';

export function buildLevel(mode, seed = 7) {
  const world = createWorld(seed);
  const level = {
    mode,
    seed,
    name: '',
    goal: '',
    targets: [],
    star: null,
    wheel: null,
    flag: null,
  };

  if (mode === 'tower') {
    level.name = 'Tower Takedown';
    level.goal = 'Knock every crate and the star down';
    const rows = [
      [852, 900, 948, 996],
      [852, 900, 948, 996],
      [876, 924, 972],
      [900, 948],
      [924],
    ];
    const ys = [616, 568, 520, 472, 424];
    rows.forEach((xs, r) => {
      xs.forEach((x) => {
        level.targets.push(addBlock(world, x, ys[r], { target: true, sleeping: true }));
      });
    });
    level.star = addBlock(world, 924, 384, {
      kind: 'star',
      size: CFG.STAR,
      target: true,
      sleeping: true,
    });
  } else if (mode === 'bridge') {
    level.name = 'Bridge the Gap';
    level.goal = 'Bridge the pit and roll the wheel to the flag';
    world.pit = { ...CFG.PIT };
    level.flag = { x: CFG.FLAG_X, y: CFG.GROUND_Y };
    level.wheel = addWheel(world, 620, CFG.GROUND_Y - CFG.WHEEL_R);
    world.motorPid = level.wheel.pids[0];
    addAnchor(world, 700, 620);
    addAnchor(world, 860, 620);
  } else {
    level.name = 'Free Build';
    level.goal = 'Build tall, then survive the quake (Q)';
    addBlock(world, 300, CFG.GROUND_Y - 24, { player: true });
  }
  return { world, level };
}

export function scoreLevel(world, level) {
  if (level.mode === 'tower') {
    const displaced = displacedCount(world, level.targets);
    const starDown = level.star
      ? partDisplacement(world, level.star) > CFG.STAR_DOWN
      : false;
    const score = displaced * 100 + (starDown ? CFG.STAR_BONUS : 0);
    const done = displaced === level.targets.length && starDown;
    return { score, done, displaced, starDown, total: level.targets.length };
  }
  if (level.mode === 'bridge') {
    const wp = world.particles.find((p) => p.id === level.wheel.pids[0]);
    const done = !!wp && Math.abs(wp.x - level.flag.x) < 50 && wp.y < CFG.GROUND_Y + 10;
    const progress = wp ? Math.max(0, Math.round((wp.x - 620) / 4)) : 0;
    return {
      score: done ? CFG.BRIDGE_WIN : progress,
      done,
      displaced: 0,
      starDown: false,
      total: 0,
    };
  }
  // Free Build: the score is the height of the tallest thing still standing.
  let best = 0;
  for (const part of world.parts) {
    if (!part.player || part.target) continue;
    let top = Infinity;
    for (const pid of part.pids) {
      const p = world.particles.find((q) => q.id === pid);
      if (p) top = Math.min(top, p.y - p.r);
    }
    if (top < Infinity) best = Math.max(best, CFG.GROUND_Y - top);
  }
  return { score: Math.max(0, Math.round(best)), done: false, displaced: 0, starDown: false, total: 0 };
}

export function resetLevel(mode, seed = 7) {
  return buildLevel(mode, seed);
}
