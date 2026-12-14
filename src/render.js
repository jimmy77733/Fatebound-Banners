// Board rendering: dusk backdrop with the torn sky, textured terrain tiles,
// range overlays that never hide the board, and distinct class silhouettes.
import { BANNER_COLORS, BOARD, CLASSES } from './config.js';
import { attackTiles } from './rules.js';
import { drawFx } from './fx.js';

export const tileCenter = (x, y) => ({ x: BOARD.x + x * BOARD.tile + BOARD.tile / 2, y: BOARD.y + y * BOARD.tile + BOARD.tile / 2 });

// deterministic per-tile variation so textures are stable frame to frame
const hash = (x, y, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 974634211) >>> 0; n = (n ^ (n >> 13)) * 1274126177 >>> 0; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };

export function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#171233'); sky.addColorStop(0.45, '#3a2158'); sky.addColorStop(0.78, '#8a3b5e'); sky.addColorStop(1, '#1a1430');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1280, 720);
  // stars
  ctx.fillStyle = 'rgba(255,240,210,0.8)';
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 7) * 1280, y = hash(i, 13) * 300, r = hash(i, 3) * 1.6 + 0.4;
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // the torn sky: a glowing rift with drifting shards (the landmark)
  const rift = ctx.createRadialGradient(1080, 84, 6, 1080, 84, 190);
  rift.addColorStop(0, 'rgba(255,190,110,0.85)'); rift.addColorStop(0.35, 'rgba(255,110,80,0.35)'); rift.addColorStop(1, 'rgba(255,110,80,0)');
  ctx.fillStyle = rift; ctx.fillRect(850, -120, 460, 420);
  ctx.save(); ctx.translate(1080, 84); ctx.rotate(-0.5);
  ctx.fillStyle = '#ffe9bd';
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath(); ctx.ellipse(0, 0, 76, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    const sx = 980 + hash(i, 21) * 240, sy = 40 + hash(i, 31) * 150 + Math.sin(time * 0.5 + i * 2) * 5;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(hash(i, 5) * 3 + time * 0.05);
    ctx.fillStyle = i % 2 ? '#2a1c4a' : '#3d2866';
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, -7); ctx.lineTo(16, 2); ctx.lineTo(2, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // crescent moon, left
  ctx.fillStyle = '#f6ead0';
  ctx.beginPath(); ctx.arc(96, 66, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#241a4a';
  ctx.beginPath(); ctx.arc(110, 58, 23, 0, Math.PI * 2); ctx.fill();
  // mountain layers
  for (const [base, amp, color] of [[150, 66, '#2c1e52'], [196, 48, '#211740']]) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, base);
    for (let x = 0; x <= 1280; x += 64) ctx.lineTo(x, base - hash(x, base) * amp);
    ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  }
  // foreground framing: dead pines and banner poles at the edges
  for (const [x, s, flip] of [[8, 1.15, 1], [1252, 1.3, -1], [1240, 0.8, -1]]) {
    ctx.save(); ctx.translate(x, 720); ctx.scale(flip * s, s);
    ctx.fillStyle = '#120c26';
    ctx.fillRect(-4, -210, 8, 210);
    for (let i = 0; i < 5; i++) {
      const w = 58 - i * 10, y = -70 - i * 34;
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - 44); ctx.lineTo(w, y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // drifting embers
  ctx.fillStyle = '#ffb36b';
  for (let i = 0; i < 26; i++) {
    const x = (hash(i, 41) * 1280 + time * (14 + hash(i, 2) * 22)) % 1280;
    const y = 720 - ((hash(i, 43) * 720 + time * 26) % 720);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time * 2 + i * 3));
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const TILE_STYLE = {
  '.': ['#5d5680', '#4c4668'], 'f': ['#357a5c', '#2a664d'], 'h': ['#84719c', '#715f88'],
  'r': ['#716684', '#5f5672'], 'm': ['#94452f', '#7d3828'], '#': ['#2e2750', '#241e40'],
};

function drawTile(ctx, ch, x, y, time) {
  const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, s = BOARD.tile;
  const [c1, c2] = TILE_STYLE[ch];
  const g = ctx.createLinearGradient(px, py, px, py + s);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
  // procedural texture speckles
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = hash(x, y, i) > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.ellipse(px + 8 + hash(x, y, i + 20) * (s - 16), py + 8 + hash(x, y, i + 40) * (s - 16), 3 + hash(x, y, i + 60) * 6, 2 + hash(x, y, i + 80) * 3, hash(x, y, i) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save(); ctx.translate(px + s / 2, py + s / 2);
  if (ch === 'f') { // thornwood pines
    for (const [ox, oy, sc] of [[-18, 12, 0.8], [14, 16, 1], [0, -6, 0.65]]) {
      ctx.fillStyle = '#173d2e';
      for (let i = 0; i < 3; i++) {
        const w = (22 - i * 6) * sc, yy = oy - i * 13 * sc;
        ctx.beginPath(); ctx.moveTo(ox - w, yy); ctx.lineTo(ox, yy - 24 * sc); ctx.lineTo(ox + w, yy); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(140,255,200,0.35)';
      ctx.beginPath(); ctx.arc(ox, oy - 34 * sc, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === 'h') { // highland crag with warm rim light
    ctx.fillStyle = '#7d6a8f';
    ctx.beginPath(); ctx.moveTo(-30, 26); ctx.lineTo(-8, -22); ctx.lineTo(6, -30); ctx.lineTo(30, 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-8, -22); ctx.lineTo(6, -30); ctx.lineTo(18, -2); ctx.stroke();
    ctx.fillStyle = '#e9e2f4';
    ctx.beginPath(); ctx.moveTo(-2, -27); ctx.lineTo(6, -30); ctx.lineTo(12, -18); ctx.lineTo(2, -16); ctx.closePath(); ctx.fill();
  } else if (ch === 'r') { // broken columns and rubble
    ctx.fillStyle = '#8b819c';
    ctx.fillRect(-26, -14, 11, 38); ctx.fillRect(13, -4, 11, 28);
    ctx.fillStyle = '#a89bb8';
    ctx.fillRect(-29, -19, 17, 7); ctx.fillRect(10, -9, 17, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-26, 2, 11, 3); ctx.fillRect(13, 10, 11, 3);
    ctx.fillStyle = '#6f6482';
    ctx.beginPath(); ctx.ellipse(0, 28, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 'm') { // cinder marsh: bubbling lava pools
    for (const [ox, oy, r] of [[-14, 8, 15], [16, -8, 12], [6, 20, 9]]) {
      const lg = ctx.createRadialGradient(ox, oy, 2, ox, oy, r);
      lg.addColorStop(0, '#ffd76b'); lg.addColorStop(0.55, '#ff7a3c'); lg.addColorStop(1, 'rgba(200,60,30,0.15)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.ellipse(ox, oy, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
    const bx = -20 + hash(x, y, Math.floor(time * 1.4)) * 40;
    ctx.fillStyle = 'rgba(255,230,160,0.9)';
    ctx.beginPath(); ctx.arc(bx, 4 + Math.sin(time * 3 + x) * 8, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (ch === '#') { // black rock spire
    ctx.fillStyle = '#322a4e';
    ctx.beginPath(); ctx.moveTo(-32, 34); ctx.lineTo(-10, -34); ctx.lineTo(4, -20); ctx.lineTo(14, -38); ctx.lineTo(32, 34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,140,220,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, -34); ctx.lineTo(0, 10); ctx.moveTo(14, -38); ctx.lineTo(16, 6); ctx.stroke();
  } else { // plain: cracked earth and tufts
    ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-26 + hash(x, y, 1) * 16, 18); ctx.lineTo(-6, 6); ctx.lineTo(10 + hash(x, y, 2) * 14, 14);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,220,170,0.4)';
    for (let i = 0; i < 3; i++) {
      const gx = -24 + hash(x, y, i + 9) * 48, gy = -16 + hash(x, y, i + 19) * 40;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 9); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(12,10,28,0.55)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.75, py + 0.75, s - 1.5, s - 1.5);
  ctx.strokeStyle = 'rgba(255,240,210,0.07)';
  ctx.strokeRect(px + 2.5, py + 2.5, s - 5, s - 5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export { roundRect };

export function drawBoard(ctx, battle, time) {
  // board slab with warm edge light
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#191331';
  roundRect(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.cols * BOARD.tile + 24, BOARD.rows * BOARD.tile + 24, 18); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,196,107,0.35)'; ctx.lineWidth = 2;
  roundRect(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.cols * BOARD.tile + 24, BOARD.rows * BOARD.tile + 24, 18); ctx.stroke();

  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) drawTile(ctx, battle.terrain[y][x], x, y, time);

  const sel = battle.selected;
  if (sel && !sel.acted && battle.phase === 'player') {
    // attack range first (translucent red rim), then move range (soft teal wash + dots)
    ctx.fillStyle = 'rgba(229,72,77,0.24)';
    for (const t of attackTiles(battle, sel)) ctx.fillRect(BOARD.x + t.x * BOARD.tile + 2, BOARD.y + t.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
    ctx.strokeStyle = 'rgba(255,110,110,0.85)'; ctx.lineWidth = 2.4;
    for (const t of attackTiles(battle, sel)) ctx.strokeRect(BOARD.x + t.x * BOARD.tile + 3, BOARD.y + t.y * BOARD.tile + 3, BOARD.tile - 6, BOARD.tile - 6);
    if (!sel.moved && !battle.abilityMode) {
      for (const node of battle.reachable.values()) {
        const px = BOARD.x + node.x * BOARD.tile, py = BOARD.y + node.y * BOARD.tile;
        ctx.fillStyle = 'rgba(47,212,196,0.20)';
        roundRect(ctx, px + 4, py + 4, BOARD.tile - 8, BOARD.tile - 8, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(120,245,230,0.75)'; ctx.lineWidth = 2;
        roundRect(ctx, px + 4, py + 4, BOARD.tile - 8, BOARD.tile - 8, 10); ctx.stroke();
        ctx.fillStyle = 'rgba(200,255,248,0.9)';
        ctx.beginPath(); ctx.arc(px + BOARD.tile / 2, py + BOARD.tile / 2, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (battle.abilityMode) {
      ctx.fillStyle = 'rgba(255,196,107,0.22)';
      for (const t of battle.abilityTiles || []) {
        roundRect(ctx, BOARD.x + t.x * BOARD.tile + 4, BOARD.y + t.y * BOARD.tile + 4, BOARD.tile - 8, BOARD.tile - 8, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,214,140,0.9)'; ctx.lineWidth = 2;
        roundRect(ctx, BOARD.x + t.x * BOARD.tile + 4, BOARD.y + t.y * BOARD.tile + 4, BOARD.tile - 8, BOARD.tile - 8, 10); ctx.stroke();
      }
    }
  }
  // hover / keyboard cursor
  const cur = battle.hover || battle.cursor;
  if (cur) {
    ctx.strokeStyle = 'rgba(255,243,214,0.95)'; ctx.lineWidth = 3;
    roundRect(ctx, BOARD.x + cur.x * BOARD.tile + 3, BOARD.y + cur.y * BOARD.tile + 3, BOARD.tile - 6, BOARD.tile - 6, 10); ctx.stroke();
  }
  if (sel) {
    const c = tileCenter(sel.x, sel.y);
    ctx.strokeStyle = '#ffd76b'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]); ctx.lineDashOffset = -time * 26;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 26, 34, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // units sorted by row for overlap
  const units = [...battle.units].sort((a, b) => a.py - b.py);
  for (const u of units) drawUnit(ctx, u, time, battle);
  drawFx(ctx);
}

// One readable silhouette per class; heroes face right, foes face left.
export function drawUnit(ctx, u, time, battle) {
  const c = tileCenter(u.px, u.py);
  const bob = u.dead ? 0 : Math.sin(time * 2.4 + u.id * 1.7) * 2;
  const lunge = u.lunge > 0 ? Math.sin(Math.min(1, u.lunge) * Math.PI) * 16 : 0;
  const x = c.x + u.lungeDir[0] * lunge, y = c.y + 24 + bob + u.lungeDir[1] * lunge;
  const colors = BANNER_COLORS[CLASSES[u.cls].banner];
  const face = u.side === 'hero' ? 1 : -1;
  const big = u.cls === 'brute' || u.cls === 'herald' ? 1.22 : u.cls === 'warden' ? 1.1 : 1;
  ctx.save();
  if (u.dead) ctx.globalAlpha = Math.max(0, 1 - u.deathT * 1.4);
  // token base ring in banner colour; acted units dim
  ctx.fillStyle = 'rgba(8,6,20,0.45)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 27, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.acted && u.side === 'hero' ? 'rgba(150,150,170,0.6)' : colors.main;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 27, 30, 11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.translate(x, y); ctx.scale(face * big * 0.94, big * 0.94);
  if (u.acted && u.side === 'hero') ctx.globalAlpha *= 0.72;
  const flash = u.flash > 0;
  const cloth = flash ? '#ffffff' : colors.main;
  const dark = flash ? '#ffe9e9' : colors.dark;
  const skin = flash ? '#fff' : (u.side === 'hero' ? '#f2c79b' : '#b8c4c9');

  const cloak = (wTop, wBot, h, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-wTop, -h); ctx.quadraticCurveTo(0, -h - 7, wTop, -h);
    ctx.lineTo(wBot, 2); ctx.quadraticCurveTo(0, 7, -wBot, 2); ctx.closePath(); ctx.fill();
  };
  const head = (hy, hood) => {
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(2, hy, 9, 0, Math.PI * 2); ctx.fill();
    if (hood) {
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, hy - 2, 12, Math.PI * 0.85, Math.PI * 2.05); ctx.lineTo(10, hy + 4); ctx.lineTo(-9, hy + 5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = u.side === 'hero' ? '#241a30' : '#ff5a4d';
    ctx.beginPath(); ctx.arc(6.5, hy - 1, 1.7, 0, Math.PI * 2); ctx.fill();
  };

  switch (u.cls) {
    case 'blade': {
      cloak(13, 19, 34, cloth); cloak(9, 13, 34, dark);
      ctx.fillStyle = '#d9dee8'; ctx.fillRect(-19, -30, 15, 24); // shield
      ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 2; ctx.strokeRect(-19, -30, 15, 24);
      ctx.fillStyle = colors.glow; ctx.beginPath(); ctx.arc(-11.5, -18, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(12, -26); ctx.lineTo(30, -48); ctx.stroke();
      ctx.strokeStyle = '#7a5a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, -30); ctx.lineTo(15, -22); ctx.stroke();
      head(-44, false);
      ctx.fillStyle = '#c8cfdd'; ctx.beginPath(); ctx.arc(1, -47, 10.5, Math.PI, Math.PI * 2); ctx.fill(); // helm
      ctx.fillStyle = colors.main; ctx.fillRect(-2, -62, 5, 9); // plume
      break;
    }
    case 'archer': {
      cloak(11, 16, 36, cloth);
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(17, -30, 21, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(23.5, -49); ctx.lineTo(12, -30); ctx.lineTo(23.5, -11); ctx.stroke();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(6, -30); ctx.lineTo(30, -30); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(30, -30); ctx.lineTo(23, -34); ctx.lineTo(23, -26); ctx.closePath(); ctx.fill();
      head(-46, true);
      ctx.strokeStyle = colors.glow; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, -52); ctx.quadraticCurveTo(-20, -38, -15, -22); ctx.stroke(); // scarf tail
      break;
    }
    case 'pyre': {
      cloak(12, 20, 38, cloth);
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(19, -56); ctx.stroke();
      const pulse = 1 + Math.sin(time * 5 + u.id) * 0.16;
      const og = ctx.createRadialGradient(19, -62, 2, 19, -62, 15 * pulse);
      og.addColorStop(0, '#fff3c4'); og.addColorStop(0.5, '#ffb36b'); og.addColorStop(1, 'rgba(255,110,60,0)');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(19, -62, 15 * pulse, 0, Math.PI * 2); ctx.fill();
      head(-46, false);
      ctx.fillStyle = dark; // tall seer hat
      ctx.beginPath(); ctx.moveTo(-13, -50); ctx.lineTo(3, -78); ctx.lineTo(15, -50); ctx.closePath(); ctx.fill();
      ctx.fillRect(-16, -53, 34, 5);
      ctx.fillStyle = colors.glow; ctx.beginPath(); ctx.arc(3, -66, 3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'warden': {
      cloak(15, 21, 36, cloth);
      ctx.fillStyle = '#aebdd4'; // tower shield
      ctx.beginPath(); ctx.moveTo(8, -44); ctx.lineTo(28, -44); ctx.lineTo(28, -8); ctx.quadraticCurveTo(18, 4, 8, -8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5d6f8c'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = colors.main; ctx.fillRect(15.5, -40, 5, 30);
      ctx.fillStyle = '#e9f2ff'; ctx.beginPath(); ctx.arc(18, -25, 4.5, 0, Math.PI * 2); ctx.fill();
      head(-48, false);
      ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 4; ctx.lineCap = 'round'; // horned helm
      ctx.beginPath(); ctx.moveTo(-6, -54); ctx.quadraticCurveTo(-20, -58, -22, -70); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, -54); ctx.quadraticCurveTo(22, -58, 24, -70); ctx.stroke();
      ctx.fillStyle = '#8fa3c0'; ctx.beginPath(); ctx.arc(2, -50, 11, Math.PI, Math.PI * 2); ctx.fill();
      break;
    }
    case 'shadow': {
      ctx.fillStyle = dark; // sweeping cape
      ctx.beginPath(); ctx.moveTo(-4, -40); ctx.quadraticCurveTo(-34, -26, -30, 4); ctx.quadraticCurveTo(-14, -2, -8, -18); ctx.closePath(); ctx.fill();
      cloak(10, 14, 34, cloth);
      ctx.strokeStyle = '#dfe6f2'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(11, -24); ctx.lineTo(27, -34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(24, -8); ctx.stroke();
      head(-44, true);
      ctx.fillStyle = colors.glow; ctx.beginPath(); ctx.arc(-4, -56, 3.4, 0, Math.PI * 2); ctx.fill(); // moon pin
      break;
    }
    case 'husk': {
      cloak(12, 18, 30, '#6b637e');
      ctx.strokeStyle = '#8d84a6'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(10, -24); ctx.lineTo(24, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -16); ctx.lineTo(22, -4); ctx.stroke();
      head(-36, true);
      break;
    }
    case 'cultist': {
      cloak(11, 17, 38, '#8a3450');
      ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(17, -52); ctx.stroke();
      ctx.fillStyle = '#ff8a5c'; ctx.beginPath(); ctx.arc(17, -57, 5.5, 0, Math.PI * 2); ctx.fill();
      head(-46, true);
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-3, -40, 9, 3); // bone mask stripe
      break;
    }
    case 'brute': {
      cloak(17, 24, 40, '#3f3a52');
      ctx.fillStyle = '#57506e'; ctx.fillRect(-24, -46, 17, 15); ctx.fillRect(9, -46, 17, 15); // pauldrons
      ctx.strokeStyle = '#8a7f5c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(18, -30); ctx.lineTo(30, -58); ctx.stroke();
      ctx.fillStyle = '#6e6250'; ctx.fillRect(22, -72, 17, 16); // maul head
      head(-50, false);
      ctx.fillStyle = '#2c2740'; ctx.fillRect(-8, -62, 20, 8);
      break;
    }
    case 'wraith': {
      ctx.globalAlpha *= 0.92;
      ctx.fillStyle = '#cfd8ea'; // tattered shroud, no legs
      ctx.beginPath();
      ctx.moveTo(-13, -42); ctx.quadraticCurveTo(0, -52, 13, -42);
      ctx.lineTo(16, -6); ctx.lineTo(8, -14); ctx.lineTo(2, -4); ctx.lineTo(-5, -14); ctx.lineTo(-12, -5);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(140,170,220,0.5)';
      ctx.beginPath(); ctx.moveTo(-13, -42); ctx.quadraticCurveTo(0, -52, 13, -42); ctx.lineTo(14, -24); ctx.quadraticCurveTo(0, -32, -14, -24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#aebdd4'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(11, -30); ctx.lineTo(26, -40); ctx.stroke();
      head(-50, true);
      break;
    }
    case 'herald': {
      ctx.fillStyle = '#241430'; // torn wings
      ctx.beginPath(); ctx.moveTo(-6, -44); ctx.quadraticCurveTo(-44, -66, -48, -34); ctx.quadraticCurveTo(-30, -40, -26, -22); ctx.quadraticCurveTo(-16, -30, -8, -24); ctx.closePath(); ctx.fill();
      cloak(14, 21, 42, '#4a1f3d');
      ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(14, -28); ctx.lineTo(34, -62); ctx.stroke();
      ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(8, -36); ctx.lineTo(19, -25); ctx.stroke();
      head(-52, false);
      ctx.fillStyle = '#c9a227'; // crown of thorns
      ctx.beginPath();
      ctx.moveTo(-9, -58); ctx.lineTo(-7, -72); ctx.lineTo(-2, -61); ctx.lineTo(3, -75); ctx.lineTo(8, -61); ctx.lineTo(13, -70); ctx.lineTo(13, -56);
      ctx.closePath(); ctx.fill();
      const hg = ctx.createRadialGradient(2, -52, 4, 2, -52, 30);
      hg.addColorStop(0, 'rgba(255,90,77,0.35)'); hg.addColorStop(1, 'rgba(255,90,77,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(2, -52, 30, 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: cloak(12, 17, 34, cloth); head(-44, false);
  }
  ctx.restore();

  // status pips + HP bar (screen space, never flipped)
  if (!u.dead) {
    const bw = 52, bx = c.x - bw / 2, by = c.y + 34;
    ctx.fillStyle = 'rgba(8,6,20,0.72)'; roundRect(ctx, bx - 2, by - 2, bw + 4, 10, 5); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = u.side === 'hero' ? (frac > 0.35 ? '#5ee08a' : '#ffb36b') : '#ff6b6b';
    if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 6, 3); ctx.fill(); }
    if (u.shield > 0) { ctx.fillStyle = '#9fd8ff'; roundRect(ctx, bx, by - 5, Math.min(bw, u.shield * 3), 3.5, 2); ctx.fill(); }
    ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(`${Math.max(0, u.hp)}`, c.x, by + 20);
    const pips = [];
    if (u.burning > 0) pips.push(['🔥', '#ffb36b']);
    if (u.rooted) pips.push(['⛓', '#cfe6ff']);
    pips.forEach(([g], i) => { ctx.font = '13px sans-serif'; ctx.fillText(g, c.x + 26 + i * 15, c.y - 34); });
    void battle;
  }
}
