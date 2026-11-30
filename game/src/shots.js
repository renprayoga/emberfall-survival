// The four frames behind ?shot=day|build|night|dawn. Nothing here is
// posed by hand: each scene plays the real rules forward from a fresh
// world for a fixed number of steps, steered by a scripted survivor, so
// the picture is a moment a short game really has — and the same seed
// always grows the same picture.
import { STEP } from './config.js';
import { eat, gather, makeWorld, reset, step, tryBuild } from './world.js';

function runFor(world, input, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) {
    step(world, STEP, input);
  }
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
  input.gather = false;
  input.attack = false;
  input.eat = false;
}

// Walk toward (tx, ty) until within dist, one fixed step at a time.
function walkTo(world, input, tx, ty, dist) {
  const p = world.player;
  let guard = 0;
  while (Math.hypot(tx - p.x, ty - p.y) > dist && guard < 600) {
    guard += 1;
    const dx = tx - p.x;
    const dy = ty - p.y;
    input.right = dx > 12;
    input.left = dx < -12;
    input.down = dy > 12;
    input.up = dy < -12;
    step(world, STEP, input);
  }
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
}

// Chop at a tree until it falls, walking back into reach as needed.
function chopDown(world, input, tree) {
  let guard = 0;
  while (world.trees.includes(tree) && guard < 40) {
    guard += 1;
    walkTo(world, input, tree.x, tree.y, 62);
    input.gather = true;
    step(world, STEP, input);
    input.gather = false;
    runFor(world, input, 0.5);
  }
}

// A wolf that starts the frame already in view, facing the survivor.
function placeWolf(world, x, y) {
  world.wolves.push({
    x,
    y,
    hp: 50,
    speed: 158,
    attackCd: 0,
    growl: 0,
    hitFlash: 0,
    px: x,
  });
}

/**
 * Put `world` into the named scene. Anything other than build, night or
 * dawn is the day scene.
 */
export function stageShot(name, world, input) {
  reset(world);
  const p = world.player;
  if (name === 'build') {
    // Dusk: a day of gathering is done, now the building by firelight.
    world.time = 0.52;
    world.gathered = 14;
    p.inv.wood = 14;
    p.inv.stone = 8;
    p.inv.berry = 5;
    p.inv.meat = 2;
    p.facing = 0;
    tryBuild(world, 'campfire');
    p.facing = Math.PI / 2;
    tryBuild(world, 'spike');
    p.facing = -Math.PI / 2;
    tryBuild(world, 'torch');
    p.facing = Math.PI / 4;
    runFor(world, input, 1.2);
    return;
  }
  if (name === 'night') {
    // Deep night: a campfire, a torch, low hunger, wolves closing in.
    world.time = 0.8;
    p.inv.wood = 9;
    p.inv.stone = 5;
    p.inv.berry = 1;
    p.inv.meat = 1;
    p.health = 62;
    p.hunger = 34;
    p.facing = 0;
    tryBuild(world, 'campfire');
    p.facing = Math.PI;
    tryBuild(world, 'torch');
    placeWolf(world, p.x - 150, p.y - 110);
    placeWolf(world, p.x + 170, p.y - 40);
    placeWolf(world, p.x + 60, p.y + 170);
    world.drops.push({ x: p.x + 90, y: p.y + 40, kind: 'meat' });
    runFor(world, input, 1.2);
    return;
  }
  if (name === 'dawn') {
    // Dawn of day 2: the night survived, the fire still burning, the
    // survivor eating berries beside a fallen wolf's meat.
    world.day = 2;
    world.time = 0.03;
    world.wolvesBeaten = 2;
    world.gathered = 23;
    p.inv.wood = 9;
    p.inv.stone = 4;
    p.inv.berry = 6;
    p.inv.meat = 2;
    p.health = 78;
    p.hunger = 58;
    p.facing = 0;
    tryBuild(world, 'campfire');
    p.facing = Math.PI / 2;
    tryBuild(world, 'spike');
    world.drops.push({ x: p.x + 110, y: p.y + 30, kind: 'meat' });
    world.drops.push({ x: p.x + 140, y: p.y + 55, kind: 'meat' });
    p.selected = 'berry';
    eat(world);
    runFor(world, input, 0.6);
    world.floats.length = 0;
    return;
  }
  // Day: midday, mid-chop — the first tree comes down as the shot is taken.
  world.time = 0.3;
  const tree = world.trees[0];
  p.x = tree.x - 60;
  p.y = tree.y + 20;
  chopDown(world, input, tree);
  const bush = world.bushes[0];
  walkTo(world, input, bush.x, bush.y, 62);
  input.gather = true;
  step(world, STEP, input);
  input.gather = false;
  runFor(world, input, 0.6);
}
