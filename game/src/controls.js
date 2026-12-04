// Keyboard and mouse input. Held keys give steering and thrust; one-shot presses (start,
// pause, scan) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. A mouse click sets a nav waypoint in logical
// playfield coordinates — the ship steers itself there.
import { VIEW } from './tuning.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SCAN = new Set(['KeyE']);

export function createControls(canvas) {
  let turnLeft = false;
  let turnRight = false;
  let thrust = false;
  let brake = false;
  let scanHeld = false;
  let actions = 0;
  let waypoint = null;

  window.addEventListener('keydown', (event) => {
    if (TURN_LEFT.has(event.code)) turnLeft = true;
    else if (TURN_RIGHT.has(event.code)) turnRight = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (SCAN.has(event.code)) scanHeld = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (TURN_LEFT.has(event.code)) turnLeft = false;
    else if (TURN_RIGHT.has(event.code)) turnRight = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (SCAN.has(event.code)) scanHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    turnLeft = false;
    turnRight = false;
    thrust = false;
    brake = false;
    scanHeld = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW.width / rect.width;
    const scaleY = VIEW.height / rect.height;
    waypoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1 to turn left, 1 to turn right, 0 for neither or both. */
    turn() {
      return (turnRight ? 1 : 0) - (turnLeft ? 1 : 0);
    },
    /** True while the main engine key is held. */
    thrusting() {
      return thrust;
    },
    /** True while the brake key is held: kills velocity fast, costs a little fuel. */
    braking() {
      return brake;
    },
    /** True while the scan key is held. */
    scanning() {
      return scanHeld;
    },
    /** The click-set waypoint, or null; consumed by the loop once it is read. */
    takeWaypoint() {
      const taken = waypoint;
      waypoint = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    clearWaypoint() {
      waypoint = null;
    },
  };
}
