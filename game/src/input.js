// Keyboard + mouse, in playfield coordinates. The game reads this once a step;
// edge presses (restart, pause, mute, upgrade keys) are consumed by main.js.

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    pressed: new Set(),
  };

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const sx = 1280 / rect.width;
    const sy = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * sx,
      y: (event.clientY - rect.top) * sy,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!event.repeat) state.pressed.add(event.key.toLowerCase());
    keys.add(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => {
    const p = toField(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toField(event);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.mouseDown = true;
    state.pressed.add('click');
  });
  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Movement + aim for this step: WASD/arrows steer, mouse aims, click or Space fires. */
  state.read = function read() {
    let mx = 0;
    let my = 0;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('w') || keys.has('arrowup')) my -= 1;
    if (keys.has('s') || keys.has('arrowdown')) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
    }
    return {
      moveX: mx,
      moveY: my,
      aimX: state.mouseX,
      aimY: state.mouseY,
      firing: state.mouseDown || keys.has(' '),
    };
  };

  /** True once for a key (or click) pressed since the last call. */
  state.takePressed = function takePressed(key) {
    if (state.pressed.has(key)) {
      state.pressed.delete(key);
      return true;
    }
    return false;
  };

  state.clearPressed = function clearPressed() {
    state.pressed.clear();
  };

  return state;
}
