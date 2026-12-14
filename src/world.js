// Campaign and battle state. Pure data plus small constructors; rules live in rules.js.
import { BATTLES, CLASSES, SQUAD } from './config.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y, carry = null) {
  const base = CLASSES[cls];
  const u = {
    id: nextId++, cls, name, side, x, y,
    hp: carry ? carry.hp : base.hp, maxHp: base.hp,
    atk: base.atk + (carry ? carry.atkBonus : 0),
    def: base.def + (carry ? carry.defBonus : 0),
    atkBonus: carry ? carry.atkBonus : 0, defBonus: carry ? carry.defBonus : 0,
    move: base.move, range: base.range, speed: base.speed,
    moved: false, acted: false, shield: 0, burning: 0, rooted: false,
    px: x, py: y, flash: 0, lunge: 0, lungeDir: [0, 0], dead: false, deathT: 0,
  };
  return u;
}

export function newCampaign() {
  return {
    screen: 'title',        // title | battle | event | victory | defeat
    battleIndex: 0,
    fate: 3,
    heroes: SQUAD.map((s) => ({ cls: s.cls, name: s.name, hp: CLASSES[s.cls].hp, atkBonus: 0, defBonus: 0 })),
    kills: 0, turns: 0, crits: 0,
  };
}

export function startBattle(campaign) {
  const def = BATTLES[campaign.battleIndex];
  const units = [];
  campaign.heroes.forEach((h, i) => {
    if (h.hp <= 0) return; // fallen heroes stay fallen; the campaign is the stakes
    const [x, y] = def.deploy[i];
    units.push(makeUnit(h.cls, h.name, 'hero', x, y, h));
  });
  for (const [cls, x, y] of def.foes) units.push(makeUnit(cls, CLASSES[cls].name, 'foe', x, y));
  return {
    def, units,
    terrain: def.map.map((row) => row.split('')),
    phase: 'player', round: 1,
    selected: null, hover: null, forecast: null, abilityMode: false,
    reachable: new Map(), log: [`${def.name} — ${def.objective}`],
    banner: 'Your move', bannerT: 1.6, queue: [], busy: false,
    cursor: { x: 1, y: 3 }, shake: 0, time: 0,
  };
}

export function syncHeroes(campaign, battle) {
  for (const u of battle.units) {
    if (u.side !== 'hero') continue;
    const h = campaign.heroes.find((s) => s.name === u.name);
    if (h) { h.hp = Math.max(0, u.hp); h.atkBonus = u.atkBonus; h.defBonus = u.defBonus; }
  }
}

export const alive = (battle, side) => battle.units.filter((u) => u.side === side && !u.dead);
export const unitAt = (battle, x, y) => battle.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < 10 && y < 7;
