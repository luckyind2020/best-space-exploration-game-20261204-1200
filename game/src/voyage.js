// The voyage: the survey ship, its fuel and hull, scanning and mining, pickups, asteroid
// hits, the mission log, and the win/lose conditions. No drawing and no browser in here —
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (and play sounds) without the voyage knowing about screens.
import { MISSION, SHIP, STAR, VIEW } from './tuning.js';
import { buildSystem, planetPosition } from './system.js';

export const EVENT_SCAN = 1;
export const EVENT_MINE = 2;
export const EVENT_PICKUP = 4;
export const EVENT_FUEL = 8;
export const EVENT_HIT = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;

const LOG_MAX = 7;

function clampSpeed(vx, vy) {
  const speed = Math.hypot(vx, vy);
  if (speed <= SHIP.maxSpeed) return [vx, vy];
  const scale = SHIP.maxSpeed / speed;
  return [vx * scale, vy * scale];
}

function angleDifference(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function createVoyage(rand) {
  const system = buildSystem(rand);
  const ship = {
    x: VIEW.width / 2,
    y: VIEW.height - 90,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    hull: SHIP.hull,
    invulnerable: 0,
    thrusting: false,
  };
  const state = {
    system,
    ship,
    waypoint: null,
    fuel: SHIP.fuelStart,
    ore: 0,
    credits: 0,
    scanned: 0,
    time: 0,
    scanning: null, // { planet, progress } while a scan runs
    mining: null, // planet being mined, or null
    log: [],
    finished: null, // 'won' | 'stranded' | 'wrecked' once the voyage ends
  };

  function note(text) {
    state.log.push(text);
    if (state.log.length > LOG_MAX) state.log.shift();
  }

  function reset() {
    const fresh = buildSystem(rand);
    state.system = fresh;
    ship.x = VIEW.width / 2;
    ship.y = VIEW.height - 90;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.hull = SHIP.hull;
    ship.invulnerable = 0;
    ship.thrusting = false;
    state.waypoint = null;
    state.fuel = SHIP.fuelStart;
    state.ore = 0;
    state.credits = 0;
    state.scanned = 0;
    state.time = 0;
    state.scanning = null;
    state.mining = null;
    state.log = [];
    state.finished = null;
  }

  function nearestPlanet() {
    let best = null;
    let bestDistance = Infinity;
    for (const planet of state.system.planets) {
      const p = planetPosition(planet, state.time);
      const d = Math.hypot(p.x - ship.x, p.y - ship.y) - planet.size;
      if (d < bestDistance) {
        bestDistance = d;
        best = { planet, position: p, edge: d };
      }
    }
    return best;
  }

  function steerToward(tx, ty, dt) {
    const wanted = Math.atan2(ty - ship.y, tx - ship.x);
    const diff = angleDifference(wanted, ship.angle);
    const turn = Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, diff));
    ship.angle += turn;
    return Math.abs(diff) < 0.5;
  }

  function burn(dt) {
    if (state.fuel <= 0) return;
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }

  function finish(kind) {
    state.finished = kind;
    if (kind === 'won') note(`Mission complete — the Kepler Reach is charted. ${state.credits} credits earned.`);
    else if (kind === 'stranded') note('Fuel exhausted — the Wayfarer drifts, stranded among the stars.');
    else note('Hull breached — the Wayfarer is lost.');
  }

  /**
   * One fixed step. `helm` carries the pilot's orders: { turn (-1..1), thrust (bool),
   * scan (bool), waypoint {x,y} | null }. Autopilot builds the same shape.
   */
  function step(dt, helm) {
    let events = 0;
    if (state.finished) return events;
    state.time += dt;
    ship.thrusting = false;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Steering: a waypoint steers the ship itself; the keys steer it by hand.
    if (helm.waypoint) {
      const aligned = steerToward(helm.waypoint.x, helm.waypoint.y, dt);
      const distance = Math.hypot(helm.waypoint.x - ship.x, helm.waypoint.y - ship.y);
      if (distance < 26) state.waypoint = null;
      else if (aligned && distance > 40) burn(dt);
    } else {
      ship.angle += helm.turn * SHIP.turn * dt;
      if (helm.thrust) burn(dt);
    }

    // Retro-brakes: kill velocity fast for a careful approach, at a little fuel.
    if (helm.brake && state.fuel > 0) {
      const slow = Math.max(0, 1 - 2.2 * dt);
      ship.vx *= slow;
      ship.vy *= slow;
      state.fuel = Math.max(0, state.fuel - 0.4 * dt);
    }

    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const [vx, vy] = clampSpeed(ship.vx, ship.vy);
    ship.vx = vx;
    ship.vy = vy;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // The Reach has an edge: bounce softly off the map border.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > VIEW.width - 16) { ship.x = VIEW.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > VIEW.height - 16) { ship.y = VIEW.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // The star burns: keep clear of it.
    const starDistance = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
    if (starDistance < STAR.radius + SHIP.radius + 6 && ship.invulnerable === 0) {
      ship.hull -= 1;
      ship.invulnerable = SHIP.invulnerable;
      ship.vx = ((ship.x - STAR.x) / starDistance) * 220;
      ship.vy = ((ship.y - STAR.y) / starDistance) * 220;
      events |= EVENT_HIT;
      note('Warning — solar flare! Hull damaged.');
      if (ship.hull <= 0) {
        finish('wrecked');
        return events | EVENT_OVER;
      }
    }

    // Asteroids drift and hurt.
    for (const rock of state.system.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      const dx = rock.x - STAR.x;
      const dy = rock.y - STAR.y;
      const orbit = Math.hypot(dx, dy);
      if (orbit > 420 || orbit < 90) {
        rock.vx = -rock.vx;
        rock.vy = -rock.vy;
      }
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.radius + SHIP.radius && ship.invulnerable === 0) {
        ship.hull -= 1;
        ship.invulnerable = SHIP.invulnerable;
        ship.vx = ((ship.x - rock.x) / (d || 1)) * 180;
        ship.vy = ((ship.y - rock.y) / (d || 1)) * 180;
        events |= EVENT_HIT;
        note('Asteroid impact! Hull damaged.');
        if (ship.hull <= 0) {
          finish('wrecked');
          return events | EVENT_OVER;
        }
      }
    }

    // Scanning: hold position near a planet and let the survey run.
    const near = nearestPlanet();
    if (helm.scan && near && !near.planet.scanned && near.edge < MISSION.scanRange) {
      if (!state.scanning || state.scanning.planet !== near.planet) {
        state.scanning = { planet: near.planet, progress: 0 };
      }
      state.scanning.progress += dt / MISSION.scanSeconds;
      if (state.scanning.progress >= 1) {
        const planet = near.planet;
        planet.scanned = true;
        state.scanned += 1;
        state.credits += planet.reward;
        state.scanning = null;
        events |= EVENT_SCAN;
        note(`Scanned ${planet.name} — ${planet.kind}. +${planet.reward} cr.`);
      }
    } else {
      state.scanning = null;
    }

    // Mining: drift slowly, close to a planet's surface, and the drills run.
    state.mining = null;
    if (near && near.planet.oreLeft > 0 && near.edge < MISSION.mineRange && Math.hypot(ship.vx, ship.vy) < MISSION.mineSpeed) {
      const planet = near.planet;
      state.mining = planet;
      const take = Math.min(planet.oreLeft, MISSION.oreRate * dt);
      planet.oreLeft -= take;
      state.ore += take;
      if (Math.floor(state.ore) !== Math.floor(state.ore - take)) events |= EVENT_MINE;
      if (planet.oreLeft <= 0) note(`${planet.name} depleted — ore holds empty.`);
    }

    // Floating pickups.
    for (const crystal of state.system.crystals) {
      if (crystal.taken) continue;
      if (Math.hypot(crystal.x - ship.x, crystal.y - ship.y) < 30) {
        crystal.taken = true;
        state.ore += MISSION.crystalOre;
        state.credits += 40;
        events |= EVENT_PICKUP;
        note(`Ore crystal recovered. +${MISSION.crystalOre} ore, +40 cr.`);
      }
    }
    for (const cell of state.system.cells) {
      if (cell.taken) continue;
      if (Math.hypot(cell.x - ship.x, cell.y - ship.y) < 30) {
        cell.taken = true;
        state.fuel = Math.min(SHIP.fuelStart, state.fuel + MISSION.fuelCellValue);
        events |= EVENT_FUEL;
        note(`Fuel cell recovered. +${MISSION.fuelCellValue} fuel.`);
      }
    }

    // Mission complete: every planet charted and the ore hold full.
    if (state.scanned >= MISSION.planetsToChart && state.ore >= MISSION.oreTarget) {
      finish('won');
      return events | EVENT_WIN;
    }
    if (state.fuel <= 0) {
      finish('stranded');
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
