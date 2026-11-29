// Everything the player sees: sky, yard, parts, HUD, toolbar, title and
// result screens. All art is drawn on the canvas — no images anywhere.
import { CFG } from './config.js';
import { partCentre } from './physics.js';
import { TOOLS, TOOLBAR, toolRect } from './input.js';

export const MODE_CARDS = [
  { mode: 'tower', x: 440, y: 318, w: 400, h: 76, title: 'TOWER TAKEDOWN', desc: 'Knock the crate tower and the star down' },
  { mode: 'bridge', x: 440, y: 406, w: 400, h: 76, title: 'BRIDGE THE GAP', desc: 'Span the pit and roll the wheel to the flag' },
  { mode: 'free', x: 440, y: 494, w: 400, h: 76, title: 'FREE BUILD', desc: 'Build tall, then survive the quake (Q)' },
];

export const RESULT_BUTTONS = [
  { id: 'again', x: 460, y: 468, w: 160, h: 52, label: 'PLAY AGAIN' },
  { id: 'title', x: 660, y: 468, w: 160, h: 52, label: 'TITLE' },
];

export const ACTION_BUTTONS = [
  { id: 'play', x: 900, y: 654, w: 100, h: 44, label: 'PLAY' },
  { id: 'reset', x: 1008, y: 654, w: 100, h: 44, label: 'RESET' },
  { id: 'quake', x: 1116, y: 654, w: 100, h: 44, label: 'QUAKE' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawSky(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, '#171233');
  g.addColorStop(0.55, '#3a2350');
  g.addColorStop(0.85, '#8a4f38');
  g.addColorStop(1, '#2a1a20');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Distant crane + container silhouettes.
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(60, 470, 180, 170);
  ctx.fillRect(90, 430, 14, 210);
  ctx.fillRect(60, 430, 120, 12);
  ctx.fillRect(1040, 500, 200, 140);
  ctx.fillRect(1080, 460, 12, 180);
  ctx.fillRect(1040, 460, 130, 10);
  // Yard lights.
  ctx.fillStyle = '#ffd98a';
  for (const [lx, ly] of [[120, 445], [1100, 475], [640, 420]]) {
    ctx.beginPath();
    ctx.arc(lx, ly, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f7e8c8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TUMBLEWORKS YARD — SECTOR 7', 24, 30);
}

function drawGround(ctx, game) {
  const w = game.world;
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(0, CFG.GROUND_Y, CFG.W, CFG.H - CFG.GROUND_Y);
  ctx.fillStyle = '#6b4e33';
  ctx.fillRect(0, CFG.GROUND_Y, CFG.W, 6);
  // Hazard stripes along the pit edges.
  if (w && w.pit) {
    const { x0, x1 } = w.pit;
    ctx.fillStyle = '#0c0812';
    ctx.fillRect(x0, CFG.GROUND_Y, x1 - x0, CFG.H - CFG.GROUND_Y);
    const pg = ctx.createLinearGradient(0, CFG.GROUND_Y, 0, CFG.H);
    pg.addColorStop(0, '#00000000');
    pg.addColorStop(1, '#000000cc');
    ctx.fillStyle = pg;
    ctx.fillRect(x0, CFG.GROUND_Y, x1 - x0, CFG.H - CFG.GROUND_Y);
    ctx.fillStyle = '#f5b301';
    for (let x = x0 - 26; x < x0; x += 13) {
      ctx.beginPath();
      ctx.moveTo(x, CFG.GROUND_Y);
      ctx.lineTo(x + 8, CFG.GROUND_Y);
      ctx.lineTo(x + 8, CFG.GROUND_Y + 10);
      ctx.lineTo(x, CFG.GROUND_Y + 10);
      ctx.closePath();
      ctx.fill();
    }
    for (let x = x1; x < x1 + 26; x += 13) {
      ctx.beginPath();
      ctx.moveTo(x, CFG.GROUND_Y);
      ctx.lineTo(x + 8, CFG.GROUND_Y);
      ctx.lineTo(x + 8, CFG.GROUND_Y + 10);
      ctx.lineTo(x, CFG.GROUND_Y + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#f5b301';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PIT — NO GROUND', (x0 + x1) / 2, CFG.GROUND_Y - 30);
  }
  // Ground cracks for texture.
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 2;
  for (const [x1, x2] of [[180, 260], [520, 600], [1120, 1200]]) {
    ctx.beginPath();
    ctx.moveTo(x1, CFG.GROUND_Y + 26);
    ctx.lineTo((x1 + x2) / 2, CFG.GROUND_Y + 44);
    ctx.lineTo(x2, CFG.GROUND_Y + 30);
    ctx.stroke();
  }
}

function drawFlag(ctx, game) {
  const level = game.level;
  if (!level || !level.flag) return;
  const fx = level.flag.x;
  const fy = CFG.GROUND_Y;
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 92);
  ctx.stroke();
  ctx.fillStyle = '#37c978';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 92);
  ctx.lineTo(fx + 46, fy - 78);
  ctx.lineTo(fx, fy - 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e4d8';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', fx + 4, fy - 100);
}

function drawPart(ctx, w, part) {
  const ps = part.pids
    .map((id) => w.particles.find((p) => p.id === id))
    .filter(Boolean);
  if (ps.length === 0) return;
  const c = partCentre(w, part);

  if (part.kind === 'block' || part.kind === 'star') {
    if (part.kind === 'star') {
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = '#a87e00';
      ctx.lineWidth = 3;
      starPath(ctx, c.x, c.y, part.size * 0.75);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3b0';
      starPath(ctx, c.x, c.y, part.size * 0.4);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ps.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = part.target ? '#b07a3e' : '#c08a45';
    ctx.fill();
    ctx.strokeStyle = '#6e451c';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Wood grain + nails.
    const dx = ps[1].x - ps[0].x;
    const dy = ps[1].y - ps[0].y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    ctx.strokeStyle = '#8a5a26';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x - ux * 14 - uy * 6, c.y - uy * 14 + ux * 6);
    ctx.lineTo(c.x + ux * 14 - uy * 6, c.y + uy * 14 + ux * 6);
    ctx.stroke();
    ctx.fillStyle = '#5a3a16';
    for (const p of ps) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (part.target) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▼', c.x, c.y - 2);
    }
    return;
  }

  if (part.kind === 'beam') {
    const [a, b] = ps;
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * 6, a.y + ny * 6);
    ctx.lineTo(b.x + nx * 6, b.y + ny * 6);
    ctx.lineTo(b.x - nx * 6, b.y - ny * 6);
    ctx.lineTo(a.x - nx * 6, a.y - ny * 6);
    ctx.closePath();
    ctx.fillStyle = '#d9a55c';
    ctx.fill();
    ctx.strokeStyle = '#7a4e22';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#4a3626';
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (part.kind === 'wheel') {
    const p = ps[0];
    const ang = p.x / CFG.WHEEL_R;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.WHEEL_R, 0, Math.PI * 2);
    ctx.fillStyle = '#23232e';
    ctx.fill();
    ctx.strokeStyle = '#0e0e14';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.WHEEL_R - 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#55555f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#c8c8d0';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = ang + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (CFG.WHEEL_R - 7), p.y + Math.sin(a) * (CFG.WHEEL_R - 7));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8b13c';
    ctx.fill();
    return;
  }

  if (part.kind === 'ball') {
    const p = ps[0];
    const g = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, CFG.BALL_R);
    g.addColorStop(0, '#c9ccd4');
    g.addColorStop(0.6, '#6f737e');
    g.addColorStop(1, '#33363e');
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.BALL_R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#1d1f24';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }

  if (part.kind === 'bomb') {
    const p = ps[0];
    const fuse = w.bombs.find((b) => b.part === part);
    const t = fuse ? Math.max(0, fuse.fuse) : 0;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.BOMB_R, 0, Math.PI * 2);
    ctx.fillStyle = '#16161c';
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Fuse spark + countdown ring.
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - CFG.BOMB_R);
    ctx.lineTo(p.x + 4, p.y - CFG.BOMB_R - 8);
    ctx.stroke();
    ctx.fillStyle = t < 0.4 ? '#ff5a2a' : '#ffb02a';
    ctx.beginPath();
    ctx.arc(p.x + 4, p.y - CFG.BOMB_R - 9, 3 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff5a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.BOMB_R + 4, -Math.PI / 2, -Math.PI / 2 + (t / CFG.BOMB_FUSE) * Math.PI * 2);
    ctx.stroke();
    return;
  }

  if (part.kind === 'anchor') {
    const p = ps[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#9aa0ad';
    ctx.fill();
    ctx.strokeStyle = '#4a4e57';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#4a4e57';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 5, p.y);
    ctx.lineTo(p.x + 5, p.y);
    ctx.moveTo(p.x, p.y - 5);
    ctx.lineTo(p.x, p.y + 5);
    ctx.stroke();
  }
}

function drawEvents(ctx, game) {
  const w = game.world;
  if (!w) return;
  for (const e of w.events) {
    const age = w.time - e.t;
    if (age < 0 || age > 0.9) continue;
    if (e.type === 'boom') {
      const r = 12 + age * 220;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 150, 40, ${0.9 - age})`;
      ctx.lineWidth = 10 * (1 - age);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(e.x, e.y, r * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 200, 80, ${0.55 - age * 0.5})`;
      ctx.fill();
    } else if (e.type === 'snap') {
      ctx.beginPath();
      ctx.arc(e.x, e.y, 4 + age * 26, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.8 - age})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawGhost(ctx, game) {
  if (game.state !== 'build' && game.state !== 'play') return;
  const { x, y } = game.mouse;
  if (y > CFG.TOOLBAR_Y - 4) return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  if (game.tool === 'block') {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 24, y - 24, 48, 48);
  } else if (game.tool === 'wheel') {
    ctx.beginPath();
    ctx.arc(x, y, CFG.WHEEL_R, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  } else if (game.tool === 'ball') {
    ctx.beginPath();
    ctx.arc(x, y, CFG.BALL_R, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  } else if (game.tool === 'bomb') {
    ctx.beginPath();
    ctx.arc(x, y, CFG.BOMB_R, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff5a2a';
    ctx.stroke();
  } else if (game.tool === 'anchor') {
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  } else if (game.tool === 'eraser') {
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff5a5a';
    ctx.stroke();
  }
  ctx.restore();
  if (game.beamDrag) {
    const d = game.beamDrag;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(d.x1, d.y1);
    ctx.lineTo(d.x2, d.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHud(ctx, game) {
  const w = game.world;
  const level = game.level;
  ctx.fillStyle = 'rgba(10, 8, 20, 0.72)';
  ctx.fillRect(0, 40, CFG.W, 52);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(level ? level.name.toUpperCase() : 'TUMBLEWORKS', 24, 66);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#d8cdb8';
  ctx.fillText(level ? level.goal : '', 24, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`SCORE ${game.score}`, CFG.W - 24, 70);
  ctx.fillStyle = '#d8cdb8';
  ctx.font = '15px system-ui, sans-serif';
  const info = game.info;
  const parts = w ? w.parts.length : 0;
  const time = w ? w.time.toFixed(1) : '0.0';
  let right2 = `PARTS ${parts} · ${time}s`;
  if (info && level && level.mode === 'tower') {
    right2 = `DOWN ${info.displaced}/${info.total} · STAR ${info.starDown ? 'DOWN ★' : 'UP'} · ${right2}`;
  }
  ctx.fillText(right2, CFG.W - 24, 86);
  if (game.muted) {
    ctx.fillStyle = '#ff8a8a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MUTED (M)', CFG.W / 2, 74);
  }
}

function drawToolbar(ctx, game) {
  ctx.fillStyle = 'rgba(10, 8, 20, 0.85)';
  ctx.fillRect(0, CFG.TOOLBAR_Y, CFG.W, CFG.H - CFG.TOOLBAR_Y);
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(0, CFG.TOOLBAR_Y, CFG.W, 3);
  TOOLS.forEach((tool, i) => {
    const r = toolRect(i);
    const sel = game.tool === tool.id;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fillStyle = sel ? '#ffd23e' : '#2c2438';
    ctx.fill();
    ctx.strokeStyle = sel ? '#fff' : '#5a4a6a';
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = sel ? '#241a10' : '#e8e0d0';
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(tool.label, r.x + r.w / 2, r.y + 20);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = sel ? '#6a4a00' : '#9a8aa8';
    ctx.fillText(`key ${tool.key}`, r.x + r.w / 2, r.y + 36);
  });
  ACTION_BUTTONS.forEach((b) => {
    const playing = b.id === 'play' && game.state === 'play';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fillStyle = playing ? '#37c978' : '#2c2438';
    ctx.fill();
    ctx.strokeStyle = '#5a4a6a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = playing ? '#08240f' : '#e8e0d0';
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    const label = b.id === 'play' ? (game.state === 'play' ? 'PAUSE' : 'PLAY') : b.label;
    ctx.fillText(label, b.x + b.w / 2, b.y + 28);
  });
  if (game.state === 'build') {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Build, then press SPACE to play', 24, CFG.TOOLBAR_Y - 14);
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(12, 8, 24, 0.55)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('TUMBLEWORKS', CFG.W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('— CRASH YARD —', CFG.W / 2, 240);
  ctx.fillStyle = '#e8dcc8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('A physics sandbox: build it, break it, beat the goal.', CFG.W / 2, 278);
  MODE_CARDS.forEach((card) => {
    roundRect(ctx, card.x, card.y, card.w, card.h, 12);
    ctx.fillStyle = '#241c33ee';
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(card.title, card.x + 22, card.y + 32);
    ctx.fillStyle = '#d8cdb8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(card.desc, card.x + 22, card.y + 58);
    ctx.fillStyle = '#9a8aa8';
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('CLICK TO PLAY', card.x + card.w - 18, card.y + 32);
  });
  ctx.fillStyle = 'rgba(10, 8, 20, 0.62)';
  ctx.fillRect(0, 594, CFG.W, 58);
  ctx.fillStyle = '#9a8aa8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Keys 1–7 tools · Space play · R reset · C clear · Q quake · M sound · Esc title', CFG.W / 2, 616);
  ctx.fillText('Drag with the Beam tool to span gaps — beams snap to bolts and joints, and break when overstretched.', CFG.W / 2, 640);
}

function drawResult(ctx, game) {
  ctx.fillStyle = 'rgba(8, 6, 16, 0.62)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#37c978';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOAL COMPLETE!', CFG.W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE ${game.score}`, CFG.W / 2, 366);
  ctx.fillStyle = '#e8dcc8';
  ctx.font = '19px system-ui, sans-serif';
  const level = game.level;
  if (level && level.mode === 'tower') {
    ctx.fillText('Every crate is down and the star has fallen. The yard is yours.', CFG.W / 2, 404);
  } else if (level && level.mode === 'bridge') {
    ctx.fillText('The wheel crossed the pit and reached the flag. Beautiful bridge.', CFG.W / 2, 404);
  } else {
    ctx.fillText('The yard held together. Build taller next time.', CFG.W / 2, 404);
  }
  RESULT_BUTTONS.forEach((b) => {
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = '#ffd23e';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#241a10';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 33);
  });
  ctx.fillStyle = '#9a8aa8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('R — play again · Esc — back to title', CFG.W / 2, 556);
}

export function drawGame(ctx, game) {
  ctx.clearRect(0, 0, CFG.W, CFG.H);
  drawSky(ctx, game);
  ctx.save();
  const w = game.world;
  if (w && w.shake > 0) {
    const s = w.shake * 0.012;
    ctx.translate(Math.sin(w.time * 47) * s, Math.cos(w.time * 39) * s * 0.6);
  }
  drawGround(ctx, game);
  drawFlag(ctx, game);
  if (w) {
    for (const part of w.parts) drawPart(ctx, w, part);
    drawEvents(ctx, game);
  }
  ctx.restore();
  drawGhost(ctx, game);
  if (game.state === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawHud(ctx, game);
  drawToolbar(ctx, game);
  if (game.state === 'result') drawResult(ctx, game);
}
