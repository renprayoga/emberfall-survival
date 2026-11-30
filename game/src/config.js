// One home for every number the game tunes by and every colour it paints
// with. The world is a 2400x1500 valley; the screen shows a 1280x720
// window of it, scaled to fit whatever the browser gives us.

export const WORLD = {
  width: 2400,
  height: 1500,
};
export const VIEW = {
  width: 1280,
  height: 720,
};

// One fixed step, sixty of them a second, whatever the display does.
export const STEP = 1 / 60;

// A whole day, dawn to dawn, in real seconds.
export const DAY_LENGTH = 150;

export const FONT = '"Trebuchet MS", system-ui, sans-serif';

// The browser-local slot where the best run so far is kept.
export const BEST_KEY = 'emberfall.best';

export const PLAYER = {
  radius: 16,
  speed: 215,
  reach: 78,
  swingSeconds: 0.34,
  axeDamage: 25,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger lost each second while awake and on the move.
  hungerDrain: 0.42,
  // Health lost each second while starving.
  starveDamage: 2.0,
  // Health regained each second beside a lit campfire with food in you.
  fireHeal: 0.9,
};

export const WOLF = {
  radius: 15,
  speed: 158,
  hp: 50,
  damage: 10,
  attackRange: 34,
  attackCooldown: 1.25,
  // Wolves will not step inside this radius of a lit campfire.
  fireFear: 150,
  meatDrop: 2,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 3,
  rockHits: 3,
  rockStone: 2,
  bushBerries: 4,
};

// What each build costs. Order matters: the first short item is the one
// the "Need …" message names.
export const BUILD = {
  campfire: { wood: 5, stone: 3 },
  spike: { wood: 4 },
  torch: { wood: 2 },
};

export const FOOD = {
  berryHunger: 25,
  meatRawHunger: 10,
  meatRawHurt: 5,
  meatCookedHunger: 30,
  meatCookedHeal: 5,
};

// The inventory strip, in the order it is drawn. The key is the hotkey.
export const ITEMS = [
  { id: 'wood', color: '#b07a3f', name: 'Wood', key: '1' },
  { id: 'stone', color: '#9aa3ad', name: 'Stone', key: '2' },
  { id: 'berry', color: '#e5484d', name: 'Berry', key: '3' },
  { id: 'meat', color: '#d97b6c', name: 'Meat', key: '4' },
];

export const PALETTE = {
  text: '#f2ead8',
  muted: '#b8b39a',
  danger: '#ff5340',
  good: '#7ddc6a',
  panel: 'rgba(16, 20, 16, 0.78)',
  panelEdge: '#3a4a35',
  grass: '#5d8a46',
  grassDark: '#527c3e',
  grassLight: '#6b9a52',
  dirt: '#8a6b45',
  dirtDark: '#77592f',
  pond: '#3f7d8c',
  pondDeep: '#2f6472',
  pondEdge: '#c9d6a3',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2f',
  treeLeafLight: '#3f8a3a',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berryBush: '#2c5d2a',
  berry: '#e5484d',
  playerCloak: '#c96f2e',
  playerSkin: '#e8b98a',
  playerHat: '#7a4a21',
  wolf: '#7d838c',
  wolfDark: '#5b6068',
  wolfEye: '#ff5340',
  fire: '#ff9a2e',
  fireHot: '#ffd23e',
  spike: '#a9804f',
};
