// The valley itself: terrain, resources, wolves, structures and the clock.
// Pure simulation — no DOM, no canvas — so a headless Node test can play
// a whole night of it, and the browser only renders what this file decides.
import { BUILD, DAY_LENGTH, FOOD, GATHER, PLAYER, WOLF, WORLD } from './config.js';
import { makeRandom, range } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1 << 0;
export const EVENT_DAWN = 1 << 1;
export const EVENT_NIGHT = 1 << 2;

const SPAWN = { x: WORLD.width / 2, y: WORLD.height / 2 };
const POND = { x: 1920, y: 330, rx: 250, ry: 140 };

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1;
}

function farFromSpawn(x, y, d) {
  const dx = x - SPAWN.x;
  const dy = y - SPAWN.y;
  return dx * dx + dy * dy > d * d;
}

export function makeWorld(seed) {
  const rng = makeRandom(seed);
  const world = {
    seed,
    rng,
    day: 1,
    time: 0.06, // just after dawn, so the first morning is long
    elapsed: 0,
    night: false,
    rain: 0,
    rainTarget: 0,
    rainTimer: 40,
    spawnTimer: 0,
    player: {
      inv: { berry: 2, wood: 0, stone: 0, meat: 0 },
      selected: 'berry',
      x: SPAWN.x,
      y: SPAWN.y,
      facing: -Math.PI / 2,
      moving: false,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      swing: 0,
      swingKind: null,
      hurtFlash: 0,
      eatFlash: 0,
    },
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    tufts: [],
    stumps: [],
    campfires: [],
    spikes: [],
    torches: [],
    wolves: [],
    drops: [],
    particles: [],
    floats: [],
    wolvesBeaten: 0,
    gathered: 0,
    built: 0,
    over: false,
    overReason: '',
    message: '',
    messageT: 0,
  };
  scatter(world, rng);
  return world;
}

function scatter(world, rng) {
  const placed = [];
  function spot(minSpawn, margin) {
    let tries = 0;
    while (tries < 60) {
      tries += 1;
      const x = range(rng, 90, WORLD.width - 90);
      const y = range(rng, 90, WORLD.height - 90);
      if (!farFromSpawn(x, y, minSpawn) || inPond(x, y)) continue;
      const clear = !placed.some((p) => {
        const dx = x - p.x;
        const dy = y - p.y;
        return dx * dx + dy * dy < margin * margin;
      });
      if (!clear) continue;
      placed.push({ x, y });
      return { x, y };
    }
    return null;
  }
  function placeMany(list, count, minSpawn, margin, make) {
    for (let i = 0; i < count; i += 1) {
      const s = spot(minSpawn, margin);
      if (s) list.push(make(s));
    }
  }
  placeMany(world.trees, 26, 180, 110, (s) => ({
    ...s,
    kind: KIND_TREE,
    hp: GATHER.treeHits,
    maxHp: GATHER.treeHits,
    sway: rng() * Math.PI * 2,
  }));
  placeMany(world.rocks, 14, 160, 120, (s) => ({
    ...s,
    kind: KIND_ROCK,
    hp: GATHER.rockHits,
    maxHp: GATHER.rockHits,
    size: range(rng, 22, 34),
  }));
  placeMany(world.bushes, 12, 160, 130, (s) => ({
    ...s,
    kind: KIND_BUSH,
    berries: GATHER.bushBerries,
    regrow: 0,
  }));
  placeMany(world.flowers, 70, 60, 26, (s) => ({
    ...s,
    color: rng() < 0.5 ? '#e8d44d' : '#e58ab0',
  }));
  let tuft = 0;
  while (tuft < 220) {
    tuft += 1;
    const x = range(rng, 40, WORLD.width - 40);
    const y = range(rng, 40, WORLD.height - 40);
    if (inPond(x, y)) continue;
    world.tufts.push({ x, y, h: range(rng, 5, 10) });
  }
}

/** 0 = full day, 1 = deep night; smooth through dusk and dawn. */
export function darkness(world) {
  const t = world.time;
  return t < 0.5
    ? 0
    : t < 0.62
      ? (t - 0.5) / 0.12
      : t < 0.92
        ? 1
        : 1 - (t - 0.92) / 0.08;
}

export function isNight(world) {
  // Night is when the dark has passed halfway in.
  return darkness(world) > 0.55;
}

export function clockLabel(world) {
  const hour = (6 + world.time * 24) % 24;
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return hh + ':' + mm;
}

function say(world, text) {
  world.messageT = 4;
  world.message = text;
}

export function nearestResource(world, maxDist) {
  const p = world.player;
  let best = null;
  let bestD = maxDist;
  const lists = [world.trees, world.rocks, world.bushes];
  for (const list of lists) {
    for (const r of list) {
      const d = Math.hypot(r.x - p.x, r.y - p.y);
      if (d >= bestD) continue;
      best = r;
      bestD = d;
    }
  }
  return best;
}

function burst(world, x, y, color, n, speed) {
  let i = 0;
  while (i < n) {
    i += 1;
    const a = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.4, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: range(world.rng, 0.35, 0.7),
      maxLife: 0.7,
      size: range(world.rng, 2, 4.5),
      color,
    });
  }
}

function floatText(world, x, y, text, color) {
  world.floats.push({ text, color, x, y, life: 1.1, maxLife: 1.1 });
}

function applyGatherHit(world, res) {
  const p = world.player;
  switch (res.kind) {
    case KIND_BUSH: {
      if (res.berries <= 0) return null;
      const n = res.berries;
      res.berries = 0;
      res.regrow = 45;
      p.inv.berry += n;
      world.gathered += n;
      floatText(world, res.x, res.y - 30, `+${n} Berries`, '#ff7a7a');
      burst(world, res.x, res.y - 10, '#e5484d', 6, 70);
      return 'berry';
    }
    case KIND_ROCK: {
      res.hp -= 1;
      burst(world, res.x, res.y - 8, '#b9bec6', 5, 90);
      if (res.hp > 0) return null;
      p.inv.stone += GATHER.rockStone;
      world.gathered += GATHER.rockStone;
      floatText(world, res.x, res.y - 40, `+${GATHER.rockStone} Stone`, '#cfd4da');
      world.rocks.splice(world.rocks.indexOf(res), 1);
      return 'stone';
    }
    default: {
      res.hp -= 1;
      burst(world, res.x, res.y - 20, '#b07a3f', 5, 90);
      if (res.hp > 0) return null;
      p.inv.wood += GATHER.treeWood;
      world.gathered += GATHER.treeWood;
      floatText(world, res.x, res.y - 46, `+${GATHER.treeWood} Wood`, '#e8c07a');
      world.stumps.push({ x: res.x, y: res.y });
      world.trees.splice(world.trees.indexOf(res), 1);
      return 'wood';
    }
  }
}

export function gather(world) {
  const p = world.player;
  if (world.over || p.swing > 0) return null;
  const res = nearestResource(world, PLAYER.reach);
  if (!res) return null;
  p.swingTarget = res;
  p.swingKind = 'gather';
  p.swing = PLAYER.swingSeconds;
  p.facing = Math.atan2(res.y - p.y, res.x - p.x);
  return 'swing';
}

export function attack(world) {
  const p = world.player;
  if (world.over || p.swing > 0) return null;
  p.swing = PLAYER.swingSeconds;
  p.swingKind = 'attack';
  return 'swing';
}

/** Eat the selected food; meat cooks itself beside a campfire. */
export function eat(world) {
  const p = world.player;
  if (world.over) return null;
  const nearFire = world.campfires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 150);
  if (p.selected === 'berry') {
    if (p.inv.berry <= 0) return null;
    p.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
    p.eatFlash = 0.4;
    floatText(world, p.x, p.y - 34, `+${FOOD.berryHunger} Hunger`, '#7ddc6a');
    return 'eat';
  }
  if (p.selected === 'meat') {
    if (p.inv.meat <= 0) return null;
    p.inv.meat -= 1;
    if (nearFire) {
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meatCookedHunger);
      p.health = Math.min(PLAYER.maxHealth, p.health + FOOD.meatCookedHeal);
      floatText(world, p.x, p.y - 34, `Cooked! +${FOOD.meatCookedHunger} Hunger`, '#ffd23e');
    } else {
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meatRawHunger);
      p.health = Math.max(1, p.health - FOOD.meatRawHurt);
      floatText(world, p.x, p.y - 34, `Raw meat… -${FOOD.meatRawHurt} HP`, '#ff9a7a');
    }
    p.eatFlash = 0.4;
    return 'eat';
  }
  return null;
}

export function tryBuild(world, kind) {
  const p = world.player;
  if (world.over) return null;
  const cost = BUILD[kind];
  if (!cost) return null;
  for (const [item, n] of Object.entries(cost)) {
    const have = p.inv[item] ?? 0;
    if (have < n) {
      say(world, `Need ${n} ${item} — you have ${have}`);
      return 'deny';
    }
  }
  const x = p.x + Math.cos(p.facing) * 52;
  const y = p.y + Math.sin(p.facing) * 52;
  const cramped =
    x < 60 || x > WORLD.width - 60 || y < 60 || y > WORLD.height - 60 || inPond(x, y);
  if (cramped) {
    say(world, 'No room to build here');
    return 'deny';
  }
  for (const [item, n] of Object.entries(cost)) p.inv[item] -= n;
  if (kind === 'campfire') world.campfires.push({ x, y, lit: true });
  else if (kind === 'spike') world.spikes.push({ x, y, hp: 40 });
  else if (kind === 'torch') world.torches.push({ x, y });
  world.built += 1;
  burst(world, x, y, '#ffd23e', 10, 110);
  const label =
    kind === 'campfire' ? 'Campfire lit!' : kind === 'spike' ? 'Spike wall up!' : 'Torch placed!';
  floatText(world, x, y - 30, label, '#ffd23e');
  return 'build';
}

function spawnWolf(world) {
  const p = world.player;
  const a = world.rng() * Math.PI * 2;
  const d = range(world.rng, 420, 560);
  let x = p.x + Math.cos(a) * d;
  let y = p.y + Math.sin(a) * d;
  x = Math.max(60, Math.min(WORLD.width - 60, x));
  y = Math.max(60, Math.min(WORLD.height - 60, y));
  if (inPond(x, y)) return;
  const speed = WOLF.speed * range(world.rng, 0.92, 1.1);
  const growl = range(world.rng, 0, 1);
  world.wolves.push({ x, y, hp: WOLF.hp, speed, attackCd: 0, growl, hitFlash: 0 });
}

// How hard the lit campfires push this wolf away, as a vector.
function firePush(world, w) {
  let fx = 0;
  let fy = 0;
  for (const f of world.campfires) {
    const dx = w.x - f.x;
    const dy = w.y - f.y;
    const fd = Math.hypot(dx, dy) || 1;
    if (fd >= WOLF.fireFear) continue;
    const pull = 1 - fd / WOLF.fireFear;
    fx += (dx / fd) * pull;
    fy += (dy / fd) * pull;
  }
  return [fx, fy];
}

// True when a spike wall stands in the wolf's next step.
function spikeAhead(world, w, mx, my, dt) {
  const nx = w.x + mx * w.speed * dt;
  const ny = w.y + my * w.speed * dt;
  for (const s of world.spikes) {
    const dx = nx - s.x;
    const dy = ny - s.y;
    if (dx * dx + dy * dy < 30 * 30) return true;
  }
  return false;
}

function stepWolves(world, dt) {
  const p = world.player;
  for (const w of world.wolves) {
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    // A lit campfire pushes wolves back: they circle it, they never cross it.
    let mx = dx / d;
    let my = dy / d;
    const [pushX, pushY] = firePush(world, w);
    if (pushX !== 0 || pushY !== 0) {
      mx = mx * 0.35 + pushX * 1.4;
      my = my * 0.35 + pushY * 1.4;
      const m = Math.hypot(mx, my) || 1;
      mx /= m;
      my /= m;
    }
    // Spike walls are solid: a wolf slides around them and chews when stuck.
    if (!spikeAhead(world, w, mx, my, dt)) {
      w.x += mx * w.speed * dt;
      w.y += my * w.speed * dt;
    } else if (w.attackCd <= 0) {
      for (const s of world.spikes) {
        if (Math.hypot(w.x - s.x, w.y - s.y) >= 46) continue;
        s.hp -= 12;
        burst(world, s.x, s.y, '#a9804f', 4, 70);
        if (s.hp <= 0) world.spikes.splice(world.spikes.indexOf(s), 1);
        break;
      }
      w.attackCd = 0.8;
    }
    w.x = Math.max(30, Math.min(WORLD.width - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD.height - 30, w.y));
    w.attackCd -= dt;
    w.hitFlash = Math.max(0, w.hitFlash - dt);
    w.growl -= dt;
    if (d < WOLF.attackRange + PLAYER.radius && w.attackCd <= 0 && p.hurtFlash <= 0) {
      p.health -= WOLF.damage;
      p.hurtFlash = 0.7;
      w.attackCd = WOLF.attackCooldown;
      burst(world, p.x, p.y, '#ff5340', 7, 100);
      floatText(world, p.x, p.y - 34, `-${WOLF.damage} HP`, '#ff5340');
      if (p.health <= 0) {
        p.health = 0;
        world.over = true;
        world.overReason = 'The wolves got you on night ' + world.day + '.';
      }
    }
  }
}

function resolveSwing(world) {
  const p = world.player;
  if (p.swingKind === 'gather') {
    const res = p.swingTarget;
    p.swingTarget = null;
    if (res && Math.hypot(res.x - p.x, res.y - p.y) < PLAYER.reach + 30) {
      applyGatherHit(world, res);
    }
    return;
  }
  if (p.swingKind !== 'attack') return;
  for (const w of [...world.wolves]) {
    const dx = w.x - p.x;
    const dy = w.y - p.y;
    if (Math.hypot(dx, dy) > PLAYER.reach + 20) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.2) continue;
    w.hp -= PLAYER.axeDamage;
    w.hitFlash = 0.25;
    burst(world, w.x, w.y, '#ff5340', 6, 110);
    floatText(world, w.x, w.y - 26, `-${PLAYER.axeDamage}`, '#ffd23e');
    if (w.hp > 0) continue;
    world.wolves.splice(world.wolves.indexOf(w), 1);
    world.wolvesBeaten += 1;
    for (let i = 0; i < WOLF.meatDrop; i += 1) {
      world.drops.push({
        x: w.x + range(world.rng, -24, 24),
        y: w.y + range(world.rng, -24, 24),
        kind: 'meat',
      });
    }
    floatText(world, w.x, w.y - 40, 'Wolf down! +2 Meat', '#ffd23e');
  }
}

export function step(world, dt, input) {
  if (world.over) return EVENT_NONE;
  let events = EVENT_NONE;
  const p = world.player;
  world.elapsed += dt;

  // --- the clock: a day rolls over at dawn ---
  const prevTime = world.time;
  world.time += dt / DAY_LENGTH;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
    events |= EVENT_DAWN;
    say(world, `Day ${world.day} — you survived the night!`);
  }
  if (isNight(world) && !isNight({ time: prevTime })) {
    events |= EVENT_NIGHT;
    say(world, 'Night falls — the wolves are hunting!');
  }
  world.night = isNight(world);

  // --- weather: rain drifts in and out on a slow seeded schedule ---
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.rainTarget = world.rainTarget > 0.5 ? 0 : range(world.rng, 0.5, 1);
    world.rainTimer = range(world.rng, 25, 60);
  }
  world.rain += (world.rainTarget - world.rain) * dt * 0.3;

  // --- movement ---
  let mx = 0;
  let my = 0;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const m = Math.hypot(mx, my);
    mx /= m;
    my /= m;
    p.facing = Math.atan2(my, mx);
    const nx = p.x + mx * PLAYER.speed * dt;
    const ny = p.y + my * PLAYER.speed * dt;
    if (!inPond(nx, p.y)) p.x = nx;
    if (!inPond(p.x, ny)) p.y = ny;
    p.x = Math.max(30, Math.min(WORLD.width - 30, p.x));
    p.y = Math.max(30, Math.min(WORLD.height - 30, p.y));
  }

  // --- the swing resolves halfway through, so the axe visibly lands ---
  if (p.swing > 0) {
    const before = p.swing;
    p.swing -= dt;
    if (before > PLAYER.swingSeconds / 2 && p.swing <= PLAYER.swingSeconds / 2) {
      resolveSwing(world);
    }
    if (p.swing <= 0) {
      p.swing = 0;
      p.swingKind = null;
    }
  }
  if (input.gather) {
    gather(world);
    input.gather = false;
  }
  if (input.attack) {
    attack(world);
    input.attack = false;
  }
  if (input.eat) {
    eat(world);
    input.eat = false;
  }

  // --- hunger, starvation, fire warmth ---
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
  const nearFire = world.campfires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 150);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamage * dt;
    if (p.health <= 0) {
      p.health = 0;
      world.over = true;
      world.overReason = 'You starved on day ' + world.day + '.';
    }
  } else if (nearFire && p.hunger > 40) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.fireHeal * dt);
  }
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.eatFlash = Math.max(0, p.eatFlash - dt);

  // --- berry bushes regrow ---
  for (const b of world.bushes) {
    if (b.berries > 0) continue;
    b.regrow -= dt;
    if (b.regrow <= 0) b.berries = GATHER.bushBerries;
  }

  // --- wolves hunt at night ---
  if (world.night) {
    world.spawnTimer -= dt;
    const cap = 2 + Math.min(3, world.day);
    if (world.spawnTimer <= 0 && world.wolves.length < cap) {
      spawnWolf(world);
      world.spawnTimer = 6;
    }
  }
  stepWolves(world, dt);

  // --- pick up meat drops by walking over them ---
  for (const d of [...world.drops]) {
    if (Math.hypot(d.x - p.x, d.y - p.y) >= 34) continue;
    p.inv.meat += 1;
    floatText(world, d.x, d.y - 20, '+1 Meat', '#d97b6c');
    world.drops.splice(world.drops.indexOf(d), 1);
  }

  // --- particles and floating text ---
  for (const pt of [...world.particles]) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
    pt.life -= dt;
    if (pt.life <= 0) world.particles.splice(world.particles.indexOf(pt), 1);
  }
  for (const f of [...world.floats]) {
    f.y -= 26 * dt;
    f.life -= dt;
    if (f.life <= 0) world.floats.splice(world.floats.indexOf(f), 1);
  }
  if (world.messageT > 0) world.messageT -= dt;

  if (world.over) return events | EVENT_OVER;
  return events;
}

export function reset(world) {
  const fresh = makeWorld(world.seed);
  for (const k of Object.keys(fresh)) world[k] = fresh[k];
}

export function score(world) {
  return {
    days: world.day,
    wolves: world.wolvesBeaten,
    gathered: world.gathered,
    built: world.built,
  };
}
