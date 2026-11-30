// Keyboard and mouse, kept in one place so the loop only ever reads flags.
export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    gather: false, attack: false, eat: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    keys: new Set(),
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function attachInput(input, canvas, hooks) {
  const down = (e) => {
    if (e.repeat) return;
    const flag = KEYMAP[e.code];
    if (flag) { input[flag] = true; e.preventDefault(); }
    input.keys.add(e.code);
    if (e.code === 'KeyE') { input.gather = true; hooks.onGather?.(); }
    if (e.code === 'Space') { input.attack = true; hooks.onAttack?.(); e.preventDefault(); }
    if (e.code === 'KeyF') { input.eat = true; hooks.onEat?.(); }
    if (e.code === 'KeyB') hooks.onBuildMenu?.();
    if (e.code === 'Digit1') hooks.onBuild?.('campfire');
    if (e.code === 'Digit2') hooks.onBuild?.('spike');
    if (e.code === 'Digit3') hooks.onBuild?.('torch');
    if (e.code === 'KeyP') hooks.onPause?.();
    if (e.code === 'KeyM') hooks.onMute?.();
    if (e.code === 'KeyR') hooks.onRestart?.();
    if (e.code === 'Enter') hooks.onStart?.();
    if (e.code === 'Digit4') hooks.onSelect?.('berry');
    if (e.code === 'Digit5') hooks.onSelect?.('meat');
  };
  const up = (e) => {
    const flag = KEYMAP[e.code];
    if (flag) input[flag] = false;
    input.keys.delete(e.code);
  };
  const mouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  };
  const click = (e) => {
    mouse(e);
    hooks.onClick?.(input.mouseX, input.mouseY);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', mouse);
  canvas.addEventListener('mousedown', (e) => { mouse(e); input.mouseDown = true; click(e); });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}
