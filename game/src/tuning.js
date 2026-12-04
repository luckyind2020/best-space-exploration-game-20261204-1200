// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the painter scales it to the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const STAR = { x: 640, y: 360, radius: 46 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  thrust: 190, // px/s^2 while the main engine burns
  turn: 3.4, // rad/s
  drag: 0.12, // fraction of velocity lost per second
  maxSpeed: 250,
  hull: 3,
  invulnerable: 1.6,
  fuelBurn: 1.0, // fuel per second of thrust
  fuelStart: 100,
};

export const MISSION = {
  planetsToChart: 5,
  oreTarget: 50,
  scanRange: 96, // px beyond a planet's edge where a scan can start
  scanSeconds: 2.0,
  mineRange: 30, // px beyond a planet's edge where mining runs
  mineSpeed: 70, // must be slower than this to mine
  oreRate: 2, // ore per second while mining
  fuelCellValue: 25,
  crystalOre: 5,
};

export const ROCKS = 14;

export const PLANETS = [
  { name: 'Verdant Prime', kind: 'ocean world', color: '#3fae8a', accent: '#7fe0c0', size: 34, yield: 10, reward: 150 },
  { name: 'Emberfall', kind: 'lava world', color: '#e05a2e', accent: '#ffb347', size: 28, yield: 10, reward: 150 },
  { name: 'Glacier Reach', kind: 'ice world', color: '#9fd8ef', accent: '#ffffff', size: 30, yield: 10, reward: 150 },
  { name: 'Dusthaven', kind: 'desert world', color: '#d9a05b', accent: '#f2d49b', size: 26, yield: 10, reward: 150 },
  { name: 'Lumen Tide', kind: 'gas giant', color: '#b48ce8', accent: '#e3c8ff', size: 44, yield: 10, reward: 200 },
];

export const PALETTE = {
  backdrop: '#05060f',
  star: '#ffd166',
  ship: '#e8f1ff',
  flame: '#ffb347',
  rock: '#8d94a6',
  ore: '#f2c94c',
  fuel: '#58d68d',
  waypoint: '#4fc3f7',
  panel: 'rgba(10, 16, 34, 0.82)',
  text: '#eef1f5',
  muted: '#9aa3b8',
  danger: '#e5534b',
  good: '#58d68d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
