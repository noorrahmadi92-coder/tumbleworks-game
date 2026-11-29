// Mouse + keyboard: toolbar picks, canvas places, keys drive the game.
// Every coordinate is converted from CSS pixels to game pixels, so the
// layout works at any window size.
import { CFG } from './config.js';
import { addBlock, addBeam, addWheel, addBall, addBomb, addAnchor, eraseAt, snapGrid } from './parts.js';
import { playClick, playPlace, ensureAudio } from './audio.js';

export const TOOLS = [
  { id: 'block', key: '1', label: 'Wood Block' },
  { id: 'beam', key: '2', label: 'Beam' },
  { id: 'wheel', key: '3', label: 'Wheel' },
  { id: 'ball', key: '4', label: 'Iron Ball' },
  { id: 'bomb', key: '5', label: 'Bomb' },
  { id: 'anchor', key: '6', label: 'Anchor' },
  { id: 'eraser', key: '7', label: 'Eraser' },
];

export const TOOLBAR = {
  y: 654,
  h: 44,
  x0: 8,
  w: 88,
  gap: 6,
};

export function toolRect(i) {
  return {
    x: TOOLBAR.x0 + i * (TOOLBAR.w + TOOLBAR.gap),
    y: TOOLBAR.y,
    w: TOOLBAR.w,
    h: TOOLBAR.h,
  };
}

export function toolAt(x, y) {
  if (y < TOOLBAR.y || y > TOOLBAR.y + TOOLBAR.h) return -1;
  for (let i = 0; i < TOOLS.length; i++) {
    const r = toolRect(i);
    if (x >= r.x && x <= r.x + r.w) return i;
  }
  return -1;
}

function canvasPos(game, evt) {
  const rect = game.canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * CFG.W,
    y: ((evt.clientY - rect.top) / rect.height) * CFG.H,
  };
}

function placeTool(game, x, y) {
  const w = game.world;
  const t = game.tool;
  let placed = null;
  if (t === 'block') placed = addBlock(w, snapGrid(x), snapGrid(y));
  else if (t === 'wheel') placed = addWheel(w, x, y);
  else if (t === 'ball') placed = addBall(w, x, y);
  else if (t === 'bomb') placed = addBomb(w, x, y);
  else if (t === 'anchor') placed = addAnchor(w, snapGrid(x), snapGrid(y));
  else if (t === 'eraser') placed = eraseAt(w, x, y);
  if (placed) playPlace();
  return placed;
}

export function attachInput(game) {
  const canvas = game.canvas;

  canvas.addEventListener('mousedown', (evt) => {
    ensureAudio();
    const { x, y } = canvasPos(game, evt);
    game.mouse.x = x;
    game.mouse.y = y;
    game.mouse.down = true;

    if (game.state === 'title') {
      const hit = game.modeCardAt(x, y);
      if (hit) {
        playClick();
        game.setMode(hit);
      }
      return;
    }
    if (game.state === 'result') {
      const hit = game.resultButtonAt(x, y);
      if (hit === 'again') game.reset();
      else if (hit === 'title') game.toTitle();
      return;
    }

    const ti = toolAt(x, y);
    if (ti >= 0) {
      game.tool = TOOLS[ti].id;
      playClick();
      return;
    }
    // The small action buttons on the right of the toolbar.
    const act = game.actionButtonAt(x, y);
    if (act === 'play') {
      game.setPlaying(game.state !== 'play');
      return;
    }
    if (act === 'reset') {
      game.reset();
      return;
    }
    if (act === 'quake') {
      game.quake();
      return;
    }
    if (y > CFG.TOOLBAR_Y - 4) return; // below the playfield: nothing to place

    if (game.tool === 'beam') {
      game.beamDrag = { x1: x, y1: y, x2: x, y2: y };
      return;
    }
    placeTool(game, x, y);
  });

  canvas.addEventListener('mousemove', (evt) => {
    const { x, y } = canvasPos(game, evt);
    game.mouse.x = x;
    game.mouse.y = y;
    if (game.beamDrag) {
      game.beamDrag.x2 = x;
      game.beamDrag.y2 = y;
    }
    if (game.mouse.down && game.tool === 'eraser' && game.state !== 'title' && game.state !== 'result') {
      eraseAt(game.world, x, y);
    }
  });

  window.addEventListener('mouseup', (evt) => {
    game.mouse.down = false;
    if (game.beamDrag) {
      const d = game.beamDrag;
      const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (len >= CFG.BEAM_MIN && game.state !== 'title' && game.state !== 'result') {
        if (addBeam(game.world, d.x1, d.y1, d.x2, d.y2)) playPlace();
      }
      game.beamDrag = null;
    }
  });

  window.addEventListener('keydown', (evt) => {
    if (evt.repeat) return;
    const k = evt.key;
    if (k >= '1' && k <= '7') {
      game.tool = TOOLS[Number(k) - 1].id;
      playClick();
      return;
    }
    if (k === ' ' || k === 'Spacebar') {
      evt.preventDefault();
      ensureAudio();
      if (game.state === 'title') game.setMode('tower');
      else if (game.state === 'build' || game.state === 'play') game.setPlaying(game.state !== 'play');
      else if (game.state === 'result') game.reset();
      return;
    }
    if (k === 'r' || k === 'R') game.reset();
    else if (k === 'c' || k === 'C') game.clearPlayer();
    else if (k === 'q' || k === 'Q') game.quake();
    else if (k === 'm' || k === 'M') game.toggleMute();
    else if (k === 'Escape') game.toTitle();
  });
}
