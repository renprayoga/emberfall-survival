// EMBERFALL — keyboard and mouse, boiled down to flags the loop reads.
//
// Nothing in here knows the rules of the game: this module only reports
// what the player did, through a state object the simulation polls and
// through hook callbacks the main loop wires up. All meaning — what "E"
// gathers, what "1" builds — lives in the tables below, so the bindings
// can be read (and changed) in one place instead of being scattered
// through event handlers.
//
// Two kinds of binding:
//   * movement keys, held down: they set a direction flag while held and
//     clear it on release (WASD and the arrow keys both work),
//   * action keys, fired once per press: they set a one-shot flag and/or
//     call a hook, then the simulation consumes the flag.

// ---------------------------------------------------------------------------
// The state object
// ---------------------------------------------------------------------------

// A fresh input state. The loop reads `up/down/left/right` every step and
// consumes `gather/attack/eat` the moment it acts on them; `keys` keeps
// the raw set of codes currently held down for anything that wants it.
// Mouse coordinates are in canvas pixels, already scaled from the page.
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

// Put every flag back to "nothing pressed". The staged scenes use this
// between shots so no key leaks from one scene into the next.
export function clearInput(input) {
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
  input.gather = false;
  input.attack = false;
  input.eat = false;
  input.mouseDown = false;
  input.keys.clear();
}

// ---------------------------------------------------------------------------
// The binding tables
// ---------------------------------------------------------------------------

// Held-down movement keys. Each entry maps a physical key code to the
// direction flag it drives. Both WASD and the arrows point at the same
// four flags, so either hand can steer.
const DIRECTION_KEYS = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

// One-shot action keys. Each row says, for one key code:
//   flag    — a one-shot flag to raise on the state (optional),
//   hook    — the hook to call on `hooks` (optional),
//   arg     — a value handed to the hook (optional),
//   prevent — whether the browser's default for the key is suppressed
//             (space would otherwise scroll the page).
const ACTION_KEYS = [
  { code: 'KeyE', flag: 'gather', hook: 'onGather' },
  { code: 'Space', flag: 'attack', hook: 'onAttack', prevent: true },
  { code: 'KeyF', flag: 'eat', hook: 'onEat' },
  { code: 'KeyB', hook: 'onBuildMenu' },
  { code: 'Digit1', hook: 'onBuild', arg: 'campfire' },
  { code: 'Digit2', hook: 'onBuild', arg: 'spike' },
  { code: 'Digit3', hook: 'onBuild', arg: 'torch' },
  { code: 'Digit4', hook: 'onSelect', arg: 'berry' },
  { code: 'Digit5', hook: 'onSelect', arg: 'meat' },
  { code: 'KeyP', hook: 'onPause' },
  { code: 'KeyM', hook: 'onMute' },
  { code: 'KeyR', hook: 'onRestart' },
  { code: 'Enter', hook: 'onStart' },
];

// The same rows indexed by key code, so a keydown is one table lookup.
const ACTIONS_BY_CODE = new Map(ACTION_KEYS.map((row) => [row.code, row]));

// Run one action row: raise its flag, call its hook with its argument
// (when the hook exists — every hook is optional), and suppress the
// browser default when the row asks for it.
function fireAction(row, input, hooks, event) {
  if (row.flag) input[row.flag] = true;
  const handler = hooks[row.hook];
  if (handler) handler(row.arg);
  if (row.prevent) event.preventDefault();
}

// ---------------------------------------------------------------------------
// Wiring it to the page
// ---------------------------------------------------------------------------

// Attach listeners to the window and the canvas and return a detach
// function. The detach only removes the two window key listeners — the
// canvas mouse listeners stay for the life of the page, exactly as the
// game expects.
export function attachInput(input, canvas, hooks) {
  // A key goes down: ignore auto-repeat, set a direction flag when the
  // key steers, remember the code, then fire its action row if it has one.
  function press(event) {
    if (event.repeat) return;
    const direction = DIRECTION_KEYS[event.code];
    if (direction) {
      input[direction] = true;
      event.preventDefault();
    }
    input.keys.add(event.code);
    const row = ACTIONS_BY_CODE.get(event.code);
    if (row) fireAction(row, input, hooks, event);
  }

  // A key comes up: clear its direction flag and forget the code.
  function release(event) {
    const direction = DIRECTION_KEYS[event.code];
    if (direction) input[direction] = false;
    input.keys.delete(event.code);
  }

  // Translate a pointer event into canvas pixels and store the position.
  function track(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  }

  // A click on the canvas: track the position, then tell the game where.
  function click(event) {
    track(event);
    hooks.onClick?.(input.mouseX, input.mouseY);
  }

  // Mouse button down on the canvas: track, remember the button is held,
  // and treat it as a click as well.
  function mouseDown(event) {
    track(event);
    input.mouseDown = true;
    click(event);
  }

  // Mouse button released anywhere: the button is no longer held.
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
