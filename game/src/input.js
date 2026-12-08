// input.js — keyboard and mouse, translated into what the controlled player does.
// Movement is WASD or the arrow keys, Shift sprints, Space shoots (hold to charge,
// release to strike, aimed with the mouse), and a mouse click passes towards the
// click. R restarts after full time. Nothing here touches the network.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let shootHeld = false;
  let shootReleased = false;
  let restartPressed = false;
  let startPressed = false;

  const CODE_ALIASES = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    KeyW: 'up',
    KeyS: 'down',
    KeyA: 'left',
    KeyD: 'right',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    const alias = CODE_ALIASES[event.code];
    if (alias) {
      keys.add(alias);
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      keys.add('sprint');
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      shootHeld = true;
      startPressed = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      restartPressed = true;
      return;
    }
    if (event.code === 'Enter') {
      startPressed = true;
    }
  }

  function onKeyUp(event) {
    const alias = CODE_ALIASES[event.code];
    if (alias) keys.delete(alias);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.delete('sprint');
    if (event.code === 'Space') {
      shootHeld = false;
      shootReleased = true;
    }
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    startPressed = true;
  }

  function onBlur() {
    keys.clear();
    shootHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('blur', onBlur);

  return {
    keys,
    mouse,
    get shootHeld() {
      return shootHeld;
    },
    /** True once when Space is released; consumed by reading it. */
    takeShootReleased() {
      const value = shootReleased;
      shootReleased = false;
      return value;
    },
    /** True once when a click lands; consumed by reading it. */
    takeClick() {
      const value = mouse.clicked;
      mouse.clicked = false;
      return value;
    },
    takeRestartPressed() {
      const value = restartPressed;
      restartPressed = false;
      return value;
    },
    takeStartPressed() {
      const value = startPressed;
      startPressed = false;
      return value;
    },
  };
}
