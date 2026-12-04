// ship.js — the survey ship: thrust and drift physics, scanning, hazards, upgrades.

import { clampToWorld, distanceBetween } from './world.js';

export const UPGRADE_CATALOG = [
  { key: 'engine',  name: 'Ion Engine',     blurb: 'Stronger thrust, thriftier burn', baseCost: 60 },
  { key: 'scanner', name: 'Long Scanner',   blurb: 'Scan from farther, finish faster', baseCost: 55 },
  { key: 'tank',    name: 'Deep Tank',      blurb: '+45 max fuel, patched hull',     baseCost: 50 },
];
export const MAX_UPGRADE_LEVEL = 3;

export function createShip() {
  return {
    x: 560, y: 1600, vx: 0, vy: 0,
    heading: 0,           // radians, 0 = east
    thrusting: false, boosting: false, braking: false,
    fuel: 100, maxFuel: 100,
    hull: 100, maxHull: 100,
    science: 0,
    upgrades: { engine: 0, scanner: 0, tank: 0 },
    invulnerableFor: 0,   // brief grace after a hard knock
    flameFlicker: 0,
  };
}

export function enginePower(ship) {
  return 265 + ship.upgrades.engine * 62;
}

export function scanRange(ship) {
  return 235 + ship.upgrades.scanner * 85;
}

export function scanRate(ship) {
  return 0.30 + ship.upgrades.scanner * 0.11; // fraction of a scan per second
}

export function upgradeCost(ship, key) {
  const item = UPGRADE_CATALOG.find((u) => u.key === key);
  const level = ship.upgrades[key];
  if (level >= MAX_UPGRADE_LEVEL) return null;
  return item.baseCost + level * 45;
}

// One physics step. Input is a plain {x, y, boost, brake} thrust wish in world axes.
export function stepShipPhysics(ship, input, dt) {
  ship.flameFlicker += dt * 31;
  if (ship.invulnerableFor > 0) ship.invulnerableFor -= dt;

  const wantThrust = (input.x !== 0 || input.y !== 0) && ship.fuel > 0;
  ship.thrusting = wantThrust;
  ship.boosting = wantThrust && input.boost;
  ship.braking = input.brake && ship.fuel > 0;

  if (wantThrust) {
    const len = Math.hypot(input.x, input.y) || 1;
    const power = enginePower(ship) * (input.boost ? 1.75 : 1);
    ship.vx += (input.x / len) * power * dt;
    ship.vy += (input.y / len) * power * dt;
    ship.heading = turnToward(ship.heading, Math.atan2(input.y, input.x), dt * 7.5);
    const burn = (input.boost ? 4.6 : 2.1) * (1 - ship.upgrades.engine * 0.12);
    ship.fuel = Math.max(0, ship.fuel - burn * dt);
  }

  if (ship.braking) {
    // Retro thrusters: the only way to stop drifting, and they sip fuel.
    const damp = Math.pow(0.14, dt);
    ship.vx *= damp; ship.vy *= damp;
    ship.fuel = Math.max(0, ship.fuel - 1.1 * dt);
  }

  // Space is nearly frictionless: a whisper of drag keeps speeds sane, drift stays.
  const drag = Math.pow(0.965, dt);
  ship.vx *= drag; ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = 430 + ship.upgrades.engine * 45;
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  clampToWorld(ship, 40);
  return speed;
}

function turnToward(current, target, maxStep) {
  let delta = target - current;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  if (Math.abs(delta) <= maxStep) return target;
  return current + Math.sign(delta) * maxStep;
}

// Nearest unscanned planet inside scanner range, or null.
export function findScanCandidate(ship, planets) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of planets) {
    if (planet.scanned) continue;
    const d = distanceBetween(ship.x, ship.y, planet.x, planet.y) - planet.radius;
    if (d < scanRange(ship) && d < bestDist) {
      best = planet; bestDist = d;
    }
  }
  return best;
}

// Advance a held scan. Returns 'complete' the step a planet is charted.
export function advanceScan(ship, planet, dt) {
  planet.scanProgress = Math.min(1, planet.scanProgress + scanRate(ship) * dt);
  if (planet.scanProgress >= 1 && !planet.scanned) {
    planet.scanned = true;
    ship.science += planet.science;
    return 'complete';
  }
  return 'scanning';
}

export function nearestStation(ship, stations) {
  let best = null;
  let bestDist = Infinity;
  for (const station of stations) {
    const d = distanceBetween(ship.x, ship.y, station.x, station.y);
    if (d < bestDist) { best = station; bestDist = d; }
  }
  return { station: best, distance: bestDist };
}

export const DOCK_RANGE = 150;

// Docking is free and kind: full tank, patched hull. Science buys the upgrades.
export function dockAtStation(ship) {
  ship.fuel = ship.maxFuel;
  ship.hull = ship.maxHull;
  ship.vx *= 0.25; ship.vy *= 0.25;
}

export function buyUpgrade(ship, key) {
  const cost = upgradeCost(ship, key);
  if (cost === null) return { ok: false, reason: 'Already at maximum level.' };
  if (ship.science < cost) return { ok: false, reason: `Needs ${cost} science.` };
  ship.science -= cost;
  ship.upgrades[key] += 1;
  if (key === 'tank') {
    ship.maxFuel += 45;
    ship.fuel = ship.maxFuel;
    ship.maxHull += 15;
    ship.hull = ship.maxHull;
  }
  const item = UPGRADE_CATALOG.find((u) => u.key === key);
  return { ok: true, reason: `${item.name} fitted — level ${ship.upgrades[key]}.` };
}

// Hazards: asteroid knocks and storm exposure. Returns events for sound/particles.
export function applyHazards(ship, rocks, storm, dt) {
  const events = [];
  for (const rock of rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    const d = distanceBetween(ship.x, ship.y, rock.x, rock.y);
    const touch = rock.radius + 17;
    if (d < touch && d > 0.01) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * touch;
      ship.y = rock.y + ny * touch;
      const closing = -(ship.vx * nx + ship.vy * ny);
      ship.vx += nx * (closing * 1.4 + 40);
      ship.vy += ny * (closing * 1.4 + 40);
      if (closing > 55 && ship.invulnerableFor <= 0) {
        const damage = Math.min(16, 4 + closing * 0.07);
        ship.hull = Math.max(0, ship.hull - damage);
        ship.invulnerableFor = 0.7;
        events.push({ type: 'rock-hit', x: ship.x, y: ship.y, damage });
      } else {
        events.push({ type: 'rock-bump', x: ship.x, y: ship.y });
      }
    }
  }
  const stormDist = distanceBetween(ship.x, ship.y, storm.x, storm.y);
  ship.inStorm = stormDist < storm.radius;
  if (ship.inStorm) {
    const depth = 1 - stormDist / storm.radius;
    ship.hull = Math.max(0, ship.hull - (2.2 + depth * 6.5) * dt);
    // Gusts shove the ship sideways; flying the storm is a skill, not a wall.
    const swirl = storm.phase * 1.7;
    ship.vx += Math.cos(swirl) * 26 * dt;
    ship.vy += Math.sin(swirl) * 26 * dt;
    if (Math.random() < dt * 2.2) events.push({ type: 'storm-spark', x: ship.x, y: ship.y });
  }
  return events;
}
