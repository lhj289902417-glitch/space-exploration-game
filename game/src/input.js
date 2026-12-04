// input.js — keyboard and mouse, translated into plain intentions for the game.

export function createInputState() {
  return {
    keys: new Set(),
    mouseX: 0, mouseY: 0, mouseDown: false,
    clickedAt: null,        // {x, y} in canvas pixels, consumed by the game
    pressedOnce: new Set(), // edge-triggered keys, consumed each frame
  };
}

const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyE', 'KeyF', 'KeyR', 'KeyM', 'KeyP', 'Space', 'ShiftLeft', 'ShiftRight',
  'Digit1', 'Digit2', 'Digit3',
]);

export function bindKeyboard(input, onFirstGesture) {
  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) input.pressedOnce.add(event.code);
    input.keys.add(event.code);
    onFirstGesture();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouseDown = false;
  });
}

export function bindMouse(input, canvas, onFirstGesture) {
  const toCanvasPixels = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvasPixels(event);
    input.mouseX = p.x; input.mouseY = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toCanvasPixels(event);
    input.mouseX = p.x; input.mouseY = p.y;
    input.mouseDown = true;
    input.clickedAt = p;
    onFirstGesture();
  });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });
}

// The thrust wish: WASD or arrows, boost on Shift, brake on Space.
export function readThrustWish(input) {
  const k = input.keys;
  let x = 0, y = 0;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  return {
    x, y,
    boost: k.has('ShiftLeft') || k.has('ShiftRight'),
    brake: k.has('Space'),
  };
}

export function scanHeld(input) {
  return input.keys.has('KeyE') || input.mouseDown;
}

export function consumePress(input, code) {
  if (!input.pressedOnce.has(code)) return false;
  input.pressedOnce.delete(code);
  return true;
}

export function consumeClick(input) {
  const click = input.clickedAt;
  input.clickedAt = null;
  return click;
}

export function clearFrameEdges(input) {
  input.pressedOnce.clear();
}
