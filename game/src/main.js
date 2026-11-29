// Tumbleworks — Crash Yard: game loop, states and scoring. The loop steps
// the world once a frame while playing, re-scores, and flips to the result
// screen the moment a goal is met.
import { CFG } from './config.js';
import { buildLevel, scoreLevel } from './levels.js';
import { stepWorld, removePart } from './physics.js';
import { attachInput } from './input.js';
import { drawGame, MODE_CARDS, RESULT_BUTTONS, ACTION_BUTTONS } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, setMuted, playWin } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

const game = {
  canvas,
  state: 'title',
  mode: 'tower',
  seed,
  world: null,
  level: null,
  score: 0,
  info: null,
  tool: 'block',
  mouse: { x: 0, y: 0, down: false },
  beamDrag: null,
  muted: false,
  holdResult: false, // a screenshot preset may freeze a mid-collapse frame

  setMode(m, s = seed) {
    const { world, level } = buildLevel(m, s);
    this.world = world;
    this.level = level;
    this.mode = m;
    this.score = 0;
    this.info = null;
    this.beamDrag = null;
    this.state = 'build';
    world.playing = false;
  },

  setPlaying(b) {
    if (this.state !== 'build' && this.state !== 'play') return;
    if (b) ensureAudio();
    this.world.playing = b;
    this.state = b ? 'play' : 'build';
  },

  reset() {
    this.setMode(this.mode);
  },

  clearPlayer() {
    if (!this.world) return;
    for (const part of [...this.world.parts]) {
      if (part.player && !part.target) removePart(this.world, part);
    }
    this.score = scoreLevel(this.world, this.level).score;
  },

  quake() {
    if (this.state === 'play' && this.world) this.world.shake = 1400;
  },

  toTitle() {
    this.state = 'title';
    if (this.world) this.world.playing = false;
  },

  toggleMute() {
    this.muted = !this.muted;
    setMuted(this.muted);
  },

  modeCardAt(x, y) {
    for (const c of MODE_CARDS) {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c.mode;
    }
    return null;
  },

  resultButtonAt(x, y) {
    for (const b of RESULT_BUTTONS) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  },

  actionButtonAt(x, y) {
    for (const b of ACTION_BUTTONS) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  },
};

window.__game = game;

// Start on the tower level behind the title screen, so the title shows the
// yard waiting under it.
game.setMode('tower');
game.state = 'title';
game.world.playing = false;

attachInput(game);

if (params.has('shot')) applyShot(game, params);

let ready = false;
function frame() {
  requestAnimationFrame(frame);
  if (game.state === 'play' && game.world) {
    stepWorld(game.world);
    const s = scoreLevel(game.world, game.level);
    game.score = s.score;
    game.info = s;
    if (s.done && !game.holdResult) {
      game.state = 'result';
      game.world.playing = false;
      playWin();
    }
  }
  if (game.world) {
    game.world.events = game.world.events.filter((e) => game.world.time - e.t < 1.2);
  }
  drawGame(ctx, game);
  if (!ready) {
    ready = true;
    window.__shotReady = true;
  }
}
requestAnimationFrame(frame);
