// STARFORGE — keyboard + mouse input.
// The sim reads this, never the DOM directly: the same object can be driven
// by a real player in the browser or by a scripted pilot in Node tests.
// Mouse aim is in arena coordinates; the canvas scales it from the page.

export function makeInput() {
  const held = new Set();
  const pressed = new Set();
  return {
    // Movement keys currently down.
    held,
    // Keys pressed since the last consume (edge-triggered).
    pressed,
    // Mouse aim in arena pixels; starts dead centre of the sky.
    aimX: 640,
    aimY: 300,
    // Whether the fire button (mouse or Space) is down.
    firing: false,
    // Mouse position on the canvas, for menus (boon cards).
    mouseX: 0,
    mouseY: 0,
    clicked: false,

    down(code) {
      if (!held.has(code)) pressed.add(code);
      held.add(code);
      if (code === 'Space') this.firing = true;
    },
    up(code) {
      held.delete(code);
      if (code === 'Space') this.firing = false;
    },
    // True once for the frame the key went down, then consumed.
    tap(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    // Movement vector from WASD / arrows, normalised.
    steer() {
      let x = 0;
      let y = 0;
      if (held.has('ArrowLeft') || held.has('KeyA')) x -= 1;
      if (held.has('ArrowRight') || held.has('KeyD')) x += 1;
      if (held.has('ArrowUp') || held.has('KeyW')) y -= 1;
      if (held.has('ArrowDown') || held.has('KeyS')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    // End-of-frame housekeeping: edge presses live one frame only.
    endFrame() {
      pressed.clear();
      this.clicked = false;
    },
  };
}

// Wire a real browser's events into an input object. Kept apart from the
// sim so Node can import the sim without a window in sight.
export function attachBrowserInput(input, canvas) {
  const toArena = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * 1280,
      y: ((clientY - r.top) / r.height) * 720,
    };
  };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    input.down(e.code);
  });
  addEventListener('keyup', (e) => input.up(e.code));
  addEventListener('blur', () => {
    input.held.clear();
    input.firing = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toArena(e.clientX, e.clientY);
    input.aimX = p.x;
    input.aimY = p.y;
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toArena(e.clientX, e.clientY);
    input.aimX = p.x;
    input.aimY = p.y;
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.firing = true;
    input.clicked = true;
  });
  addEventListener('mouseup', () => {
    input.firing = false;
  });
}
