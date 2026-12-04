// world.js — builds the Vella Reach: the home station, six charted sites
// worth reaching, a Cinder Reef asteroid field, drifting nebulae and the
// background stars. Positions are hand-placed for a readable chart and
// nudged by the seeded random function so a seed reproduces the same sky.
// Deep-space sites are generated endlessly once the chart is complete.

import { createSeededRandom, randomInt, randomPick, randomRange } from './random.js';

export const CHART_WIDTH = 5200;
export const CHART_HEIGHT = 3600;

// The six charted sites, in chart order. kind decides the reward and the
// blurb the discovery log prints when the ship scans it.
const SITE_DEFS = [
  {
    id: 'emberfall', name: 'Emberfall', kind: 'planet', x: 1500, y: 900, radius: 86,
    color: '#e8703a', accent: '#ffb36b', reward: { ore: 10, credits: 12 },
    blurb: 'A ember-crusted world. Basalt plains glitter with loose ore — the first good haul of the voyage.',
    short: 'basalt plains, loose ore',
  },
  {
    id: 'tideglass', name: 'Tideglass', kind: 'planet', x: 2900, y: 700, radius: 104,
    color: '#2fa8a0', accent: '#8ff0dd', reward: { relics: 1, credits: 14 },
    blurb: 'Glass-calm seas under a thin sky. A drowned survey beacon hums below the waves — a relic, intact.',
    short: 'a drowned beacon, intact',
  },
  {
    id: 'choir', name: 'Hollow Choir', kind: 'ruin', x: 3900, y: 1500, radius: 78,
    color: '#9a6ee8', accent: '#d3b3ff', reward: { relics: 1, credits: 16 },
    blurb: 'A ring of silent arches, older than any chart. Something inside still keeps a slow, patient time.',
    short: 'arches older than any chart',
  },
  {
    id: 'relay', name: 'The Long Relay', kind: 'station', x: 4600, y: 2600, radius: 64,
    color: '#c8b28a', accent: '#ffe9b0', reward: { relics: 1, credits: 18 },
    blurb: 'A derelict relay, its dish aimed at nothing. Its log core is warm — someone left in a hurry.',
    short: 'a warm log core',
  },
  {
    id: 'garden', name: 'Pale Garden', kind: 'planet', x: 3300, y: 2650, radius: 96,
    color: '#a8c8e8', accent: '#e8f4ff', reward: { ore: 8, credits: 12 },
    blurb: 'Frost gardens under a pale sun. Ice-locked ore veins shine through the snow like veins of light.',
    short: 'ice-locked ore veins',
  },
  {
    id: 'reef', name: 'Cinder Reef', kind: 'field', x: 1400, y: 2700, radius: 150,
    color: '#b0703a', accent: '#ffd28a', reward: { ore: 12, credits: 10 },
    blurb: 'A slow tumble of cinder rock. The reef gives up its ore to any ship patient enough to drift through it.',
    short: 'slow cinder rock',
  },
];

const DEEP_NAMES = [
  'Quiet Anchorage', 'Marrow Deep', 'Lantern Fall', 'The Pale Hour', 'Sister Vella',
  'Glasshouse Drift', 'The Widow Star', 'Harbor of Echoes', 'Slow Ember', 'The Last Buoy',
  'Wren\'s Rest', 'The Blue Hour', 'Fallow Light', 'The Cartographer\'s Grave',
];
const DEEP_COLORS = ['#5aa8e8', '#e88a5a', '#8ad8a8', '#c88ae8', '#e8c85a', '#7ad8d8'];
// Each deep colour gets its own bright accent, so a deep-space site never
// looks washed out — no more plain white accents out here.
const DEEP_ACCENTS = ['#bfe0ff', '#ffc49a', '#c8f0d8', '#e6c2ff', '#ffedb0', '#b0f0f0'];

/** Build the whole world for a seed: sites, asteroids, nebulae, stars. */
export function generateStarChart(seed) {
  const rand = createSeededRandom(seed);
  const sites = SITE_DEFS.map((def) => ({
    ...def,
    x: def.x + randomRange(rand, -40, 40),
    y: def.y + randomRange(rand, -40, 40),
    discovered: false,
    deep: false,
    seedOffset: rand(),
  }));
  const base = {
    id: 'harborlight', name: 'Harborlight Station', kind: 'base',
    x: 620, y: 1800, radius: 70, color: '#ffd98a', accent: '#fff3c8',
    discovered: true, deep: false, seedOffset: 0,
  };
  // The Cinder Reef's mineable rocks, scattered inside its radius.
  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = randomRange(rand, 20, 145);
    asteroids.push({
      x: 1400 + Math.cos(angle) * dist,
      y: 2700 + Math.sin(angle) * dist,
      radius: randomRange(rand, 7, 15),
      mined: false,
      spin: randomRange(rand, -0.4, 0.4),
      phase: rand() * Math.PI * 2,
    });
  }
  // Slow nebula clouds, drawn as layered radial gradients.
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: randomRange(rand, 200, CHART_WIDTH - 200),
      y: randomRange(rand, 200, CHART_HEIGHT - 200),
      radius: randomRange(rand, 320, 640),
      hue: randomPick(rand, ['#274b7a', '#3a2a5e', '#1e4a44', '#5e2a3a']),
      alpha: randomRange(rand, 0.10, 0.20),
    });
  }
  // Background stars, two parallax layers.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rand() * CHART_WIDTH,
      y: rand() * CHART_HEIGHT,
      size: randomRange(rand, 0.6, 2.2),
      twinkle: randomRange(rand, 0.5, 2.5),
      phase: rand() * Math.PI * 2,
      layer: i % 2 === 0 ? 0.35 : 0.7,
    });
  }
  return { seed, width: CHART_WIDTH, height: CHART_HEIGHT, base, sites, asteroids, nebulae, stars, deepCount: 0 };
}

/** Distance between two points. */
export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest site (base included) to a point, with its distance. */
export function nearestSite(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const site of [world.base, ...world.sites]) {
    const d = distanceBetween(x, y, site.x, site.y) - site.radius;
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return { site: best, distance: bestDist };
}

/** Spawn one new deep-space site beyond the chart edge, further out each time.
 * A deep signal is on a clock: it fades `DEEP_SIGNAL_SOL` SOL after it
 * appears, so reaching it is a real route decision, not a someday errand. */
export const DEEP_SIGNAL_SOL = 6;

export function spawnDeepSpaceSite(world, rand, currentSol = 1) {
  const index = world.deepCount;
  const angle = randomRange(rand, 0, Math.PI * 2);
  const reach = 2600 + index * 520;
  const cx = world.width / 2;
  const cy = world.height / 2;
  const site = {
    id: `deep-${index}`,
    name: DEEP_NAMES[index % DEEP_NAMES.length],
    kind: randomPick(rand, ['planet', 'ruin', 'field']),
    x: cx + Math.cos(angle) * reach,
    y: cy + Math.sin(angle) * reach,
    radius: randomInt(rand, 62, 110),
    color: DEEP_COLORS[index % DEEP_COLORS.length],
    accent: DEEP_ACCENTS[index % DEEP_ACCENTS.length],
    reward: { ore: randomInt(rand, 6, 12), relics: rand() < 0.6 ? 1 : 0, credits: randomInt(rand, 12, 22) },
    blurb: 'Deep space keeps its own chart. This one was never on any map — that is the whole point of coming out here.',
    short: 'uncharted deep-space site',
    discovered: false,
    deep: true,
    expiresSol: currentSol + DEEP_SIGNAL_SOL,
    seedOffset: rand(),
  };
  world.sites.push(site);
  world.deepCount += 1;
  return site;
}
