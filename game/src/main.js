// The loop: input, fixed-step simulation, render — and the staged scenes
// the screenshots are taken from (?shot=day|build|night|dawn&seed=N).
import { BEST_KEY, STEP, VIEW } from './config.js';
import { attachInput, makeInput } from './input.js';
import { cameraFor, render } from './render.js';
import {
  EVENT_DAWN,
  EVENT_NIGHT,
  EVENT_OVER,
  attack,
  eat,
  gather,
  makeWorld,
  reset,
  step,
  tryBuild,
} from './world.js';
import { ensureAudio, sfx, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const world = makeWorld(seed);
const input = makeInput();
const ui = {
  screen: shotName ? 'play' : 'title',
  paused: false,
  buildOpen: false,
  best: null,
};
try {
  const raw = window.localStorage.getItem(BEST_KEY);
  if (raw) ui.best = JSON.parse(raw);
} catch {
  // Fresh browser, private mode, or no best run yet — play on regardless.
}

function saveBest() {
  const run = { days: world.day, wolves: world.wolvesBeaten };
  const better =
    !ui.best ||
    run.days > ui.best.days ||
    (run.days === ui.best.days && run.wolves > ui.best.wolves);
  if (!better) return;
  ui.best = run;
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(run));
  } catch {
    // Private mode: the run is still the best, it just is not kept.
  }
}

// Turn the survivor to face a point on the screen.
function faceMouse(x, y) {
  const cam = cameraFor(world);
  const wx = x + cam.x;
  const wy = y + cam.y;
  world.player.facing = Math.atan2(wy - world.player.y, wx - world.player.x);
}

// Clicking a nearby resource gathers it; clicking elsewhere swings the axe.
function clickAt(x, y) {
  const p = world.player;
  const cam = cameraFor(world);
  const wx = x + cam.x;
  const wy = y + cam.y;
  let near = null;
  let best = 1e9;
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const r of list) {
      const d = Math.hypot(r.x - wx, r.y - wy);
      if (d < best) {
        best = d;
        near = r;
      }
    }
  }
  if (near && best < 60 && Math.hypot(near.x - p.x, near.y - p.y) < 90) {
    if (gather(world) === 'swing') sfx.chop();
  } else if (attack(world) === 'swing') {
    sfx.swing();
  }
}

const hooks = {
  onGather() {
    if (ui.screen !== 'play' || ui.paused) return;
    if (gather(world) === 'swing') sfx.chop();
  },
  onAttack() {
    if (ui.screen !== 'play' || ui.paused) return;
    if (attack(world) === 'swing') sfx.swing();
  },
  onEat() {
    if (ui.screen !== 'play' || ui.paused) return;
    if (eat(world) === 'eat') sfx.eat();
    else sfx.deny();
  },
  onBuildMenu() {
    if (ui.screen !== 'play' || ui.paused) return;
    ui.buildOpen = !ui.buildOpen;
  },
  onBuild(kind) {
    if (ui.screen !== 'play' || ui.paused || !ui.buildOpen) return;
    const r = tryBuild(world, kind);
    if (r === 'build') {
      sfx.build();
      if (kind === 'campfire') sfx.fire();
      ui.buildOpen = false;
    } else if (r === 'deny') {
      sfx.deny();
    }
  },
  onPause() {
    if (ui.screen === 'play') ui.paused = !ui.paused;
  },
  onMute() {
    const m = toggleMute();
    world.message = m ? 'Sound off' : 'Sound on';
    world.messageT = 1.5;
  },
  onRestart() {
    if (world.over) {
      reset(world);
      ui.screen = 'play';
      ui.paused = false;
    }
  },
  onStart() {
    if (ui.screen === 'title') {
      ui.screen = 'play';
      ensureAudio();
    }
  },
  onSelect(item) {
    if (ui.screen === 'play') world.player.selected = item;
  },
  onClick(x, y) {
    ensureAudio();
    if (ui.screen === 'title') {
      ui.screen = 'play';
      return;
    }
    if (ui.screen !== 'play' || ui.paused || world.over) return;
    faceMouse(x, y);
    clickAt(x, y);
  },
};
attachInput(input, canvas, hooks);

// --- staged screenshot scenes: the real rules, played forward ---
if (shotName) {
  stageShot(shotName, world, input);
  render(ctx, world, ui);
  document.title = `EMBERFALL — ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  let lastGrowl = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (ui.screen !== 'play' || ui.paused) {
      render(ctx, world, ui);
      return;
    }
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = step(world, STEP, input);
      if (events & EVENT_DAWN) sfx.dawn();
      if (events & EVENT_NIGHT) sfx.night();
      if (events & EVENT_OVER) {
        sfx.over();
        saveBest();
      }
      if (world.night && world.wolves.length > 0 && world.elapsed - lastGrowl > 7) {
        lastGrowl = world.elapsed;
        sfx.growl();
      }
    }
    render(ctx, world, ui);
  };
  requestAnimationFrame(frame);
}
