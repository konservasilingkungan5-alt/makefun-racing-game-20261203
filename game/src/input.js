// Keyboard input: arrows and WASD drive, Space is the handbrake, R restarts,
// P pauses, Enter starts. The game never needs the mouse to play.
export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    enter: false,
    restart: false,
    pause: false,
  };
}

const KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'handbrake',
  Enter: 'enter',
  KeyR: 'restart',
  KeyP: 'pause',
};

export function attachInput(input) {
  const down = (event) => {
    const field = KEYS[event.code];
    if (field === undefined) return;
    if (field === 'handbrake' || field === 'enter') event.preventDefault();
    input[field] = true;
  };
  const up = (event) => {
    const field = KEYS[event.code];
    if (field === undefined) return;
    input[field] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.handbrake = false;
  });
}

/** The player's pedals and steering for this step, from the keys held down. */
export function readDrive(input) {
  return {
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    handbrake: input.handbrake,
  };
}
