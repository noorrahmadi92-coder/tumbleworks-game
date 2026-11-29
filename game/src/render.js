// Tumbleworks — Crash Yard: everything the player sees. Canvas 2D only,
// flat materials with a wood/steel palette, big HUD numbers and a toolbar
// that reads at a glance when the screenshot is shrunk to a contact sheet.
//
// Geometry the main loop also needs (button hit-boxes) is exported here so
// clicks and drawing can never drift apart.

import { CFG, TOOLS, MODES, COLORS } from './config.js';
import { partCentre } from './physics.js';

// Toolbar buttons, left to right: 7 tools, then Play / Reset / Clear /
// Quake / Sound. Each entry: {id, x, y, w, h, label, sub, key}.
export function toolbarButtons() {
  const btns = [];
  const y = CFG.TOOLBAR_Y + 8;
  const h = 72;
  let x = 8;
  for (const t of TOOLS) {
    btns.push({ id: t.id, x, y, w: 88, h, label: t.label, sub: t.sub, key: t.key });
    x += 88 + 6;
  }
  x += 10;
  const actions = [
    { id: 'play', label: 'PLAY', sub: 'Space', w: 104 },
    { id: 'reset', label: 'RESET', sub: 'R', w: 84 },
    { id: 'clear', label: 'CLEAR', sub: 'C', w: 84 },
    { id: 'quake', label: 'QUAKE', sub: 'Q', w: 84 },
    { id: 'sound', label: 'SOUND', sub: 'M', w: 84 },
  ];
  for (const a of actions) {
    btns.push({ id: a.id, x, y, w: a.w, h, label: a.label, sub: a.sub, key: '' });
    x += a.w + 6;
  }
  return btns;
}

// Title-screen mode buttons, centred on the canvas.
export function titleButtons() {
  const w = 300;
  const h = 64;
  const x = (CFG.W - w) / 2;
  return [
    { id: 'tower', x, y: 330, w, h, label: 'TOWER TAKEDOWN', sub: 'Knock the tower down' },
    { id: 'bridge', x, y: 404, w, h, label: 'BRIDGE THE GAP', sub: 'Roll the wheel to the flag' },
    { id: 'free', x, y: 478, w, h, label: 'FREE BUILD', sub: 'Build tall, then quake it' },
  ];
}

export function drawGame(ctx, world, level, ui) {
  drawSky(ctx, world);
  drawGround(ctx, world);
  if (level.flag) drawFlag(ctx, level.flag);
  drawParts(ctx, world);
  drawEffects(ctx, world);
  if (ui.drag) drawBeamPreview(ctx, ui.drag);
  drawHud(ctx, world, level, ui);
  drawToolbar(ctx, ui);
  if (ui.state === 'title') drawTitle(ctx);
  if (level.done) drawResult(ctx, level);
  if (ui.state === 'paused' && !level.done) drawPaused(ctx);
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.TOOLBAR_Y);
  g.addColorStop(0, COLORS.skyTop);
  g.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.TOOLBAR_Y);
  // Distant hills, seeded so they never move.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  for (let x = 0; x <= CFG.W; x += 80) {
    ctx.lineTo(x, 500 - Math.sin(x * 0.006 + world.seed) * 26);
  }
  ctx.lineTo(CFG.W, CFG.TOOLBAR_Y);
  ctx.lineTo(0, CFG.TOOLBAR_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 580);
  for (let x = 0; x <= CFG.W; x += 64) {
    ctx.lineTo(x, 566 - Math.sin(x * 0.009 + world.seed * 2) * 16);
  }
  ctx.lineTo(CFG.W, CFG.TOOLBAR_Y);
  ctx.lineTo(0, CFG.TOOLBAR_Y);
  ctx.closePath();
  ctx.fill();
  // Sun.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(1120, 90, 58, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world) {
  const y = CFG.GROUND_Y;
  ctx.fillStyle = COLORS.groundFill;
  if (!world.pit) {
    ctx.fillRect(0, y, CFG.W, CFG.TOOLBAR_Y - y);
  } else {
    ctx.fillRect(0, y, world.pit.x0, CFG.TOOLBAR_Y - y);
    ctx.fillRect(world.pit.x1, y, CFG.W - world.pit.x1, CFG.TOOLBAR_Y - y);
    // Pit walls and dark interior.
    ctx.fillStyle = '#241a10';
    ctx.fillRect(world.pit.x0, y, world.pit.x1 - world.pit.x0, CFG.TOOLBAR_Y - y);
    ctx.fillStyle = '#3d2c17';
    ctx.fillRect(world.pit.x0, y, 8, CFG.TOOLBAR_Y - y);
    ctx.fillRect(world.pit.x1 - 8, y, 8, CFG.TOOLBAR_Y - y);
  }
  ctx.fillStyle = COLORS.groundTop;
  if (!world.pit) {
    ctx.fillRect(0, y - 6, CFG.W, 6);
  } else {
    ctx.fillRect(0, y - 6, world.pit.x0, 6);
    ctx.fillRect(world.pit.x1, y - 6, CFG.W - world.pit.x1, 6);
    // The pit mouth: a dark chasm notched into the ground line, so the gap
    // reads even though the toolbar covers everything below the surface.
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.moveTo(world.pit.x0, y);
    ctx.lineTo(world.pit.x0 + 22, y - 34);
    ctx.lineTo(world.pit.x1 - 22, y - 34);
    ctx.lineTo(world.pit.x1, y);
    ctx.closePath();
    ctx.fill();
    // Hazard rim on both lips of the pit.
    ctx.fillStyle = COLORS.star;
    for (let x = world.pit.x0 - 26; x < world.pit.x0 + 10; x += 12) {
      ctx.fillRect(x, y - 12, 7, 5);
    }
    for (let x = world.pit.x1 - 10; x < world.pit.x1 + 26; x += 12) {
      ctx.fillRect(x, y - 12, 7, 5);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIT', (world.pit.x0 + world.pit.x1) / 2, y - 40);
  }
  // Hazard chevrons near the pit and the tower, for a workshop feel.
  ctx.fillStyle = COLORS.groundLine;
  for (let x = 24; x < CFG.W; x += 48) {
    if (world.pit && x > world.pit.x0 - 24 && x < world.pit.x1 + 24) continue;
    ctx.fillRect(x, y + 8, 20, 4);
  }
}

function drawFlag(ctx, flag) {
  const x = flag.x;
  const y = flag.y;
  ctx.strokeStyle = '#5b4a33';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 84);
  ctx.stroke();
  ctx.fillStyle = COLORS.flag;
  ctx.beginPath();
  ctx.moveTo(x, y - 84);
  ctx.lineTo(x + 52, y - 70);
  ctx.lineTo(x, y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FLAG', x + 8, y - 96);
}

function particleById(world, id) {
  return world.particles.find((p) => p.id === id);
}

function drawParts(ctx, world) {
  for (const part of world.parts) {
    if (part.kind === 'block') drawBlock(ctx, world, part);
    else if (part.kind === 'beam') drawBeam(ctx, world, part);
    else if (part.kind === 'wheel') drawWheel(ctx, world, part);
    else if (part.kind === 'ball') drawBall(ctx, world, part);
    else if (part.kind === 'bomb') drawBomb(ctx, world, part);
    else if (part.kind === 'anchor') drawAnchor(ctx, world, part);
  }
}

function drawBlock(ctx, world, part) {
  const pts = part.pids.map((id) => particleById(world, id)).filter(Boolean);
  if (pts.length < 4) return;
  const c = partCentre(world, part);
  const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  const s = part.size || CFG.BLOCK_SIZE;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(angle);
  ctx.fillStyle = part.star ? COLORS.star : COLORS.wood;
  ctx.strokeStyle = part.star ? COLORS.starDark : COLORS.woodDark;
  ctx.lineWidth = 3;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  // Wood grain.
  ctx.strokeStyle = part.star ? COLORS.starDark : COLORS.woodDark;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(-s / 2 + 6, -s / 6);
  ctx.lineTo(s / 2 - 6, -s / 6);
  ctx.moveTo(-s / 2 + 6, s / 6);
  ctx.lineTo(s / 2 - 6, s / 6);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (part.star) {
    drawStarShape(ctx, 0, 0, 16, 7);
  }
  ctx.restore();
}

function drawStarShape(ctx, x, y, r, points = 5) {
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBeam(ctx, world, part) {
  const a = particleById(world, part.pids[0]);
  const b = particleById(world, part.pids[1]);
  if (!a || !b) return;
  ctx.strokeStyle = COLORS.woodDark;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = COLORS.woodLight;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Bolts at both ends.
  ctx.fillStyle = COLORS.iron;
  for (const p of [a, b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheel(ctx, world, part) {
  const p = particleById(world, part.pids[0]);
  if (!p) return;
  const angle = part.angle || 0;
  ctx.fillStyle = COLORS.wheelTire;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CFG.WHEEL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wheelHub;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.fill();
  // Spokes, so rolling is visible.
  ctx.strokeStyle = COLORS.wheelHub;
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.iron;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, world, part) {
  const p = particleById(world, part.pids[0]);
  if (!p) return;
  const g = ctx.createRadialGradient(p.x - 7, p.y - 8, 2, p.x, p.y, CFG.BALL_R);
  g.addColorStop(0, COLORS.ironLight);
  g.addColorStop(1, COLORS.iron);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CFG.BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#232a33';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBomb(ctx, world, part) {
  const p = particleById(world, part.pids[0]);
  if (!p) return;
  ctx.fillStyle = COLORS.bomb;
  ctx.beginPath();
  ctx.arc(p.x, p.y, CFG.BOMB_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3a44';
  ctx.beginPath();
  ctx.arc(p.x - 4, p.y - 5, 4, 0, Math.PI * 2);
  ctx.fill();
  // Fuse with a spark that flickers with world time.
  const bomb = world.bombs.find((b) => b.partId === part.id);
  const fuse = bomb ? bomb.fuse : CFG.BOMB_FUSE;
  const lit = world.playing && fuse < CFG.BOMB_FUSE;
  ctx.strokeStyle = COLORS.fuse;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + 6, p.y - 11);
  ctx.quadraticCurveTo(p.x + 14, p.y - 20, p.x + 10, p.y - 26);
  ctx.stroke();
  if (lit) {
    const flick = 3 + Math.sin(world.time * 31) * 2;
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(p.x + 10, p.y - 26, flick, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAnchor(ctx, world, part) {
  const p = particleById(world, part.pids[0]);
  if (!p) return;
  ctx.fillStyle = COLORS.anchor;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#eef3f6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y);
  ctx.lineTo(p.x + 5, p.y);
  ctx.moveTo(p.x, p.y - 5);
  ctx.lineTo(p.x, p.y + 5);
  ctx.stroke();
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const t = 1 - e.life / e.ttl;
    if (e.kind === 'dust') {
      ctx.fillStyle = `rgba(190, 170, 130, ${0.55 * t})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (1 + (1 - t)), 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'flash') {
      ctx.fillStyle = `rgba(255, 220, 120, ${0.8 * t})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 20 + (1 - t) * 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * t})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 10 + (1 - t) * 50, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBeamPreview(ctx, drag) {
  ctx.strokeStyle = 'rgba(232, 161, 60, 0.9)';
  ctx.lineWidth = 7;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(drag.x1, drag.y1);
  ctx.lineTo(drag.x2, drag.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLORS.accent;
  for (const p of [
    [drag.x1, drag.y1],
    [drag.x2, drag.y2],
  ]) {
    ctx.beginPath();
    ctx.arc(p[0], p[1], 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, world, level, ui) {
  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, 0, CFG.W, CFG.HUD_H);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`TUMBLEWORKS · ${level.name.toUpperCase()}`, 14, 20);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px sans-serif';
  ctx.fillText(level.goal, 14, 39);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(`SCORE ${ui.score}`, CFG.W - 14, 20);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px sans-serif';
  const parts = world.parts.length;
  const state = world.playing ? 'RUNNING' : ui.state === 'title' ? 'TITLE' : 'BUILD';
  ctx.fillText(`${state} · ${parts} parts · ${Math.floor(world.time)}s`, CFG.W - 14, 39);
}

function drawToolbar(ctx, ui) {
  ctx.fillStyle = COLORS.toolbarBg;
  ctx.fillRect(0, CFG.TOOLBAR_Y, CFG.W, CFG.H - CFG.TOOLBAR_Y);
  ctx.fillStyle = COLORS.toolbarBtn;
  for (const b of toolbarButtons()) {
    const sel = ui.tool === b.id;
    const action = b.id === 'play' && ui.worldPlaying;
    ctx.fillStyle = sel || action ? COLORS.toolbarBtnSel : COLORS.toolbarBtn;
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.fillStyle = sel || action ? '#1d2733' : COLORS.toolbarText;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 30);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = sel || action ? '#1d2733' : COLORS.hudDim;
    ctx.fillText(b.sub || b.key, b.x + b.w / 2, b.y + 52);
    // Tool mini-icon above the label.
    drawToolIcon(ctx, b.id, b.x + b.w / 2, b.y + 14);
  }
}

function drawToolIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#eef3f6';
  ctx.strokeStyle = '#eef3f6';
  if (id === 'block') {
    ctx.fillRect(-7, -7, 14, 14);
  } else if (id === 'beam') {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-9, 6);
    ctx.lineTo(9, -6);
    ctx.stroke();
  } else if (id === 'wheel') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'bomb') {
    ctx.beginPath();
    ctx.arc(0, 1, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'anchor') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
  } else if (id === 'eraser') {
    ctx.rotate(-0.6);
    ctx.fillRect(-7, -4, 14, 8);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(12, 20, 28, 0.55)';
  ctx.fillRect(0, CFG.HUD_H, CFG.W, CFG.TOOLBAR_Y - CFG.HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('TUMBLEWORKS', CFG.W / 2, 170);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('CRASH YARD — build it. break it. beat it.', CFG.W / 2, 208);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#eef3f6';
  ctx.fillText(
    'Place blocks, beams, wheels and bombs — then press PLAY and watch it fall.',
    CFG.W / 2,
    248,
  );
  ctx.fillText('Pick a challenge to start:', CFG.W / 2, 300);
  for (const b of titleButtons()) {
    ctx.fillStyle = '#31424f';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f2f5f7';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(b.label, CFG.W / 2, b.y + 27);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '14px sans-serif';
    ctx.fillText(b.sub, CFG.W / 2, b.y + 48);
  }
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px sans-serif';
  ctx.fillText(
    'Mouse to build · 1-7 tools · Space to run the physics · R to rebuild',
    CFG.W / 2,
    566,
  );
}

function drawResult(ctx, level) {
  const w = 560;
  const h = 190;
  const x = (CFG.W - w) / 2;
  const y = 180;
  ctx.fillStyle = COLORS.panelBg;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.good;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('GOAL COMPLETE!', CFG.W / 2, y + 52);
  ctx.fillStyle = '#f2f5f7';
  ctx.font = '20px sans-serif';
  ctx.fillText(level.result, CFG.W / 2, y + 92);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = COLORS.star;
  ctx.fillText(`SCORE ${level.score}`, CFG.W / 2, y + 136);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '15px sans-serif';
  ctx.fillText('Press R to rebuild and beat it', CFG.W / 2, y + 166);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12, 20, 28, 0.45)';
  ctx.fillRect(0, CFG.HUD_H, CFG.W, CFG.TOOLBAR_Y - CFG.HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f5f7';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('PAUSED — build mode', CFG.W / 2, 300);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('Place parts, then press Space to run the physics', CFG.W / 2, 334);
}
