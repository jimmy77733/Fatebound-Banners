// Interface: top bar, turn-order strip, unit cards with rarity frames, damage
// forecast, action buttons, battle log, and the title / event / ending screens.
import { BANNER_COLORS, CLASSES, PANEL } from './config.js';
import { roundRect } from './render.js';
import { tileOf } from './rules.js';

export const buttons = [];
const RARITY = { gold: ['#ffd76b', '#9a6b14'], silver: ['#e8ecf4', '#7d8aa0'], bronze: ['#e0a06b', '#8a5426'] };

function panel(ctx, x, y, w, h, fill = 'rgba(16,14,38,0.88)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,214,140,0.45)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

function text(ctx, s, x, y, size = 16, color = '#fff3d6', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function button(ctx, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.primary && enabled) { g.addColorStop(0, '#ffb36b'); g.addColorStop(1, '#e5642e'); }
  else { g.addColorStop(0, enabled ? '#3a3266' : '#262244'); g.addColorStop(1, enabled ? '#2a2450' : '#1d1a38'); }
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = opts.primary && enabled ? '#ffe2ae' : 'rgba(255,214,140,0.5)';
  ctx.lineWidth = 1.6; roundRect(ctx, x, y, w, h, 11); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, opts.size || 16, enabled ? (opts.primary ? '#2a1408' : '#fff3d6') : 'rgba(255,243,214,0.4)', 'center', 800);
  if (enabled) buttons.push({ id, x, y, w, h });
}

export function drawTopBar(ctx, campaign, battle) {
  panel(ctx, 24, 18, 1232, 66);
  text(ctx, 'FATEBOUND BANNERS', 46, 52, 27, '#ffd76b');
  text(ctx, battle ? battle.def.name : '', 46, 74, 14.5, '#cfc4ea', 'left', 600);
  if (battle) {
    text(ctx, battle.phase === 'player' ? `Round ${battle.round} · Your move` : `Round ${battle.round} · Enemy move`,
      640, 60, 19, battle.phase === 'player' ? '#9ff5ea' : '#ff9d9d', 'center', 800);
    const heroes = battle.units.filter((u) => u.side === 'hero' && !u.dead).length;
    const foes = battle.units.filter((u) => u.side === 'foe' && !u.dead).length;
    text(ctx, `Heroes ${heroes}  ⚔  Foes ${foes}`, 640, 80, 14, '#cfc4ea', 'center', 600);
  }
  // fate threads
  text(ctx, 'FATE', 1052, 44, 13, '#ffb3c8', 'center', 800);
  for (let i = 0; i < Math.max(6, campaign.fate); i++) {
    ctx.strokeStyle = i < campaign.fate ? '#ff5a7a' : 'rgba(255,90,122,0.25)';
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    const x = 1006 + i * 17;
    ctx.beginPath(); ctx.moveTo(x, 56); ctx.quadraticCurveTo(x + 5, 66, x, 76); ctx.stroke();
    ctx.fillStyle = i < campaign.fate ? '#ffd76b' : 'rgba(255,215,107,0.3)';
    ctx.beginPath(); ctx.arc(x, 54, 3, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `${campaign.fate}`, 1136, 70, 22, '#ffd76b', 'left', 800);
}

function drawTurnOrder(ctx, battle) {
  const x = PANEL.x, y = 96;
  panel(ctx, x, y, PANEL.w, 86);
  text(ctx, 'TURN ORDER', x + 16, y + 24, 13, '#ffb3c8', 'left', 800);
  text(ctx, battle.phase === 'player' ? 'heroes act, then foes' : 'foes are moving…', x + PANEL.w - 16, y + 24, 12.5, '#9a8fc4', 'right', 600);
  const order = [...battle.units].filter((u) => !u.dead)
    .sort((a, b) => (a.side === b.side ? b.speed - a.speed : a.side === 'hero' ? -1 : 1));
  order.slice(0, 11).forEach((u, i) => {
    const cx = x + 30 + i * 30, cy = y + 56;
    const colors = BANNER_COLORS[CLASSES[u.cls].banner];
    const active = battle.selected === u || battle.activeFoe === u;
    ctx.globalAlpha = u.acted ? 0.35 : 1;
    ctx.fillStyle = colors.dark;
    ctx.beginPath(); ctx.arc(cx, cy, active ? 15 : 12.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = active ? '#ffd76b' : colors.main; ctx.lineWidth = active ? 3.4 : 2.2;
    ctx.beginPath(); ctx.arc(cx, cy, active ? 15 : 12.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(CLASSES[u.cls].glyph, cx, cy + 4.5);
    ctx.globalAlpha = 1;
    if (active) { ctx.fillStyle = '#ffd76b'; ctx.beginPath(); ctx.moveTo(cx - 6, cy - 24); ctx.lineTo(cx + 6, cy - 24); ctx.lineTo(cx, cy - 16); ctx.closePath(); ctx.fill(); }
  });
}

function drawUnitCard(ctx, battle, unit, y) {
  const x = PANEL.x, w = PANEL.w, h = 196;
  const cls = CLASSES[unit.cls];
  const colors = BANNER_COLORS[cls.banner];
  const [metal, metalDark] = RARITY[cls.rarity];
  // cream card with rarity-metal frame and stitched inner border
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#fdf3d8'); g.addColorStop(1, '#f0dcb2');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 7;
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = metal; ctx.lineWidth = 5; roundRect(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 14); ctx.stroke();
  ctx.strokeStyle = metalDark; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
  roundRect(ctx, x + 11, y + 11, w - 22, h - 22, 10); ctx.stroke(); ctx.setLineDash([]);
  // banner ribbon
  ctx.fillStyle = colors.main;
  ctx.beginPath(); ctx.moveTo(x + w - 118, y + 14); ctx.lineTo(x + w - 16, y + 14); ctx.lineTo(x + w - 16, y + 40); ctx.lineTo(x + w - 67, y + 31); ctx.lineTo(x + w - 118, y + 40); ctx.closePath(); ctx.fill();
  text(ctx, cls.banner === 'Foe' ? 'FOE' : `${cls.banner.toUpperCase()} BANNER`, x + w - 67, y + 32, 12.5, '#fff', 'center', 800);
  text(ctx, unit.name, x + 22, y + 40, 23, '#33241a');
  text(ctx, `${cls.glyph} ${cls.name} · ${cls.rarity}`, x + 22, y + 63, 15, colors.dark, 'left', 700);
  // HP bar
  const bw = w - 44;
  ctx.fillStyle = 'rgba(60,40,20,0.22)'; roundRect(ctx, x + 22, y + 74, bw, 15, 7); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  const hg = ctx.createLinearGradient(x + 22, 0, x + 22 + bw, 0);
  hg.addColorStop(0, unit.side === 'hero' ? '#3fae62' : '#e5484d'); hg.addColorStop(1, unit.side === 'hero' ? '#7be495' : '#ff8a7a');
  ctx.fillStyle = hg;
  if (frac > 0) { roundRect(ctx, x + 22, y + 74, bw * frac, 15, 7); ctx.fill(); }
  text(ctx, `HP ${Math.max(0, unit.hp)} / ${unit.maxHp}${unit.shield ? `  +${unit.shield} shield` : ''}`, x + 22, y + 86, 13, '#fff', 'left', 800);
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['MOVE', unit.move],
    ['RANGE', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`],
  ];
  stats.forEach(([k, v], i) => {
    const sx = x + 22 + i * 80;
    text(ctx, k, sx, y + 116, 11.5, '#8a6b42', 'left', 800);
    text(ctx, `${v}`, sx, y + 140, 22, '#33241a');
  });
  const tile = tileOf(battle, unit.x, unit.y);
  if (cls.ability) {
    text(ctx, `✦ ${cls.ability.name} · ${cls.ability.fate} Fate`, x + 22, y + 164, 14.5, '#7a2e4d');
    wrapText(ctx, cls.ability.desc, x + 22, y + 182, w - 44, 12.5, '#5c4632');
  } else {
    wrapText(ctx, `Standing on ${tile.name}. ${tile.desc}`, x + 22, y + 166, w - 44, 13, '#5c4632');
  }
  return y + h;
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.font = `600 ${size}px Georgia, serif`; ctx.fillStyle = color; ctx.textAlign = 'left';
  const words = s.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) { ctx.fillText(line, x, yy); yy += size + 4; line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawForecast(ctx, battle, y) {
  const f = battle.forecast;
  const x = PANEL.x, w = PANEL.w, h = 150;
  panel(ctx, x, y, w, h, 'rgba(46,16,34,0.92)');
  const a = battle.selected, t = f.target;
  text(ctx, '⚔ DAMAGE FORECAST', x + 16, y + 27, 14, '#ffb3c8', 'left', 800);
  text(ctx, `${a.name} → ${t.name}`, x + 16, y + 52, 16.5, '#fff3d6');
  text(ctx, `${f.dmg}`, x + 20, y + 98, 40, '#ffd76b', 'left', 800);
  text(ctx, 'damage', x + 20, y + 118, 12, '#cfc4ea', 'left', 600);
  text(ctx, `${f.hit}%`, x + 94, y + 98, 30, f.hit >= 75 ? '#7be495' : '#ffb36b', 'left', 800);
  text(ctx, 'hit', x + 94, y + 118, 12, '#cfc4ea', 'left', 600);
  text(ctx, `${f.crit}%`, x + 172, y + 98, 30, '#ff9d9d', 'left', 800);
  text(ctx, 'crit ×1.6', x + 172, y + 118, 12, '#cfc4ea', 'left', 600);
  if (f.lethal) text(ctx, '☠ LETHAL', x + w - 16, y + 52, 15, '#ff6b6b', 'right', 800);
  else if (f.counter) text(ctx, `counter ${f.counter}`, x + w - 16, y + 52, 14, '#ffb36b', 'right', 700);
  if (f.reasons.length) text(ctx, f.reasons.join(' · '), x + 16, y + 138, 12.5, '#9a8fc4', 'left', 600);
  button(ctx, 'confirm-attack', x + w - 122, y + 72, 106, 44, 'Strike! ⏎', { primary: true, size: 15 });
  return y + h;
}

export function drawSidePanel(ctx, campaign, battle) {
  buttons.length = 0;
  drawTurnOrder(ctx, battle);
  let y = 192;
  const focus = battle.forecast ? battle.forecast.target : (battle.hoverUnit || battle.selected);
  if (focus) y = drawUnitCard(ctx, battle, focus, y) + 10;
  else {
    panel(ctx, PANEL.x, y, PANEL.w, 196);
    text(ctx, battle.def.objective, PANEL.x + 18, y + 38, 16.5, '#fff3d6');
    wrapText(ctx, 'Click a hero to see move and attack ranges. Teal tiles are movement, red rims are weapon range. Forest and ruins give cover, highland hits harder, marsh burns. Flank with an ally to pin a foe.', PANEL.x + 18, y + 66, PANEL.w - 36, 14, '#cfc4ea');
    y += 206;
  }
  if (battle.forecast) y = drawForecast(ctx, battle, y) + 10;
  // action buttons
  const sel = battle.selected;
  const canAct = battle.phase === 'player' && !battle.busy;
  const ability = sel ? CLASSES[sel.cls].ability : null;
  if (sel && canAct && !sel.acted) {
    button(ctx, 'ability', PANEL.x, y, 172, 42,
      battle.abilityMode ? '✦ pick a tile…' : `✦ ${ability.name} (${ability.fate}🧵)`,
      { enabled: campaign.fate >= ability.fate || battle.abilityMode, size: 14.5 });
    button(ctx, 'wait', PANEL.x + 184, y, 172, 42, 'Wait (W)', { size: 15 });
    y += 52;
  }
  button(ctx, 'end-turn', PANEL.x, y, 230, 46, 'End Turn ⏎', { primary: canAct, enabled: canAct, size: 17 });
  button(ctx, 'mute', PANEL.x + 242, y, 114, 46, battle.muted ? '🔇 M' : '🔊 M', { size: 15 });
  y += 58;
  // log
  const logH = Math.max(56, 700 - y);
  panel(ctx, PANEL.x, y, PANEL.w, logH);
  battle.log.slice(-Math.floor((logH - 18) / 19)).forEach((line, i) => {
    text(ctx, line, PANEL.x + 14, y + 24 + i * 19, 13, i === battle.log.slice(-5).length - 1 ? '#fff3d6' : '#a99ad0', 'left', 600);
  });
  if (battle.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, battle.bannerT);
    panel(ctx, 330, 300, 420, 74, 'rgba(16,14,38,0.9)');
    text(ctx, battle.banner, 540, 348, 34, '#ffd76b', 'center', 800);
    ctx.globalAlpha = 1;
  }
}

export function drawTitle(ctx, time) {
  buttons.length = 0;
  ctx.fillStyle = 'rgba(8,6,22,0.42)'; ctx.fillRect(0, 0, 1280, 720);
  // three banner poles with waving cloth
  const banners = [['East', '#ff7a3c', 300], ['North', '#7db4ff', 640], ['West', '#2fd4c4', 980]];
  for (const [name, color, bx] of banners) {
    ctx.strokeStyle = '#241a3a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, 640); ctx.lineTo(bx, 190); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(bx, 196);
    for (let i = 0; i <= 10; i++) ctx.lineTo(bx + i * 13, 196 + Math.sin(time * 3 + i * 0.9 + bx) * 7 + i * 2.2);
    for (let i = 10; i >= 0; i--) ctx.lineTo(bx + i * 13, 268 + Math.sin(time * 3 + i * 0.9 + bx) * 7 + i * 2.2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '800 17px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(name.toUpperCase(), bx + 62, 240);
  }
  ctx.textAlign = 'center';
  ctx.font = '800 84px Georgia, serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,10,40,0.9)';
  ctx.strokeText('FATEBOUND', 640, 150);
  const g = ctx.createLinearGradient(0, 80, 0, 160);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.55, '#ffd76b'); g.addColorStop(1, '#e5642e');
  ctx.fillStyle = g; ctx.fillText('FATEBOUND', 640, 150);
  ctx.font = '800 44px Georgia, serif';
  ctx.strokeText('B A N N E R S', 640, 204);
  ctx.fillStyle = '#f6ead0'; ctx.fillText('B A N N E R S', 640, 204);
  panel(ctx, 340, 428, 600, 128);
  wrapText(ctx, 'The sky tore, and three banners marched to stitch it shut. Lead five heroes through four battles: hold the highland, hide in the thornwood, flank, burn, shield — and spend your Fate threads wisely, for the fallen do not return.', 372, 462, 536, 16.5, '#fff3d6');
  button(ctx, 'start', 490, 576, 300, 58, '⚔ Begin the Campaign', { primary: true, size: 19 });
  text(ctx, 'Mouse: click hero → teal tile to move → enemy for forecast → Strike.   Keys: arrows + Enter, W wait, E end turn, M mute.', 640, 676, 14, '#cfc4ea', 'center', 600);
}

export function drawEvent(ctx, campaign, event) {
  buttons.length = 0;
  ctx.fillStyle = 'rgba(8,6,22,0.55)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 290, 120, 700, 470, 'rgba(22,18,48,0.95)');
  text(ctx, '✦ A FATE CHOICE ✦', 640, 172, 15, '#ffb3c8', 'center', 800);
  text(ctx, event.title, 640, 216, 38, '#ffd76b', 'center', 800);
  wrapText(ctx, event.text, 360, 254, 560, 16.5, '#fff3d6');
  // hero condition strip
  campaign.heroes.forEach((h, i) => {
    const cx = 430 + i * 105, cy = 330;
    const colors = BANNER_COLORS[CLASSES[h.cls].banner];
    ctx.globalAlpha = h.hp > 0 ? 1 : 0.3;
    ctx.fillStyle = colors.dark; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = colors.main; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.font = '20px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(CLASSES[h.cls].glyph, cx, cy + 7);
    text(ctx, h.hp > 0 ? `${h.hp} HP` : 'fallen', cx, cy + 46, 13, h.hp > 0 ? '#7be495' : '#ff9d9d', 'center', 700);
    ctx.globalAlpha = 1;
  });
  event.choices.forEach((choice, i) => {
    const y = 402 + i * 58;
    button(ctx, `event-${i}`, 360, y, 560, 48, '', { size: 16 });
    text(ctx, `${i + 1}. ${choice.label}`, 386, y + 24, 17, '#fff3d6', 'left', 800);
    text(ctx, choice.desc, 386, y + 42, 13, '#cfc4ea', 'left', 600);
  });
}

export function drawEnding(ctx, campaign, won) {
  buttons.length = 0;
  ctx.fillStyle = won ? 'rgba(30,18,8,0.5)' : 'rgba(10,4,16,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 150, 600, 420, 'rgba(22,18,48,0.95)');
  text(ctx, won ? '✦ THE SKY IS STITCHED ✦' : 'THE BANNERS FALL', 640, 232, 40, won ? '#ffd76b' : '#ff9d9d', 'center', 800);
  wrapText(ctx, won
    ? 'The Dread Herald unravels into red thread, and dawn comes up whole for the first time in a year. East, West and North lower their banners together.'
    : 'The threads snap one by one. Somewhere above the ash, the torn sky widens — but another campaign can be woven.',
    400, 276, 480, 16.5, '#fff3d6');
  const rows = [
    ['Battles won', won ? 4 : campaign.battleIndex],
    ['Foes felled', campaign.kills],
    ['Critical strikes', campaign.crits],
    ['Rounds fought', campaign.turns],
    ['Fate threads left', campaign.fate],
    ['Heroes standing', campaign.heroes.filter((h) => h.hp > 0).length],
  ];
  rows.forEach(([k, v], i) => {
    const y = 348 + i * 30;
    text(ctx, k, 470, y, 16, '#cfc4ea', 'left', 600);
    text(ctx, `${v}`, 810, y, 17, '#ffd76b', 'right', 800);
  });
  button(ctx, 'restart', 490, 540, 300, 54, won ? '⚔ Weave Another Campaign' : '⚔ Try Again', { primary: true, size: 17 });
}
