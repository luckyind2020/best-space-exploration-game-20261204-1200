// The star system itself: five planets on slow orbits around the central star, a drifting
// asteroid belt, floating ore crystals and fuel cells, and the backdrop starfield. Everything
// is placed from the seeded random source, so seed 1 always builds the same system.
import { MISSION, PLANETS, ROCKS, STAR, VIEW } from './tuning.js';
import { pick, range } from './rng.js';

const ORBIT_RADII = [150, 205, 258, 305, 348];
const ASTEROID_RING = { inner: 120, outer: 380 };

function makePlanet(rand, spec, index) {
  const orbit = ORBIT_RADII[index];
  return {
    ...spec,
    orbit,
    angle: rand() * Math.PI * 2,
    // Outer planets drift slower; a full lap takes several minutes.
    orbitSpeed: (0.02 + rand() * 0.012) * (index % 2 === 0 ? 1 : -1),
    scanned: false,
    oreLeft: spec.yield,
    // A few surface marks, fixed in the planet's own frame.
    marks: Array.from({ length: 5 }, () => ({
      dx: range(rand, -0.55, 0.55),
      dy: range(rand, -0.55, 0.55),
      r: range(rand, 0.08, 0.22),
    })),
  };
}

function makeRock(rand) {
  const angle = rand() * Math.PI * 2;
  const radius = range(rand, ASTEROID_RING.inner, ASTEROID_RING.outer);
  const speed = range(rand, 6, 20) * (rand() < 0.5 ? -1 : 1);
  return {
    x: STAR.x + Math.cos(angle) * radius,
    y: STAR.y + Math.sin(angle) * radius,
    vx: -Math.sin(angle) * speed,
    vy: Math.cos(angle) * speed,
    radius: range(rand, 9, 18),
    spin: range(rand, -0.8, 0.8),
    rot: rand() * Math.PI * 2,
    // A lumpy silhouette: radius multipliers around the rock.
    bumps: Array.from({ length: 8 }, () => range(rand, 0.75, 1.15)),
  };
}

function scatter(rand, count, minGap) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < 400) {
    guard += 1;
    const x = range(rand, 70, VIEW.width - 70);
    const y = range(rand, 70, VIEW.height - 70);
    const dx = x - STAR.x;
    const dy = y - STAR.y;
    if (Math.hypot(dx, dy) < STAR.radius + 60) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < minGap)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function buildSystem(rand) {
  const planets = PLANETS.map((spec, index) => makePlanet(rand, spec, index));
  const rocks = Array.from({ length: ROCKS }, () => makeRock(rand));
  const crystals = scatter(rand, 6, 110).map((spot) => ({ ...spot, taken: false, bob: rand() * Math.PI * 2 }));
  const cells = scatter(rand, 5, 130).map((spot) => ({ ...spot, taken: false, bob: rand() * Math.PI * 2 }));
  const stars = Array.from({ length: 170 }, () => ({
    x: rand() * VIEW.width,
    y: rand() * VIEW.height,
    r: range(rand, 0.5, 1.8),
    twinkle: range(rand, 0.4, 1),
    phase: rand() * Math.PI * 2,
  }));
  const nebulae = Array.from({ length: 4 }, () => ({
    x: rand() * VIEW.width,
    y: rand() * VIEW.height,
    r: range(rand, 120, 220),
    hue: pick(rand, ['#1d2b6b', '#3d1d5e', '#123f3a', '#4a1d33']),
  }));
  return { planets, rocks, crystals, cells, stars, nebulae };
}

/** Where a planet is right now, from its orbit. */
export function planetPosition(planet, time) {
  const angle = planet.angle + planet.orbitSpeed * time;
  return {
    x: STAR.x + Math.cos(angle) * planet.orbit,
    y: STAR.y + Math.sin(angle) * planet.orbit,
  };
}

/** The nearest unscanned planet to a point, or null when all are charted. */
export function nearestUncharted(planets, time, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const planet of planets) {
    if (planet.scanned) continue;
    const p = planetPosition(planet, time);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = planet;
    }
  }
  return best;
}
