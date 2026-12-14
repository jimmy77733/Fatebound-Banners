// Enemy AI: each foe scores every reachable tile by the best strike it enables,
// preferring kills, wounded heroes, cover and high ground; otherwise it advances.
import { attackTiles, canHit, dist, forecast, reachableTiles, tileOf } from './rules.js';
import { alive } from './world.js';

export function planFoeTurn(battle, foe) {
  const heroes = alive(battle, 'hero');
  if (!heroes.length) return { moveTo: null, target: null };
  const reach = foe.rooted ? new Map([[`${foe.x},${foe.y}`, { x: foe.x, y: foe.y, cost: 0, from: null }]])
                           : reachableTiles(battle, foe);
  let best = null;
  const home = { x: foe.x, y: foe.y };
  for (const node of reach.values()) {
    foe.x = node.x; foe.y = node.y; // probe forecasts from this tile
    const t = tileOf(battle, node.x, node.y);
    let score = t.cover * 0.25 + t.height * 6 - (t.hazard ? 14 : 0) - node.cost * 0.4;
    let target = null;
    for (const hero of heroes) {
      if (!canHit(battle, foe, hero)) continue;
      const f = forecast(battle, foe, hero);
      const expected = f.dmg * f.hit / 100 + (f.lethal ? 40 : 0) + (hero.maxHp - hero.hp) * 0.35 - f.counter * 0.5;
      if (!target || expected > target.value) target = { unit: hero, value: expected };
    }
    if (target) score += 30 + target.value;
    else score -= Math.min(...heroes.map((h) => dist(node, h))) * 4; // close the distance
    if (!best || score > best.score) best = { score, moveTo: { x: node.x, y: node.y }, target: target ? target.unit : null, reach };
  }
  foe.x = home.x; foe.y = home.y;
  return best;
}

export { attackTiles };
