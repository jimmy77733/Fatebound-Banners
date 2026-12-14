// Fatebound Banners — main loop, input, turn flow, abilities and animation.
import { BOARD, BATTLES, CLASSES, EVENTS } from './config.js';
import { alive, inBoard, newCampaign, startBattle, syncHeroes, unitAt } from './world.js';
import { applyDamage, attackTiles, canHit, dist, forecast, pathTo, reachableTiles, strike, tickBurning, tileOf } from './rules.js';
import { planFoeTurn } from './ai.js';
import { drawBackdrop, drawBoard, tileCenter } from './render.js';
import { buttons, drawEnding, drawEvent, drawSidePanel, drawTitle, drawTopBar } from './ui.js';
import { burst, floatText, ring, updateFx } from './fx.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let view = { scale: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  view.scale = Math.min(canvas.width / 1280, canvas.height / 720);
  view.ox = (canvas.width - 1280 * view.scale) / 2;
  view.oy = (canvas.height - 720 * view.scale) / 2;
}
window.addEventListener('resize', resize);
resize();

// CSS pixels -> device pixels -> logical 1280x720 (correct under display scaling)
function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const dx = (clientX - rect.left) * (canvas.width / rect.width);
  const dy = (clientY - rect.top) * (canvas.height / rect.height);
  return { x: (dx - view.ox) / view.scale, y: (dy - view.oy) / view.scale };
}

let campaign = newCampaign();
let battle = null;
let projectiles = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (s) => { battle.log.push(s); statusEl.textContent = s; };

function beginBattle() {
  battle = startBattle(campaign);
  campaign.screen = 'battle';
  battle.muted = campaign.muted || false;
  selectFirstHero();
}

function selectFirstHero() {
  const hero = alive(battle, 'hero').find((u) => !u.acted);
  select(hero || null);
}

function select(unit) {
  battle.selected = unit;
  battle.forecast = null;
  battle.abilityMode = false;
  battle.reachable = unit && !unit.moved && !unit.rooted ? reachableTiles(battle, unit) : new Map();
  if (unit) { battle.cursor = { x: unit.x, y: unit.y }; sfx.select(); }
}

async function animateMove(unit, path) {
  battle.busy = true;
  sfx.move();
  for (const step of path.slice(1)) {
    const from = { x: unit.px, y: unit.py };
    const t0 = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / 130);
        unit.px = from.x + (step.x - from.x) * k;
        unit.py = from.y + (step.y - from.y) * k;
        if (k < 1) requestAnimationFrame(tick); else resolve();
      };
      tick();
    });
    unit.x = step.x; unit.y = step.y;
  }
  unit.px = unit.x; unit.py = unit.y;
  battle.busy = false;
}

function hitFx(event) {
  const c = tileCenter(event.target.x, event.target.y);
  if (event.type === 'miss') {
    floatText(c.x, c.y - 58, event.why, '#cfc4ea');
    sfx.miss();
    return;
  }
  event.target.flash = 0.22;
  burst(c.x, c.y - 26, event.crit ? '#ffd76b' : '#ff8a7a', event.crit ? 30 : 18, event.crit ? 190 : 140);
  ring(c.x, c.y - 20, event.crit ? '#ffd76b' : 'rgba(255,150,130,0.8)');
  const label = event.absorbed && event.dmg === 0 ? `shield −${event.absorbed}` : `−${event.dmg}${event.crit ? ' CRIT!' : ''}`;
  floatText(c.x, c.y - 62, label, event.crit ? '#ffd76b' : '#fff3d6', event.crit);
  if (event.crit) { campaign.crits++; if (event.attacker && event.attacker.side === 'hero') gainFate(1, 'critical'); sfx.crit(); }
  battle.shake = event.crit ? 7 : 3.5;
}

function gainFate(n, why) {
  campaign.fate += n;
  log(`🧵 +${n} Fate (${why})`);
  sfx.fate();
}

async function resolveDeath(unit) {
  if (unit.hp > 0 || unit.dead) return;
  unit.dead = true; unit.deathT = 0;
  const c = tileCenter(unit.x, unit.y);
  burst(c.x, c.y - 26, unit.side === 'foe' ? '#ff6b6b' : '#9fd8ff', 34, 170, 0.8);
  floatText(c.x, c.y - 70, unit.side === 'foe' ? 'FELLED!' : 'FALLEN', unit.side === 'foe' ? '#ffd76b' : '#ff9d9d', true);
  log(`${unit.name} ${unit.side === 'foe' ? 'is felled' : 'has fallen'}!`);
  sfx.death();
  if (unit.side === 'foe') { campaign.kills++; gainFate(1, 'kill'); }
  await wait(420);
}

async function performStrike(attacker, target, opts = {}) {
  const ranged = dist(attacker, target) > 1;
  attacker.lunge = 0.0001;
  attacker.lungeDir = [Math.sign(target.x - attacker.x), Math.sign(target.y - attacker.y) * 0.4];
  if (ranged) {
    const a = tileCenter(attacker.x, attacker.y), b = tileCenter(target.x, target.y);
    projectiles.push({ x: a.x, y: a.y - 44, tx: b.x, ty: b.y - 30, t: 0, color: attacker.cls === 'pyre' || attacker.cls === 'cultist' ? '#ffb36b' : '#fff3d6' });
    if (attacker.cls === 'pyre' || attacker.cls === 'cultist') sfx.fire(); else sfx.bow();
    await wait(240);
  } else {
    sfx.sword();
    await wait(200);
  }
  const event = strike(battle, attacker, target);
  hitFx(event);
  log(event.type === 'miss' ? `${attacker.name}: ${event.why}` :
    `${attacker.name} hits ${target.name} for ${event.dmg}${event.crit ? ' (crit)' : ''}.`);
  if (opts.pin && event.type === 'hit') { target.rooted = true; log(`${target.name} is pinned — cannot move.`); }
  await wait(360);
  await resolveDeath(target);
  // counterattack if the defender lives, can reach, and this was a plain strike
  if (!opts.noCounter && !target.dead && canHit(battle, target, attacker)) {
    log(`${target.name} counters!`);
    await performStrike(target, attacker, { noCounter: true });
  }
  return event;
}

async function endActivation(unit) {
  unit.acted = true;
  const tile = tileOf(battle, unit.x, unit.y);
  if (tile.hazard && !unit.dead) {
    const ev = applyDamage(battle, unit, tile.hazard, null);
    hitFx(ev);
    log(`${unit.name} ends in the Cinder Marsh: −${tile.hazard}.`);
    await wait(300);
    await resolveDeath(unit);
  }
  if (await checkBattleEnd()) return;
  if (battle.phase === 'player') {
    if (alive(battle, 'hero').every((u) => u.acted)) await enemyPhase();
    else selectFirstHero();
  }
}

async function checkBattleEnd() {
  if (alive(battle, 'foe').length === 0) {
    syncHeroes(campaign, battle);
    sfx.victory();
    await wait(500);
    if (campaign.battleIndex >= BATTLES.length - 1) campaign.screen = 'victory';
    else campaign.screen = 'event';
    return true;
  }
  if (alive(battle, 'hero').length === 0) {
    syncHeroes(campaign, battle);
    sfx.defeat();
    campaign.screen = 'defeat';
    return true;
  }
  return false;
}

async function tickPhase(side) {
  for (const u of alive(battle, side)) {
    const ev = tickBurning(u);
    if (ev) {
      const c = tileCenter(u.x, u.y);
      burst(c.x, c.y - 30, '#ffb36b', 14, 110);
      floatText(c.x, c.y - 62, '🔥 −3', '#ffb36b');
      log(`${u.name} burns for 3.`);
      await wait(320);
      await resolveDeath(u);
    }
  }
}

async function enemyPhase() {
  battle.phase = 'enemy';
  battle.selected = null; battle.forecast = null;
  battle.banner = 'Enemy move'; battle.bannerT = 1.2;
  sfx.turn();
  await wait(650);
  await tickPhase('foe');
  if (await checkBattleEnd()) return;
  const foes = alive(battle, 'foe').sort((a, b) => b.speed - a.speed);
  for (const foe of foes) {
    if (foe.dead || campaign.screen !== 'battle') continue;
    battle.activeFoe = foe;
    const plan = planFoeTurn(battle, foe);
    if (plan.moveTo && (plan.moveTo.x !== foe.x || plan.moveTo.y !== foe.y)) {
      await animateMove(foe, pathTo(plan.reach, plan.moveTo.x, plan.moveTo.y));
    }
    foe.moved = true;
    if (plan.target && !plan.target.dead && canHit(battle, foe, plan.target)) {
      await performStrike(foe, plan.target);
    }
    foe.acted = true;
    const tile = tileOf(battle, foe.x, foe.y);
    if (tile.hazard && !foe.dead) {
      hitFx(applyDamage(battle, foe, tile.hazard, null));
      log(`${foe.name} ends in the Cinder Marsh: −${tile.hazard}.`);
      await wait(280);
      await resolveDeath(foe);
    }
    if (await checkBattleEnd()) { battle.activeFoe = null; return; }
    await wait(180);
  }
  battle.activeFoe = null;
  // new round
  battle.round++;
  campaign.turns++;
  for (const u of battle.units) { u.moved = false; u.acted = false; }
  battle.phase = 'player';
  battle.banner = `Round ${battle.round} — your move`; battle.bannerT = 1.2;
  sfx.turn();
  await tickPhase('hero');
  for (const u of battle.units) u.rooted = false;
  if (await checkBattleEnd()) return;
  selectFirstHero();
}

// ---- abilities -------------------------------------------------------------
function abilityTilesFor(unit) {
  const tiles = [];
  if (unit.cls === 'shadow') {
    for (const foe of alive(battle, 'foe')) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = foe.x + dx, y = foe.y + dy;
        if (inBoard(x, y) && !tileOf(battle, x, y).blocked && !unitAt(battle, x, y)) tiles.push({ x, y });
      }
    }
  } else if (unit.cls === 'warden') {
    for (const ally of alive(battle, 'hero')) if (dist(unit, ally) <= 2) tiles.push({ x: ally.x, y: ally.y });
  } else if (unit.cls === 'pyre') {
    for (let y = 0; y < 7; y++) for (let x = 0; x < 10; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= 2) tiles.push({ x, y });
    }
  } else { // blade shove + archer pin target foes in range
    for (const foe of alive(battle, 'foe')) if (canHit(battle, unit, foe)) tiles.push({ x: foe.x, y: foe.y });
  }
  return tiles;
}

async function useAbility(unit, x, y) {
  const ability = CLASSES[unit.cls].ability;
  campaign.fate -= ability.fate;
  battle.abilityMode = false;
  const target = unitAt(battle, x, y);
  if (unit.cls === 'shadow') {
    const c = tileCenter(unit.x, unit.y);
    burst(c.x, c.y - 26, '#9ff5ea', 22, 150);
    unit.x = x; unit.y = y; unit.px = x; unit.py = y; unit.moved = true;
    const c2 = tileCenter(x, y);
    burst(c2.x, c2.y - 26, '#2fd4c4', 22, 150);
    ring(c2.x, c2.y - 16, '#9ff5ea');
    log(`Noct steps through the umbra. Attack when ready.`);
    sfx.fate();
    select(unit); battle.selected = unit;
    return;
  }
  battle.busy = true;
  if (unit.cls === 'warden' && target) {
    target.shield += 10;
    const c = tileCenter(target.x, target.y);
    ring(c.x, c.y - 24, '#9fd8ff');
    floatText(c.x, c.y - 64, '⛨ +10 shield', '#9fd8ff');
    log(`${unit.name} shields ${target.name} (+10).`);
    sfx.shield();
    await wait(420);
  } else if (unit.cls === 'pyre') {
    const c = tileCenter(x, y);
    burst(c.x, c.y - 24, '#ffb36b', 46, 240, 0.7, 4);
    ring(c.x, c.y - 18, '#ff7a3c');
    battle.shake = 8;
    sfx.fire();
    log(`${unit.name} calls a Cinder Nova!`);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const victim = unitAt(battle, x + dx, y + dy);
      if (victim && victim !== unit) {
        hitFx(applyDamage(battle, victim, 8, unit));
        if (victim.side === 'foe') victim.burning = 2;
      }
    }
    await wait(460);
    for (const u of [...battle.units]) await resolveDeath(u);
  } else if (unit.cls === 'blade' && target) {
    const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
    const nx = target.x + dx, ny = target.y + dy;
    unit.lunge = 0.0001; unit.lungeDir = [dx, dy * 0.4];
    sfx.sword();
    await wait(220);
    if (!inBoard(nx, ny) || tileOf(battle, nx, ny).blocked || unitAt(battle, nx, ny)) {
      hitFx(applyDamage(battle, target, 6, unit));
      log(`${unit.name} shoves ${target.name} into the rock: −6.`);
    } else {
      target.x = nx; target.y = ny;
      const hazard = tileOf(battle, nx, ny).hazard;
      log(`${unit.name} shoves ${target.name} back${hazard ? ' into the marsh' : ''}!`);
      if (hazard) hitFx(applyDamage(battle, target, 4, unit));
      await wait(300);
      target.px = nx; target.py = ny;
    }
    await resolveDeath(target);
  } else if (unit.cls === 'archer' && target) {
    await performStrike(unit, target, { pin: true, noCounter: true });
  }
  battle.busy = false;
  await endActivation(unit);
}

// ---- input -----------------------------------------------------------------
async function onTile(x, y) {
  if (campaign.screen !== 'battle' || battle.phase !== 'player' || battle.busy) return;
  const clicked = unitAt(battle, x, y);
  const sel = battle.selected;
  if (battle.abilityMode && sel) {
    if ((battle.abilityTiles || []).some((t) => t.x === x && t.y === y)) { await useAbility(sel, x, y); return; }
    battle.abilityMode = false;
    return;
  }
  if (clicked && clicked.side === 'hero' && !clicked.acted) { select(clicked); return; }
  if (!sel || sel.acted) return;
  if (clicked && clicked.side === 'foe') {
    if (canHit(battle, sel, clicked)) {
      battle.forecast = { ...forecast(battle, sel, clicked), target: clicked };
      sfx.select();
    } else {
      log(`${clicked.name} is out of ${sel.name}'s range (${sel.range[0]}–${sel.range[1]}). Move closer or pick another target.`);
    }
    return;
  }
  if (!sel.moved && !sel.rooted && battle.reachable.has(`${x},${y}`) && !(x === sel.x && y === sel.y)) {
    battle.forecast = null;
    await animateMove(sel, pathTo(battle.reachable, x, y));
    sel.moved = true;
    battle.reachable = new Map();
    log(`${sel.name} moves to ${tileOf(battle, x, y).name}. Now attack, use an ability, or Wait.`);
  }
}

async function onButton(id) {
  if (id === 'start' || id === 'restart') { campaign = newCampaign(); beginBattle(); return; }
  if (id.startsWith('event-')) {
    const choice = EVENTS[campaign.battleIndex].choices[Number(id.slice(6))];
    applyEvent(choice.apply);
    campaign.battleIndex++;
    beginBattle();
    return;
  }
  if (campaign.screen !== 'battle') return;
  if (id === 'mute') { battle.muted = toggleMute(); campaign.muted = battle.muted; return; }
  if (battle.busy || battle.phase !== 'player') return;
  if (id === 'confirm-attack' && battle.forecast && battle.selected) {
    const attacker = battle.selected, target = battle.forecast.target;
    battle.forecast = null; battle.busy = true;
    await performStrike(attacker, target);
    battle.busy = false;
    await endActivation(attacker);
  } else if (id === 'ability' && battle.selected) {
    battle.abilityMode = !battle.abilityMode;
    battle.abilityTiles = battle.abilityMode ? abilityTilesFor(battle.selected) : [];
    battle.forecast = null;
    if (battle.abilityMode) log(`${CLASSES[battle.selected.cls].ability.name}: pick a highlighted tile.`);
  } else if (id === 'wait' && battle.selected) {
    log(`${battle.selected.name} waits.`);
    await endActivation(battle.selected);
  } else if (id === 'end-turn') {
    for (const u of alive(battle, 'hero')) u.acted = true;
    await enemyPhase();
  }
}

function applyEvent(kind) {
  const heroes = campaign.heroes.filter((h) => h.hp > 0);
  const heal = (n) => heroes.forEach((h) => { h.hp = Math.min(CLASSES[h.cls].hp, h.hp + n); });
  if (kind === 'heal10') heal(10);
  else if (kind === 'heal14') heal(14);
  else if (kind === 'healfull') heroes.forEach((h) => { h.hp = CLASSES[h.cls].hp; });
  else if (kind === 'fate3') campaign.fate += 3;
  else if (kind === 'fate4') campaign.fate += 4;
  else if (kind === 'fate5') campaign.fate += 5;
  else if (kind === 'atk1') heroes.forEach((h) => h.atkBonus++);
  else if (kind === 'def1') heroes.forEach((h) => h.defBonus++);
  else if (kind === 'atkdef1') heroes.forEach((h) => { h.atkBonus++; h.defBonus++; });
  sfx.fate();
}

canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e.clientX, e.clientY);
  if (campaign.screen === 'battle' && battle) {
    const tx = Math.floor((p.x - BOARD.x) / BOARD.tile), ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
    battle.hover = inBoard(tx, ty) ? { x: tx, y: ty } : null;
    battle.hoverUnit = battle.hover ? unitAt(battle, tx, ty) : null;
    if (battle.hover) battle.cursor = { x: tx, y: ty };
  }
});

canvas.addEventListener('pointerdown', (e) => {
  const p = toLogical(e.clientX, e.clientY);
  const btn = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { onButton(btn.id); return; }
  if (campaign.screen === 'battle' && battle) {
    const tx = Math.floor((p.x - BOARD.x) / BOARD.tile), ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
    if (inBoard(tx, ty)) onTile(tx, ty);
  }
});

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (campaign.screen === 'title' && (key === 'enter' || key === ' ')) { onButton('start'); return; }
  if (campaign.screen === 'event' && ['1', '2', '3'].includes(key)) { onButton(`event-${Number(key) - 1}`); return; }
  if ((campaign.screen === 'victory' || campaign.screen === 'defeat') && key === 'enter') { onButton('restart'); return; }
  if (campaign.screen !== 'battle' || !battle) return;
  if (key === 'm') { onButton('mute'); return; }
  if (battle.busy || battle.phase !== 'player') return;
  const cur = battle.cursor;
  if (key === 'arrowleft' || key === 'a') cur.x = Math.max(0, cur.x - 1);
  else if (key === 'arrowright' || key === 'd') cur.x = Math.min(9, cur.x + 1);
  else if (key === 'arrowup' || key === 'w' && e.shiftKey) cur.y = Math.max(0, cur.y - 1);
  else if (key === 'arrowdown' || key === 's') cur.y = Math.min(6, cur.y + 1);
  else if (key === 'enter' || key === ' ') {
    if (battle.forecast) onButton('confirm-attack');
    else onTile(cur.x, cur.y);
  }
  else if (key === 'w') onButton('wait');
  else if (key === 'e') onButton('end-turn');
  else if (key === 'q') onButton('ability');
  else if (key === 'tab') {
    e.preventDefault();
    const ready = alive(battle, 'hero').filter((u) => !u.acted);
    const idx = ready.indexOf(battle.selected);
    if (ready.length) select(ready[(idx + 1) % ready.length]);
  }
  battle.hover = { ...cur };
  battle.hoverUnit = unitAt(battle, cur.x, cur.y);
});

// ---- screenshot staging (?shot=cover|forecast|event|victory) ---------------
function setupShot(name) {
  campaign = newCampaign();
  if (name === 'event') {
    campaign.battleIndex = 1; campaign.fate = 5;
    campaign.heroes[0].hp = 19; campaign.heroes[2].hp = 12; campaign.heroes[4].hp = 0;
    campaign.screen = 'event';
    battle = startBattle(campaign);
    return;
  }
  if (name === 'victory') {
    campaign.battleIndex = 3; campaign.kills = 17; campaign.crits = 6; campaign.turns = 14; campaign.fate = 4;
    campaign.heroes[1].hp = 9; campaign.heroes[3].hp = 21;
    campaign.screen = 'victory';
    battle = startBattle(campaign);
    return;
  }
  campaign.battleIndex = name === 'forecast' ? 2 : 1;
  campaign.fate = 6;
  beginBattle();
  battle.bannerT = 0;
  if (name === 'cover') {
    // mid-battle: some wounds, archer selected with move + attack ranges showing
    const archer = battle.units.find((u) => u.cls === 'archer');
    battle.units.find((u) => u.cls === 'blade').hp = 21;
    battle.units.find((u) => u.cls === 'husk').hp = 11;
    battle.units.find((u) => u.cls === 'warden').shield = 8;
    battle.units.find((u) => u.cls === 'cultist').burning = 1;
    battle.round = 3;
    select(archer);
    battle.hover = { x: 5, y: 2 };
    battle.log = ['Mira of the Tide holds the thornwood edge.', 'Sister Vey set an Ash Cultist burning.', 'Flank a foe to pin it: +15% hit.'];
  } else if (name === 'forecast') {
    const blade = battle.units.find((u) => u.cls === 'blade');
    const brute = battle.units.find((u) => u.cls === 'brute');
    blade.x = 7; blade.y = 3; blade.px = 7; blade.py = 3; blade.moved = true;
    brute.hp = 27;
    battle.units.find((u) => u.cls === 'shadow').x = 8;
    const shadow = battle.units.find((u) => u.cls === 'shadow');
    shadow.y = 4; shadow.px = 8; shadow.py = 4;
    battle.round = 4;
    select(blade);
    battle.forecast = { ...forecast(battle, blade, brute), target: brute };
    battle.hover = { x: 8, y: 3 };
    battle.log = ['Ser Kael closes on the Grave Brute.', 'Noct flanks from the marsh edge: +15% hit.'];
  }
}

// ---- frame loop --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (battle && battle.shake > 0) {
    ctx.translate((Math.random() - 0.5) * battle.shake, (Math.random() - 0.5) * battle.shake);
    battle.shake = Math.max(0, battle.shake - dt * 26);
  }
  drawBackdrop(ctx, time);
  if (campaign.screen === 'title') {
    drawTitle(ctx, time);
  } else if (battle) {
    battle.time = time;
    if (battle.bannerT > 0) battle.bannerT -= dt;
    for (const u of battle.units) {
      if (u.flash > 0) u.flash -= dt;
      if (u.lunge > 0) { u.lunge += dt * 3.4; if (u.lunge >= 1) u.lunge = 0; }
      if (u.dead) u.deathT += dt;
      // smooth slide for shoves and teleports leftovers
      if (!battle.busy) { u.px += (u.x - u.px) * Math.min(1, dt * 10); u.py += (u.y - u.py) * Math.min(1, dt * 10); }
    }
    drawBoard(ctx, battle, time);
    // projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.t += dt * 4.2;
      const x = p.x + (p.tx - p.x) * p.t, y = p.y + (p.ty - p.y) * p.t - Math.sin(p.t * Math.PI) * 46;
      ctx.strokeStyle = p.color; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - (p.tx - p.x) * 0.05, y - (p.ty - p.y) * 0.05 + 4); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
      if (p.t >= 1) projectiles.splice(i, 1);
    }
    updateFx(dt);
    drawTopBar(ctx, campaign, campaign.screen === 'battle' ? battle : null);
    drawSidePanel(ctx, campaign, battle);
    if (campaign.screen === 'event') drawEvent(ctx, campaign, EVENTS[campaign.battleIndex]);
    if (campaign.screen === 'victory') drawEnding(ctx, campaign, true);
    if (campaign.screen === 'defeat') drawEnding(ctx, campaign, false);
  }
  requestAnimationFrame(frame);
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);
requestAnimationFrame(frame);
