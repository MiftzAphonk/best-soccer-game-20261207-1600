// Keyboard + mouse input. Keys are tracked as a live set; the game asks
// "is this key down right now" instead of reacting to single events, which
// keeps movement smooth. Mouse clicks aim a shot at the clicked spot.

export function createInput(canvas) {
  const keys = new Set();
  let click = null; // {x, y} in canvas coordinates, consumed once
  let anyKeyPressed = false;

  const KEY_ALIASES = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    KeyW: 'up',
    KeyS: 'down',
    KeyA: 'left',
    KeyD: 'right',
    Space: 'kick',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    Enter: 'confirm',
    KeyR: 'restart',
    KeyP: 'pause',
  };

  function onKeyDown(event) {
    const action = KEY_ALIASES[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) anyKeyPressed = true;
    keys.add(action);
  }

  function onKeyUp(event) {
    const action = KEY_ALIASES[event.code];
    if (action) keys.delete(action);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    anyKeyPressed = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    isDown(action) {
      return keys.has(action);
    },
    // True once after any key or click, then clears — for menus.
    consumeAnyPress() {
      const pressed = anyKeyPressed;
      anyKeyPressed = false;
      return pressed;
    },
    consumeClick() {
      const spot = click;
      click = null;
      return spot;
    },
    // A 2D move vector from the held movement keys, normalised.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
  };
}
