// Tumbleworks — Crash Yard: the main loop. Owns the game state (title /
// build / play / paused), the toolbar and title clicks, the keyboard, the
// score, and the frame loop. The physics lives in physics.js, the drawing
// in render.js; this file only wires them together and to the player.
//
// URL presets: ?shot=start|build|collapse|result&seed=N renders one fixed
// scene for the entry's screenshots and flags window.__shotReady when the
// first frame is drawn. window.__game exposes the live state for the
// headless playtest (and for a human poking at it in devtools).

import { CFG, TOOLS } from './config.js';
import { stepWorld, drainEvents, removePart } from './physics.js';
import { buildLevel, scoreLevel, resetLevel } from './levels.js';
import {
  addBlock,
  addBeam,
  addWheel,
  addBall,
  addBomb,
  addAnchor,
  eraseAt,
  nearestJoint,
  snapGrid,
} from './parts.js';
import { createInput, endFrame } from './input.js';
import {
  createAudio,
  playThud,
  playCreak,
  playBoom,
  playChime,
  playClick,
} from './audio.js';
import { drawGame, toolbarButtons, titleButtons } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7');

let world;
let level;
let state = 'title'; // title | build | play | paused
let tool = 'beam';
let score = 0;
let drag = null; // {x1, y1, x2, y2} while a beam is being dragged
let chimePlayed = false;

if (shotName) {
  const shot = applyShot(shotName, seed);
  if (shot) {
    world = shot.world;
    level = shot.level;
    state = shot.state;
    tool = shot.tool;
    score = shot.score;
    world.playing = state === 'play';
  } else {
    const built = buildLevel('tower', seed);
    world = built.world;
    level = built.level;
  }
} else {
  const built = buildLevel('tower', seed);
  world = built.world;
  level = built.level;
}

function setMode(mode) {
  const built = buildLevel(mode, seed);
  world = built.world;
  level = built.level;
  state = 'build';
  score = 0;
  drag = null;
  chimePlayed = false;
  playClick(audio);
}

function setPlaying(on) {
  world.playing = on;
  state = on ? 'play' : 'paused';
  playClick(audio);
}

function reset() {
  const built = resetLevel(level.mode, seed);
  world = built.world;
  level = built.level;
  state = 'build';
  score = 0;
  drag = null;
  chimePlayed = false;
  playClick(audio);
}

function clearPlayerParts() {
  // Everything the player built goes; the level's own furniture stays.
  for (const part of [...world.parts]) {
    if (level.furniture && level.furniture.has(part.id)) continue;
    if (part.isTarget || part.star) continue;
    removePart(world, part);
  }
  playClick(audio);
}

function quake() {
  world.shake = 700;
  playThud(audio, 1);
}

function placeAt(x, y) {
  const gx = snapGrid(x);
  const gy = snapGrid(y);
  if (gy > CFG.TOOLBAR_Y - 30 || gy < CFG.HUD_H + 20) return;
  if (tool === 'block') addBlock(world, gx, gy);
  else if (tool === 'wheel') addWheel(world, gx, gy);
  else if (tool === 'ball') addBall(world, gx, gy);
  else if (tool === 'bomb') addBomb(world, gx, gy);
  else if (tool === 'anchor') addAnchor(world, gx, gy);
  else if (tool === 'eraser') eraseAt(world, x, y);
  playClick(audio);
}

function hitButton(list, x, y) {
  return list.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

function onClick(x, y) {
  // Title screen: mode buttons first.
  if (state === 'title') {
    const b = hitButton(titleButtons(), x, y);
    if (b) {
      setMode(b.id);
      return;
    }
  }
  // Toolbar: tools and actions.
  const tb = hitButton(toolbarButtons(), x, y);
  if (tb) {
    if (tb.id === 'play') setPlaying(!world.playing);
    else if (tb.id === 'reset') reset();
    else if (tb.id === 'clear') clearPlayerParts();
    else if (tb.id === 'quake') quake();
    else if (tb.id === 'sound') audio.toggleMute();
    else {
      tool = tb.id;
      playClick(audio);
    }
    return;
  }
  // The playfield: place a part (or start a beam drag).
  if (state === 'title') return;
  if (tool === 'beam') {
    const joint = nearestJoint(world, x, y);
    drag = {
      x1: joint ? joint.x : snapGrid(x),
      y1: joint ? joint.y : snapGrid(y),
      x2: x,
      y2: y,
    };
  } else {
    placeAt(x, y);
  }
}

function onRelease(x, y) {
  if (!drag) return;
  const joint = nearestJoint(world, x, y);
  const x2 = joint ? joint.x : snapGrid(x);
  const y2 = joint ? joint.y : snapGrid(y);
  addBeam(world, drag.x1, drag.y1, x2, y2);
  playClick(audio);
  drag = null;
}

function onKeys() {
  for (const t of TOOLS) {
    if (input.pressed[t.key]) tool = t.id;
  }
  if (input.pressed[' ']) {
    if (state !== 'title') setPlaying(!world.playing);
  }
  if (input.pressed.r) reset();
  if (input.pressed.c) clearPlayerParts();
  if (input.pressed.q) quake();
  if (input.pressed.m) audio.toggleMute();
  if (input.pressed.escape) {
    const built = buildLevel('tower', seed);
    world = built.world;
    level = built.level;
    state = 'title';
    score = 0;
  }
}

function update(dt) {
  onKeys();
  if (input.mouseClicked) onClick(input.mouseX, input.mouseY);
  if (drag && input.mouseDown) {
    drag.x2 = input.mouseX;
    drag.y2 = input.mouseY;
  }
  if (input.mouseUp) onRelease(input.mouseX, input.mouseY);

  if (world.playing) {
    stepWorld(world, dt);
    // Wheels spin as they roll.
    for (const part of world.parts) {
      if (part.kind !== 'wheel') continue;
      const p = world.particles.find((q) => q.id === part.pids[0]);
      if (!p) continue;
      const vx = (p.x - p.px) / dt;
      part.angle = (part.angle || 0) + (vx / CFG.WHEEL_R) * dt;
    }
    for (const e of drainEvents(world)) {
      if (e.type === 'thud') playThud(audio, e.strength);
      else if (e.type === 'creak') playCreak(audio);
      else if (e.type === 'boom') playBoom(audio);
    }
    const s = scoreLevel(world, level);
    score = s.score;
    if (s.done && !level.done) {
      level.done = true;
      level.result = s.label;
      level.score = s.score;
      if (!chimePlayed) {
        playChime(audio);
        chimePlayed = true;
      }
    }
    if (s.label) level.result = level.done ? level.result : s.label;
  }
}

let last = performance.now();
let acc = 0;
let frames = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= CFG.DT) {
    update(CFG.DT);
    acc -= CFG.DT;
  }
  drawGame(ctx, world, level, {
    state,
    tool,
    score,
    drag,
    worldPlaying: world.playing,
  });
  endFrame(input);
  frames += 1;
  if (frames === 1) window.__shotReady = true;
  requestAnimationFrame(frame);
}

// Headless playtest hooks: state in, no DOM needed to read it out.
window.__game = {
  get state() {
    return state;
  },
  get tool() {
    return tool;
  },
  set tool(t) {
    tool = t;
  },
  get score() {
    return score;
  },
  get world() {
    return world;
  },
  get level() {
    return level;
  },
  setMode,
  setPlaying,
  reset,
  quake,
  placeAt,
};

requestAnimationFrame(frame);
