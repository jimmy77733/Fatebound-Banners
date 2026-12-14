// Fatebound Banners — static game data: terrain, unit classes, battles, events.
// Three banners march under one torn sky: East (ember), West (tide), North (frost).
// Every name, number and map here is original to this game.

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 36, y: 108, cols: 10, rows: 7, tile: 82 };
export const PANEL = { x: 888, w: 356 };

export const TERRAIN = {
  '.': { name: 'Ashen Plain', move: 1, cover: 0,  height: 0, desc: 'Open ground. No cover.' },
  'f': { name: 'Thornwood',   move: 2, cover: 25, height: 0, desc: 'Cover: attackers lose 25% hit. Slow to cross.' },
  'h': { name: 'Highland',    move: 2, cover: 10, height: 1, desc: 'Height: +2 damage, +10% hit, archers +1 range.' },
  'r': { name: 'Old Ruins',   move: 1, cover: 20, height: 0, desc: 'Cover: attackers lose 20% hit.' },
  'm': { name: 'Cinder Marsh',move: 2, cover: 0,  height: 0, hazard: 3, desc: 'Hazard: 3 damage when a unit ends its turn here.' },
  '#': { name: 'Black Rock',  move: 99, cover: 0, height: 0, blocked: true, desc: 'Impassable.' },
};

// rarity drives the card frame metal, a nod to collectible unit cards
export const CLASSES = {
  blade:  { name: 'Oathblade',   banner: 'East',  rarity: 'gold',   hp: 30, atk: 11, def: 3, move: 4, range: [1, 1], speed: 6, glyph: '⚔',
            ability: { name: 'Shove', fate: 1, desc: 'Push an adjacent enemy 1 tile. Into marsh or rock: +4 damage.' } },
  archer: { name: 'Tide Archer', banner: 'West',  rarity: 'silver', hp: 22, atk: 10, def: 1, move: 4, range: [2, 3], speed: 7, glyph: '➶',
            ability: { name: 'Pinning Shot', fate: 1, desc: 'Attack that roots: target cannot move next turn.' } },
  pyre:   { name: 'Pyre Seer',   banner: 'East',  rarity: 'gold',   hp: 20, atk: 12, def: 0, move: 3, range: [1, 2], speed: 5, glyph: '✦',
            ability: { name: 'Cinder Nova', fate: 2, desc: 'Cross-shaped blast: 8 damage to target and neighbours, sets Burning.' } },
  warden: { name: 'North Warden',banner: 'North', rarity: 'silver', hp: 36, atk: 8,  def: 5, move: 3, range: [1, 1], speed: 4, glyph: '⛨',
            ability: { name: 'Aegis', fate: 1, desc: 'Shield an ally (or self) for 10. Adjacent allies take −2 damage.' } },
  shadow: { name: 'Veil Dancer', banner: 'West',  rarity: 'bronze', hp: 24, atk: 10, def: 2, move: 5, range: [1, 1], speed: 9, glyph: '☾',
            ability: { name: 'Umbral Step', fate: 1, desc: 'Teleport to any tile beside an enemy, then you may still attack.' } },
  husk:   { name: 'Hollow Husk', banner: 'Foe',   rarity: 'bronze', hp: 20, atk: 8,  def: 1, move: 4, range: [1, 1], speed: 5, glyph: '♟' },
  cultist:{ name: 'Ash Cultist', banner: 'Foe',   rarity: 'silver', hp: 18, atk: 10, def: 0, move: 3, range: [2, 3], speed: 6, glyph: '☠' },
  brute:  { name: 'Grave Brute', banner: 'Foe',   rarity: 'gold',   hp: 40, atk: 13, def: 4, move: 3, range: [1, 1], speed: 3, glyph: '♜' },
  wraith: { name: 'Pale Wraith', banner: 'Foe',   rarity: 'silver', hp: 22, atk: 11, def: 1, move: 5, range: [1, 2], speed: 8, glyph: '♞' },
  herald: { name: 'Dread Herald',banner: 'Foe',   rarity: 'gold',   hp: 52, atk: 14, def: 4, move: 4, range: [1, 2], speed: 6, glyph: '♛', boss: true },
};

export const SQUAD = [
  { cls: 'blade',  name: 'Ser Kael' },
  { cls: 'archer', name: 'Mira of the Tide' },
  { cls: 'pyre',   name: 'Sister Vey' },
  { cls: 'warden', name: 'Bramm Frostbeard' },
  { cls: 'shadow', name: 'Noct' },
];

// maps are 10x7 strings; heroes deploy on the left, foes on the right
export const BATTLES = [
  {
    name: 'I · The Ashen Ford', objective: 'Rout the husks at the ford.',
    map: [
      '..f....f..',
      '....rr....',
      '.f..mm..f.',
      '....mm..h.',
      '.h..rr....',
      '....f...f.',
      '..f....h..',
    ],
    foes: [ ['husk', 8, 1], ['husk', 8, 5], ['cultist', 9, 3], ['husk', 7, 3] ],
    deploy: [ [1, 1], [0, 3], [1, 5], [1, 3], [0, 5] ],
  },
  {
    name: 'II · Thornwood Ambush', objective: 'Survive the ambush. Use the trees.',
    map: [
      '.ff...ff..',
      '.f..##..f.',
      '....ff....',
      '..h.ff..h.',
      '....ff....',
      '.f..##..f.',
      '.ff...ff..',
    ],
    foes: [ ['wraith', 8, 0], ['husk', 8, 3], ['cultist', 9, 2], ['cultist', 9, 4], ['husk', 8, 6] ],
    deploy: [ [1, 2], [0, 1], [0, 5], [1, 4], [1, 3] ],
  },
  {
    name: 'III · Ruins of the Ninth Bell', objective: 'Break the brute guard. Mind the marsh.',
    map: [
      '..r..mm...',
      '.h..rmm.r.',
      '....mm....',
      '.rr....rr.',
      '....mm....',
      '.h..rmm.r.',
      '..r..mm...',
    ],
    foes: [ ['brute', 8, 3], ['cultist', 9, 1], ['cultist', 9, 5], ['wraith', 7, 3], ['husk', 8, 0], ['husk', 8, 6] ],
    deploy: [ [1, 3], [0, 2], [0, 4], [1, 1], [1, 5] ],
  },
  {
    name: 'IV · The Herald of the Torn Sky', objective: 'Slay the Dread Herald. End the omen.',
    map: [
      '.f...hh.f.',
      '....hh....',
      '..r....r..',
      '.m..##..m.',
      '..r....r..',
      '....hh....',
      '.f...hh.f.',
    ],
    foes: [ ['herald', 8, 3], ['wraith', 8, 1], ['wraith', 8, 5], ['cultist', 9, 3], ['brute', 7, 3] ],
    deploy: [ [1, 3], [0, 2], [0, 4], [1, 1], [1, 5] ],
  },
];

// between-battle fate choices: spend safety now, or bank power for later
export const EVENTS = [
  {
    title: 'The Weeping Shrine',
    text: 'A shrine of knotted red thread. The banners may rest, or pull a thread and see what follows.',
    choices: [
      { label: 'Rest beneath the threads', desc: 'Heal every hero for 10.', apply: 'heal10' },
      { label: 'Pull a thread', desc: 'Gain 3 Fate. The sky notices.', apply: 'fate3' },
      { label: 'Sharpen on the shrine stones', desc: 'Every hero +1 Attack for the campaign.', apply: 'atk1' },
    ],
  },
  {
    title: 'A Cart of the Fallen',
    text: 'Supplies from a banner that did not make it. Take what you need; leave the rest for the crows.',
    choices: [
      { label: 'Take the bandages', desc: 'Heal every hero for 14.', apply: 'heal14' },
      { label: 'Take the iron', desc: 'Every hero +1 Defence for the campaign.', apply: 'def1' },
      { label: 'Take the omen bones', desc: 'Gain 4 Fate.', apply: 'fate4' },
    ],
  },
  {
    title: 'The Last Campfire',
    text: 'Tomorrow the Herald. Tonight, one choice, made together.',
    choices: [
      { label: 'Sleep deep', desc: 'Heal every hero to full.', apply: 'healfull' },
      { label: 'Drill at dawn', desc: 'Every hero +1 Attack and +1 Defence.', apply: 'atkdef1' },
      { label: 'Burn the banners', desc: 'Gain 5 Fate. No way back.', apply: 'fate5' },
    ],
  },
];

export const BANNER_COLORS = {
  East:  { main: '#ff7a3c', dark: '#8a2f10', glow: '#ffc46b' },
  West:  { main: '#2fd4c4', dark: '#0d5a56', glow: '#9ff5ea' },
  North: { main: '#7db4ff', dark: '#274a86', glow: '#cfe6ff' },
  Foe:   { main: '#e5484d', dark: '#5c1420', glow: '#ff9d9d' },
};
