// Keyboard and mouse state for the twin-stick controls: WASD or the arrow
// keys move the ship, the mouse aims, and holding the mouse button (or the
// space bar) fires. Enter starts and restarts a run.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    startPressed: false,
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Enter') input.startPressed = true;
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
    input.mouseDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) {
      input.mouseDown = true;
      input.startPressed = true;
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });

  input.moveX = () => {
    let x = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    return x;
  };
  input.moveY = () => {
    let y = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    return y;
  };
  input.firing = () => input.mouseDown || keys.has('Space');
  input.takeStart = () => {
    const was = input.startPressed;
    input.startPressed = false;
    return was;
  };
  return input;
}
