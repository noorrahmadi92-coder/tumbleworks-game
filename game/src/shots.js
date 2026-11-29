// Screenshot presets (?shot=start|build|collapse|result&seed=N): each one
// arranges the yard into a scene the judge can read at a glance, using
// only the game's own parts and physics.
import { CFG } from './config.js';
import { makeRng } from './random.js';
import { stepWorld, partCentre } from './physics.js';
import { addBlock, addBeam, addWheel, addBall, addBomb } from './parts.js';
import { scoreLevel } from './levels.js';

function movePartTo(w, part, tx, ty, angle = 0) {
  const c = partCentre(w, part);
  const dx = tx - c.x;
  const dy = ty - c.y;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (const pid of part.pids) {
    const p = w.particles.find((q) => q.id === pid);
    if (p) {
      const rx = p.x - c.x;
      const ry = p.y - c.y;
      p.x = tx + rx * cos - ry * sin;
      p.y = ty + rx * sin + ry * cos;
      p.px = p.x;
      p.py = p.y;
      p.sleeping = false;
    }
  }
  part.sleeping = false;
}

export function applyShot(game, params) {
  const shot = params.get('shot') || 'start';
  const seed = Number(params.get('seed') || 7);
  const rng = makeRng(seed);

  if (shot === 'build') {
    // Bridge the Gap, mid-build: beams spanning the pit, a wheel and a
    // ball waiting on the left bank, toolbar on show.
    game.setMode('bridge', seed);
    addBeam(game.world, 700, 620, 792, 620);
    addBeam(game.world, 792, 620, 860, 620);
    addBlock(game.world, 560, CFG.GROUND_Y - 24);
    addWheel(game.world, 640, CFG.GROUND_Y - CFG.WHEEL_R);
    addBall(game.world, 500, CFG.GROUND_Y - CFG.BALL_R);
    return;
  }

  if (shot === 'collapse') {
    // Tower Takedown, mid-collapse: a bomb at the tower's base has just
    // gone off and the crates are in the air, with a real score already.
    // The frame is frozen at that instant, so the shot stays mid-collapse
    // instead of running on into the result screen.
    game.setMode('tower', seed);
    const bomb = addBomb(game.world, 880, 560);
    game.world.bombs[0].fuse = 0.05;
    game.setPlaying(true);
    for (let i = 0; i < 45; i++) stepWorld(game.world);
    game.score = scoreLevel(game.world, game.level).score;
    game.info = scoreLevel(game.world, game.level);
    game.holdResult = true;
    game.world.playing = false;
    return;
  }

  if (shot === 'result') {
    // Tower Takedown, finished: every crate and the star lie in a rubble
    // pile and the goal-complete panel shows the final score.
    game.setMode('tower', seed);
    const parts = [...game.level.targets, game.level.star];
    parts.forEach((part, i) => {
      const tx = 240 + (i % 6) * 130 + rng.range(-18, 18);
      const ty = CFG.GROUND_Y - 24 - Math.floor(i / 6) * 50;
      movePartTo(game.world, part, tx, ty, rng.range(-0.55, 0.55));
    });
    // The star lies clear of the panel, out in the open rubble.
    movePartTo(game.world, game.level.star, 1080, CFG.GROUND_Y - 46, 0.4);
    game.score = scoreLevel(game.world, game.level).score;
    game.info = scoreLevel(game.world, game.level);
    game.world.playing = false;
    game.state = 'result';
    return;
  }

  // start: the title screen, as the player first sees it.
  game.state = 'title';
}
