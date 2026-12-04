// world.js — the seeded star map: planets, stations, asteroid fields, the storm.
// Everything here is deterministic: the same seed always charts the same sky.

export const WORLD_WIDTH = 4400;
export const WORLD_HEIGHT = 3200;

// Small fast seeded generator (mulberry32) so the map never changes between runs.
export function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fourteen named worlds and sites worth reaching, spread so routes are decisions:
// the cheap scans cluster near home, the rich ones sit past hazards and far fuel legs.
const PLANET_TABLE = [
  // name,          x,    y,   radius, palette [light, mid, dark],        kind,       science, ring, note
  ['Vesperine',    760, 1420, 62, ['#ffe9c4', '#e8a56b', '#8a4b2a'], 'amber desert',   40, false, 'Glass dunes sing at dusk.'],
  ['Thalassa Minor', 1180, 980, 74, ['#c9f4ff', '#3f9fd8', '#144a7d'], 'ocean world',  55, false, 'One sea, no shore, soft rain.'],
  ['Bramble',      560, 2050, 48, ['#e6ffd2', '#6fbf5a', '#27592c'], 'jungle moon',    45, false, 'Canopy taller than the clouds.'],
  ['Ondine',       1620, 1560, 58, ['#ffd9f2', '#c86fd8', '#5d2a7d'], 'violet giant',   70, true,  'Storms braid violet ribbons.'],
  ['Kestrel Rock', 1420, 620, 40, ['#f2ead8', '#b09a72', '#5d4c33'], 'shattered rock', 60, false, 'A mountain that left its planet.'],
  ['Saffron Deep', 2050, 1050, 82, ['#fff3b0', '#f0b93e', '#9a5b12'], 'golden giant',   85, true,  'Bands of slow honeyed weather.'],
  ['Mirelle',      1980, 1980, 54, ['#d8fff0', '#4fc9a8', '#17594a'], 'marsh world',    65, false, 'Lantern reeds light the fog.'],
  ['Cinderfall',   2520, 640, 56, ['#ffd2b0', '#e05f38', '#6e2413'], 'ember world',    95, false, 'Ash falls upward here.'],
  ['Pale Widow',   2680, 1420, 66, ['#ffffff', '#c3d4e8', '#5d718c'], 'ice world',      90, true,  'A frozen ocean, perfectly still.'],
  ['Gloamspire',   2400, 2350, 50, ['#e2d9ff', '#7d6fd8', '#332a6e'], 'crystal spires', 80, false, 'Spires hum in a minor key.'],
  ['Tern Hollow',  3200, 980, 60, ['#ffe3ec', '#e87fa8', '#7d2a4d'], 'rose shallows', 100, false, 'Pink tides over white sand.'],
  ['The Cartouche', 3380, 1780, 72, ['#fff8d6', '#d8b84f', '#7d5d14'], 'ruined ringworld', 130, true, 'Someone charted this before us.'],
  ['Nullharbor',   3720, 720, 46, ['#d9f2ff', '#6fa8d8', '#274a6e'], 'derelict dock', 120, false, 'An empty harbor, lights still on.'],
  ['Aurora Crown', 3920, 2380, 88, ['#eafff2', '#5fe8b0', '#14594a'], 'aurora giant',  150, true,  'Curtains of green fire, always.'],
];

export function buildPlanets() {
  const rand = makeSeededRandom(20261204);
  return PLANET_TABLE.map((row, i) => {
    const [name, x, y, radius, palette, kind, science, ring, note] = row;
    // Surface detail is seeded per planet so bands and spots stay put.
    const spots = [];
    const spotCount = 5 + Math.floor(rand() * 5);
    for (let s = 0; s < spotCount; s++) {
      spots.push({
        dx: (rand() * 2 - 1) * 0.72,
        dy: (rand() * 2 - 1) * 0.72,
        r: 0.10 + rand() * 0.24,
        tone: rand(),
      });
    }
    return {
      id: i, name, x, y, radius, palette, kind, science, ring, note,
      spots, bandSeed: rand() * Math.PI * 2,
      scanned: false, scanProgress: 0, pulse: rand() * Math.PI * 2,
    };
  });
}

export function buildStations() {
  return [
    { id: 0, name: 'Lantern Dock', x: 420, y: 1600, radius: 54, spin: 0 },
    { id: 1, name: 'Farshore Relay', x: 3050, y: 2050, radius: 54, spin: 2.1 },
  ];
}

// Three asteroid fields guard the rich middle and far reaches.
export function buildAsteroidFields() {
  const rand = makeSeededRandom(777001);
  const fields = [
    { cx: 1780, cy: 820, spread: 300, count: 26 },
    { cx: 2860, cy: 1120, spread: 340, count: 30 },
    { cx: 3560, cy: 1560, spread: 300, count: 24 },
  ];
  const rocks = [];
  for (const field of fields) {
    for (let i = 0; i < field.count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * field.spread;
      const radius = 10 + rand() * 19;
      const vertices = [];
      const sides = 7 + Math.floor(rand() * 4);
      for (let v = 0; v < sides; v++) {
        vertices.push(0.72 + rand() * 0.5);
      }
      rocks.push({
        x: field.cx + Math.cos(angle) * dist,
        y: field.cy + Math.sin(angle) * dist * 0.78,
        vx: (rand() - 0.5) * 14, vy: (rand() - 0.5) * 14,
        radius, vertices, spin: (rand() - 0.5) * 0.7,
        angle: rand() * Math.PI * 2, tone: rand(),
      });
    }
  }
  return rocks;
}

// The Ember Storm: a slow solar-storm zone that eats hull but hides a shortcut.
export function buildStorm() {
  return { name: 'Ember Storm', x: 2920, y: 2620, radius: 430, phase: 0 };
}

// Nebula washes in world space, drawn with parallax behind everything.
export function buildNebulaClouds() {
  const rand = makeSeededRandom(424242);
  const hues = [
    'rgba(64, 90, 180,', 'rgba(120, 60, 170,', 'rgba(30, 140, 160,',
    'rgba(180, 80, 120,', 'rgba(50, 70, 200,', 'rgba(20, 120, 110,',
  ];
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    clouds.push({
      x: rand() * WORLD_WIDTH, y: rand() * WORLD_HEIGHT,
      radius: 420 + rand() * 720,
      color: hues[i % hues.length],
      alpha: 0.10 + rand() * 0.13,
    });
  }
  return clouds;
}

// Three parallax star layers, tiled over the screen by the renderer.
export function buildStarLayers() {
  const rand = makeSeededRandom(13579);
  const layers = [];
  const specs = [
    { count: 170, size: 1.1, parallax: 0.18, alpha: 0.55 },
    { count: 120, size: 1.7, parallax: 0.38, alpha: 0.8 },
    { count: 60, size: 2.6, parallax: 0.62, alpha: 1 },
  ];
  for (const spec of specs) {
    const stars = [];
    for (let i = 0; i < spec.count; i++) {
      stars.push({
        x: rand(), y: rand(),
        twinkle: rand() * Math.PI * 2,
        warm: rand() < 0.22,
      });
    }
    layers.push({ ...spec, stars });
  }
  return layers;
}

export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clampToWorld(body, margin) {
  body.x = Math.max(margin, Math.min(WORLD_WIDTH - margin, body.x));
  body.y = Math.max(margin, Math.min(WORLD_HEIGHT - margin, body.y));
}
