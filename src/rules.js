// Tactics rules: movement ranges, attack forecasts, combat resolution, statuses.
import { TERRAIN } from './config.js';
import { inBoard, unitAt } from './world.js';

export const tileOf = (battle, x, y) => TERRAIN[battle.terrain[y][x]];
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Dijkstra over terrain move costs; allies can be passed, enemies block, nobody ends on a unit.
export function reachableTiles(battle, unit) {
  const best = new Map([[`${unit.x},${unit.y}`, { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const open = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = tileOf(battle, x, y);
      if (t.blocked) continue;
      const occ = unitAt(battle, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.move;
      if (cost > unit.move) continue;
      const key = `${x},${y}`;
      if (!best.has(key) || cost < best.get(key).cost) {
        best.set(key, { x, y, cost, from: `${cur.x},${cur.y}` });
        open.push({ x, y, cost });
      }
    }
  }
  for (const [key, node] of best) {
    const occ = unitAt(battle, node.x, node.y);
    if (occ && occ !== unit) best.delete(key);
  }
  return best;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let node = reachable.get(`${x},${y}`);
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.from ? reachable.get(node.from) : null; }
  return path;
}

// effective weapon range, with the highland archer bonus
export function rangeOf(battle, unit) {
  let [lo, hi] = unit.range;
  if (unit.cls === 'archer' && tileOf(battle, unit.x, unit.y).height > 0) hi += 1;
  return [lo, hi];
}

export function canHit(battle, attacker, target) {
  const [lo, hi] = rangeOf(battle, attacker);
  const d = dist(attacker, target);
  return d >= lo && d <= hi;
}

// tiles the unit could attack from where it stands (for the range overlay)
export function attackTiles(battle, unit) {
  const [lo, hi] = rangeOf(battle, unit);
  const out = [];
  for (let y = 0; y < 7; y++) for (let x = 0; x < 10; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}

function flankBonus(battle, attacker, target) {
  // an ally of the attacker beside the target pins it: +15 hit, +20 crit for the shadow
  const pinned = battle.units.some((u) => !u.dead && u.side === attacker.side && u !== attacker && dist(u, target) === 1);
  return pinned ? { hit: 15, crit: attacker.cls === 'shadow' ? 25 : 5 } : { hit: 0, crit: 0 };
}

function wardenGuard(battle, target) {
  return battle.units.some((u) => !u.dead && u.cls === 'warden' && u.side === target.side && u !== target && dist(u, target) === 1) ? 2 : 0;
}

// The forecast the player confirms against: damage, hit, crit, and why.
export function forecast(battle, attacker, target) {
  const aTile = tileOf(battle, attacker.x, attacker.y);
  const tTile = tileOf(battle, target.x, target.y);
  const flank = flankBonus(battle, attacker, target);
  const guard = wardenGuard(battle, target);
  const heightEdge = aTile.height - tTile.height;
  const reasons = [];
  let hit = 88 - tTile.cover + flank.hit + (heightEdge > 0 ? 10 : heightEdge < 0 ? -10 : 0);
  if (tTile.cover) reasons.push(`${tTile.name} cover −${tTile.cover}%`);
  if (flank.hit) reasons.push('flanked +15%');
  if (heightEdge > 0) reasons.push('high ground +10%');
  if (heightEdge < 0) reasons.push('shooting uphill −10%');
  hit = Math.max(30, Math.min(100, hit));
  const crit = Math.min(60, 8 + flank.crit + (attacker.cls === 'shadow' && tTile.cover ? 15 : 0));
  const dmg = Math.max(1, attacker.atk + (heightEdge > 0 ? 2 : 0) - target.def - guard);
  if (guard) reasons.push('warden guard −2 dmg');
  const counter = canHit(battle, target, attacker)
    ? Math.max(1, target.atk - attacker.def - wardenGuard(battle, attacker)) : 0;
  return { dmg, hit, crit, counter, reasons, lethal: dmg >= target.hp + target.shield };
}

// Resolve one strike. Returns an event the renderer animates; rng is injectable for shots.
export function strike(battle, attacker, target, rng = Math.random) {
  const f = forecast(battle, attacker, target);
  const roll = rng() * 100;
  if (roll >= f.hit) {
    const why = f.reasons.find((r) => r.includes('cover')) || f.reasons[0] || 'the omen turned';
    return { type: 'miss', attacker, target, why: `Miss — ${why}` };
  }
  const crit = rng() * 100 < f.crit;
  let dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  const absorbed = Math.min(target.shield, dmg);
  target.shield -= absorbed; dmg -= absorbed;
  target.hp -= dmg;
  return { type: 'hit', attacker, target, dmg, absorbed, crit, killed: target.hp <= 0 };
}

export function applyDamage(battle, target, amount, source) {
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  const dmg = amount - absorbed;
  target.hp -= dmg;
  return { type: 'hit', attacker: source, target, dmg, absorbed, crit: false, killed: target.hp <= 0 };
}

// start-of-phase ticks: burning, marsh hazard at end of a unit's own activation is in main
export function tickBurning(unit) {
  if (unit.burning > 0 && !unit.dead) {
    unit.burning -= 1;
    unit.hp -= 3;
    return { type: 'burn', target: unit, dmg: 3, killed: unit.hp <= 0 };
  }
  return null;
}
