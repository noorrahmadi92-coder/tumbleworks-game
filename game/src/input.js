// Tumbleworks — Crash Yard: mouse + keyboard. The game owns a small input
// state (pointer position, buttons, pressed keys) and the main loop reads
// it; nothing here knows about physics or rendering.
//
// For the headless rules sim there is nullInput(): every key up, no pointer,
// so a level can be stepped without a browser.

export function createInput(canvas) {
  const input = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false,
    mouseUp: false,
    keys: {},
    pressed: {},
    wheel: 0,
  };

  function pos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const p = pos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.mouseClicked = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('pointerup', (e) => {
    const p = pos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = false;
    input.mouseUp = true;
  });
  canvas.addEventListener('pointerleave', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys[e.key.toLowerCase()] = true;
    input.pressed[e.key.toLowerCase()] = true;
    if ([' ', 'arrowup', 'arrowdown'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys[e.key.toLowerCase()] = false;
  });

  return input;
}

// Call once per frame after the game has read the edge-triggered flags.
export function endFrame(input) {
  input.mouseClicked = false;
  input.mouseUp = false;
  input.pressed = {};
  input.wheel = 0;
}

export function nullInput() {
  return {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false,
    mouseUp: false,
    keys: {},
    pressed: {},
    wheel: 0,
  };
}
