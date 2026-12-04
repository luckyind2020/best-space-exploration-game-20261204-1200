// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh voyage for a fixed number of steps, steered by a simple autopilot: chase the
// nearest uncharted planet, scan it when close, brake to mining speed and drill it dry, then
// move on. The start scene just lets the system drift behind the title; the end scene plays
// until the mission is won or lost, so the frame is what a real game really looks like and
// the same seed always gives the same frame.
import { MISSION, STEP } from './tuning.js';
import { planetPosition } from './system.js';
import { EVENT_OVER, EVENT_WIN } from './voyage.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './painter.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;

/** The autopilot's orders for this step: a waypoint at the target planet, scan when in range. */
function autopilot(voyage) {
  const state = voyage.state;
  const ship = state.ship;
  const planets = state.system.planets;

  let target = null;
  let targetPosition = null;
  let targetEdge = Infinity;
  for (const planet of planets) {
    const position = planetPosition(planet, state.time);
    const edge = Math.hypot(position.x - ship.x, position.y - ship.y) - planet.size;
    const wanted = !planet.scanned || planet.oreLeft > 0;
    if (wanted && edge < targetEdge) {
      target = planet;
      targetPosition = position;
      targetEdge = edge;
    }
  }
  if (!target) return { turn: 0, thrust: false, brake: false, scan: false, waypoint: null };

  const speed = Math.hypot(ship.vx, ship.vy);
  const helm = {
    turn: 0,
    thrust: false,
    brake: false,
    scan: false,
    waypoint: targetPosition,
  };
  // Close to a planet that still needs work: scan it, and brake so the drills can run.
  if (!target.scanned && targetEdge < MISSION.scanRange) helm.scan = true;
  if (target.oreLeft > 0 && targetEdge < MISSION.mineRange + 70 && speed > MISSION.mineSpeed) {
    helm.brake = true;
    helm.waypoint = null;
  }
  // If the ship is drifting away from the target faster than it approaches, brake first.
  const toTargetX = targetPosition.x - ship.x;
  const toTargetY = targetPosition.y - ship.y;
  const closing = (ship.vx * toTargetX + ship.vy * toTargetY) / (Math.hypot(toTargetX, toTargetY) || 1);
  if (closing < -40 && targetEdge < 160) helm.brake = true;
  return helm;
}

function idleHelm() {
  return { turn: 0, thrust: false, brake: false, scan: false, waypoint: null };
}

/**
 * Set `voyage` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best credits to show.
 */
export function stageShot(name, voyage) {
  voyage.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) voyage.step(STEP, idleHelm());
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = voyage.step(STEP, autopilot(voyage));
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const finished = voyage.state.finished;
  if (finished === 'won') return { screen: SCREEN_WON, best: voyage.state.credits };
  if (finished) return { screen: SCREEN_OVER, best: voyage.state.credits };
  return { screen: SCREEN_PLAY, best: voyage.state.credits };
}
