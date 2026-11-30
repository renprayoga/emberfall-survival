// Keyboard and mouse, boiled down to flags the loop reads. Nothing here
// knows the rules — it only reports what the player did, through hooks.

export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    gather: false,
    attack: false,
    eat: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    keys: new Set(),
  };
}

// The four directions, on WASD and on the arrow keys alike.
const MOVES = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

// One-shot keys: what each does when it goes down. The handlers get the
// input state, the hooks and the event, in that order.
const ACTIONS = {
  KeyE(input, hooks) {
    input.gather = true;
    hooks.onGather?.();
  },
  Space(input, hooks, e) {
    input.attack = true;
    hooks.onAttack?.();
    e.preventDefault();
  },
  KeyF(input, hooks) {
    input.eat = true;
    hooks.onEat?.();
  },
  KeyB(_input, hooks) {
    hooks.onBuildMenu?.();
  },
  Digit1(_input, hooks) {
    hooks.onBuild?.('campfire');
  },
  Digit2(_input, hooks) {
    hooks.onBuild?.('spike');
  },
  Digit3(_input, hooks) {
    hooks.onBuild?.('torch');
  },
  KeyP(_input, hooks) {
    hooks.onPause?.();
  },
  KeyM(_input, hooks) {
    hooks.onMute?.();
  },
  KeyR(_input, hooks) {
    hooks.onRestart?.();
  },
  Enter(_input, hooks) {
    hooks.onStart?.();
  },
  Digit4(_input, hooks) {
    hooks.onSelect?.('berry');
  },
  Digit5(_input, hooks) {
    hooks.onSelect?.('meat');
  },
};

export function attachInput(input, canvas, hooks) {
  function press(e) {
    if (e.repeat) return;
    const dir = MOVES[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    input.keys.add(e.code);
    ACTIONS[e.code]?.(input, hooks, e);
  }

  function release(e) {
    const dir = MOVES[e.code];
    if (dir) input[dir] = false;
    input.keys.delete(e.code);
  }

  function track(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  }

  function click(e) {
    track(e);
    hooks.onClick?.(input.mouseX, input.mouseY);
  }

  function mouseDown(e) {
    track(e);
    input.mouseDown = true;
    click(e);
  }

  function mouseUp() {
    input.mouseDown = false;
  }

  window.addEventListener('keydown', press);
  window.addEventListener('keyup', release);
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', mouseDown);
  window.addEventListener('mouseup', mouseUp);
  return () => {
    window.removeEventListener('keydown', press);
    window.removeEventListener('keyup', release);
  };
}
