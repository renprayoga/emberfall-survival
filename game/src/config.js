// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, and the
// world itself is a 2400x1500 valley the camera roams over.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1500 };

/** Seconds of real time in one full day, dawn to dawn. */
export const DAY_LENGTH = 150;

/** Fixed simulation step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 215,
  reach: 78,
  swingSeconds: 0.34,
  axeDamage: 25,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second while awake and moving. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDamage: 2.0,
  /** Health regained per second beside a lit campfire with food in you. */
  fireHeal: 0.9,
};

export const WOLF = {
  radius: 15,
  speed: 158,
  hp: 50,
  damage: 10,
  attackRange: 34,
  attackCooldown: 1.25,
  /** Wolves will not step inside this radius of a lit campfire. */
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

export const ITEMS = [
  { id: 'wood', name: 'Wood', key: '1', color: '#b07a3f' },
  { id: 'stone', name: 'Stone', key: '2', color: '#9aa3ad' },
  { id: 'berry', name: 'Berry', key: '3', color: '#e5484d' },
  { id: 'meat', name: 'Meat', key: '4', color: '#d97b6c' },
];

export const PALETTE = {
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
  panel: 'rgba(16, 20, 16, 0.78)',
  panelEdge: '#3a4a35',
  text: '#f2ead8',
  muted: '#b8b39a',
  danger: '#ff5340',
  good: '#7ddc6a',
};

export const FONT = '"Trebuchet MS", system-ui, sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
