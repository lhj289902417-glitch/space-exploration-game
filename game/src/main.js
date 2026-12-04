// main.js — Starward Cartographer: voyage state, the game loop, scanning and
// docking actions, win/lose rules, and staged scenes for screenshots (?scene=).

import {
  buildPlanets, buildStations, buildAsteroidFields, buildStorm,
  buildNebulaClouds, buildStarLayers, distanceBetween,
} from './world.js';
import {
  createShip, stepShipPhysics, findScanCandidate, advanceScan,
  nearestStation, DOCK_RANGE, dockAtStation, buyUpgrade, applyHazards,
} from './ship.js';
import {
  VIEW_WIDTH, VIEW_HEIGHT, updateCamera, screenToWorld, drawDeepSpace,
  drawRouteLine, drawStorm, drawPlanet, drawStation, drawAsteroids,
  drawParticles, drawShip, spawnExhaust, spawnBurst, stepParticles,
} from './render.js';
import {
  drawResourcePanel, drawDiscoveryLog, drawMinimap, drawControlsHint,
  drawContextPrompt, drawBanner, drawStationPanel, drawEndScreen,
  drawPausedVeil, drawDangerVignette,
} from './hud.js';
import {
  createInputState, bindKeyboard, bindMouse, readThrustWish, scanHeld,
  consumePress, consumeClick, clearFrameEdges,
} from './input.js';
import {
  createSoundBank, ensureAudio, toggleMute, setThrustLevel, playScanPing,
  playDiscoveryChime, playDockClunk, playUpgradeChime, playRockHit,
  playAlarm, playSelectBlip,
} from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

export function createVoyage() {
  const planets = buildPlanets();
  const stations = buildStations();
  const ship = createShip();
  return {
    planets,
    stations,
    rocks: buildAsteroidFields(),
    storm: buildStorm(),
    nebula: buildNebulaClouds(),
    starLayers: buildStarLayers(),
    ship,
    camera: { x: ship.x - VIEW_WIDTH / 2, y: ship.y - VIEW_HEIGHT / 2, zoom: 0.92 },
    particles: [],
    exhaustDebt: 0,
    log: [],               // discovery entries, newest first
    target: planets[1],    // Thalassa Minor: the first plotted course
    scanning: null,
    dockedStation: null,
    upgradeButtons: [],
    prompt: '',
    promptWarn: false,
    banner: null,
    bannerT: 0,
    time: 0,
    elapsed: 0,
    totalScience: 0,
    paused: false,
    ended: null,           // 'won' | 'lost' | 'stranded'
    muted: false,
    alarmAt: 0,
    strandedFor: 0,
  };
}

let state = createVoyage();
const input = createInputState();
const sounds = createSoundBank();

bindKeyboard(input, () => ensureAudio(sounds));
bindMouse(input, canvas, () => ensureAudio(sounds));

function announce(title, sub, seconds = 3.4) {
  state.banner = { title, sub };
  state.bannerT = seconds;
}

function recordDiscovery(planet) {
  state.log.unshift({
    name: planet.name,
    note: planet.note,
    science: planet.science,
    color: planet.palette[1],
  });
  state.totalScience += planet.science;
  spawnBurst(state, planet.x, planet.y, '#7ee7ff', 42, 190);
  spawnBurst(state, planet.x, planet.y, planet.palette[0], 26, 130);
  playDiscoveryChime(sounds);
  const charted = state.planets.filter((p) => p.scanned).length;
  announce(
    `✦ ${planet.name} charted`,
    `+${planet.science} science · ${charted} of ${state.planets.length} worlds · ${planet.note}`,
  );
  if (charted === state.planets.length) {
    state.ended = 'won';
  } else if (state.target === planet) {
    // Plot the next course automatically: nearest uncharted world.
    state.target = nearestUncharted(state.ship);
  }
}

function nearestUncharted(ship) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.planets) {
    if (planet.scanned) continue;
    const d = distanceBetween(ship.x, ship.y, planet.x, planet.y);
    if (d < bestDist) { best = planet; bestDist = d; }
  }
  return best;
}

function handleClick(click) {
  // Upgrade buttons first when docked.
  if (state.dockedStation) {
    for (const button of state.upgradeButtons) {
      if (click.x >= button.x && click.x <= button.x + button.w
        && click.y >= button.y && click.y <= button.y + button.h) {
        fitUpgrade(button.key);
        return;
      }
    }
  }
  // Otherwise a click plots a course to the world (or station) under the cursor.
  const world = screenToWorld(state.camera, click.x, click.y);
  let best = null;
  let bestDist = Infinity;
  for (const body of [...state.planets, ...state.stations]) {
    const d = distanceBetween(world.x, world.y, body.x, body.y);
    if (d < body.radius + 70 && d < bestDist) { best = body; bestDist = d; }
  }
  if (best) {
    state.target = best;
    playSelectBlip(sounds);
  }
}

function fitUpgrade(key) {
  const result = buyUpgrade(state.ship, key);
  if (result.ok) {
    playUpgradeChime(sounds);
    announce('Upgrade fitted', result.reason, 2.2);
  } else {
    announce('Cannot fit that yet', result.reason, 2.2);
  }
}

function tryDock() {
  const { station, distance } = nearestStation(state.ship, state.stations);
  if (station && distance < DOCK_RANGE + station.radius) {
    state.dockedStation = station;
    dockAtStation(state.ship);
    playDockClunk(sounds);
    announce(`Docked at ${station.name}`, 'Tank full, hull patched. Spend science on upgrades.', 2.6);
  }
}

function updatePrompts() {
  const ship = state.ship;
  state.prompt = '';
  state.promptWarn = false;
  if (state.ended || state.dockedStation) return;
  if (ship.inStorm) {
    state.prompt = '⚠ EMBER STORM — hull burning, fly out!';
    state.promptWarn = true;
    return;
  }
  if (ship.fuel <= 0) {
    state.prompt = 'Tank dry — drifting. Press R to sail again.';
    state.promptWarn = true;
    return;
  }
  if (ship.fuel / ship.maxFuel < 0.18) {
    state.prompt = '⚠ Fuel low — make for a station ⚓';
    state.promptWarn = true;
    return;
  }
  const { station, distance } = nearestStation(ship, state.stations);
  if (station && distance < DOCK_RANGE + station.radius) {
    state.prompt = `Press F to dock at ${station.name} — refuel & repair`;
    return;
  }
  const candidate = findScanCandidate(ship, state.planets);
  if (candidate && state.scanning !== candidate) {
    state.prompt = `Hold E to scan ${candidate.name} (+${candidate.science} science)`;
  }
}

function stepGame(dt) {
  state.time += dt;
  state.storm.phase += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  stepParticles(state, dt);

  if (consumePress(input, 'KeyM')) {
    state.muted = toggleMute(sounds);
  }
  if (consumePress(input, 'KeyP') && !state.ended) {
    state.paused = !state.paused;
  }
  if (consumePress(input, 'KeyR')) {
    restartVoyage();
    return;
  }
  const click = consumeClick(input);
  if (click) handleClick(click);

  if (state.paused || state.ended) {
    setThrustLevel(sounds, 0, false);
    clearFrameEdges(input);
    return;
  }

  state.elapsed += dt;
  const wish = readThrustWish(input);

  // Thrusting away undocks the ship.
  if (state.dockedStation && (wish.x !== 0 || wish.y !== 0)) {
    state.dockedStation = null;
  }
  if (state.dockedStation) {
    const keys = ['Digit1', 'Digit2', 'Digit3'];
    const catalogKeys = ['engine', 'scanner', 'tank'];
    keys.forEach((code, i) => {
      if (consumePress(input, code)) fitUpgrade(catalogKeys[i]);
    });
  } else if (consumePress(input, 'KeyF')) {
    tryDock();
  }

  const speed = stepShipPhysics(state.ship, wish, dt);
  void speed;
  // Staged screenshot scenes keep the engine lit so the flame reads in frame.
  if (state.stagedThrust && wish.x === 0 && wish.y === 0) {
    state.ship.thrusting = true;
  }
  spawnExhaust(state, dt);
  setThrustLevel(sounds, state.ship.thrusting ? 1 : 0, state.ship.boosting);

  // Scanning: hold E (or the mouse) inside scanner range of an uncharted world.
  const candidate = findScanCandidate(state.ship, state.planets);
  if (candidate && scanHeld(input) && !state.dockedStation) {
    state.scanning = candidate;
    playScanPing(sounds, candidate.scanProgress, state.time);
    if (advanceScan(state.ship, candidate, dt) === 'complete') {
      state.scanning = null;
      recordDiscovery(candidate);
    }
  } else {
    state.scanning = null;
    // Unfinished scans slowly fade, so a half-scan is a reason to return soon.
    for (const planet of state.planets) {
      if (!planet.scanned && planet.scanProgress > 0) {
        planet.scanProgress = Math.max(0, planet.scanProgress - dt * 0.02);
      }
    }
  }

  const events = applyHazards(state.ship, state.rocks, state.storm, dt);
  for (const event of events) {
    if (event.type === 'rock-hit') {
      playRockHit(sounds);
      spawnBurst(state, event.x, event.y, '#ffb84d', 18, 170);
      announce('Asteroid strike!', `Hull −${Math.round(event.damage)} · brake with Space among rocks`, 1.8);
    } else if (event.type === 'storm-spark') {
      spawnBurst(state, event.x, event.y, '#ff9d5c', 6, 120);
    }
  }

  if (state.ship.hull <= 0 && !state.ended) {
    state.ended = 'lost';
    spawnBurst(state, state.ship.x, state.ship.y, '#ff8a7a', 70, 260);
  }
  // Stranded: no fuel and barely moving for a while ends the voyage kindly.
  const drifting = Math.hypot(state.ship.vx, state.ship.vy) < 26;
  if (state.ship.fuel <= 0 && drifting && !state.dockedStation) {
    state.strandedFor += dt;
    if (state.strandedFor > 4 && !state.ended) state.ended = 'stranded';
  } else {
    state.strandedFor = 0;
  }
  if (state.ship.hull / state.ship.maxHull < 0.3 && state.time > state.alarmAt) {
    state.alarmAt = state.time + 2.4;
    playAlarm(sounds);
  }

  updatePrompts();
  updateCamera(state.camera, state.ship, dt);
  clearFrameEdges(input);
}

function restartVoyage() {
  const muted = state.muted;
  state = createVoyage();
  state.muted = muted;
  announce('A fresh chart', 'Fourteen worlds wait. Hold E near a planet to scan it.', 3.6);
}

function drawFrame() {
  drawDeepSpace(ctx, state);
  drawStorm(ctx, state);
  drawRouteLine(ctx, state);
  for (const station of state.stations) drawStation(ctx, state, station);
  for (const planet of state.planets) drawPlanet(ctx, state, planet);
  drawAsteroids(ctx, state);
  drawParticles(ctx, state);
  if (state.ended !== 'lost') drawShip(ctx, state);
  drawDangerVignette(ctx, state);
  drawResourcePanel(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawMinimap(ctx, state);
  drawControlsHint(ctx, state);
  drawContextPrompt(ctx, state);
  drawBanner(ctx, state);
  state.upgradeButtons = drawStationPanel(ctx, state);
  drawPausedVeil(ctx, state);
  drawEndScreen(ctx, state);
}

// --- Staged scenes for screenshots: ?scene=cover|scan|discovery|station ---
// Each stages real game state (position, resources, log) and lets it render.
function chartPlanet(planet, ship) {
  planet.scanned = true;
  planet.scanProgress = 1;
  state.log.unshift({
    name: planet.name, note: planet.note,
    science: planet.science, color: planet.palette[1],
  });
  state.totalScience += planet.science;
  if (ship) ship.science += planet.science;
}

function stageScene(name) {
  const ship = state.ship;
  if (name === 'cover') {
    // Mid-voyage: two worlds charted, course plotted to the ringed violet giant.
    chartPlanet(state.planets[0], ship);
    chartPlanet(state.planets[1], ship);
    chartPlanet(state.planets[2], ship);
    ship.science = 86;
    ship.fuel = 74; ship.hull = 88;
    ship.x = 1240; ship.y = 1470;
    ship.vx = 26; ship.vy = 5;
    state.camera.zoom = 0.74; // wider chart view for the cover frame
    ship.heading = 0.14;
    ship.thrusting = true;
    state.stagedThrust = true;
    state.target = state.planets[3]; // Ondine, ringed
    state.elapsed = 214;
    announce('Course plotted: Ondine', 'Ringed violet giant · +70 science · mind the fuel', 30);
  } else if (name === 'scan') {
    chartPlanet(state.planets[0], ship);
    chartPlanet(state.planets[2], ship);
    ship.science = 52;
    ship.fuel = 81; ship.hull = 96;
    const target = state.planets[1]; // Thalassa Minor, ocean world
    ship.x = target.x - 215; ship.y = target.y + 96;
    ship.heading = Math.atan2(target.y - ship.y, target.x - ship.x);
    target.scanProgress = 0.62;
    state.scanning = target;
    state.target = target;
    state.elapsed = 128;
  } else if (name === 'discovery') {
    chartPlanet(state.planets[0], ship);
    chartPlanet(state.planets[1], ship);
    chartPlanet(state.planets[2], ship);
    ship.fuel = 63; ship.hull = 82;
    const found = state.planets[5]; // Saffron Deep, golden ringed giant
    ship.x = found.x - 195; ship.y = found.y + 155;
    ship.vx = 16; ship.vy = -8;
    ship.heading = -0.42;
    ship.thrusting = true;
    state.stagedThrust = true;
    chartPlanet(found, ship);
    ship.science = 141;
    state.target = state.planets[7]; // Cinderfall next
    state.elapsed = 402;
    spawnBurst(state, found.x, found.y, '#7ee7ff', 46, 200);
    announce('✦ Saffron Deep charted', '+85 science · 4 of 14 worlds · Bands of slow honeyed weather.', 30);
  } else if (name === 'station') {
    chartPlanet(state.planets[0], ship);
    chartPlanet(state.planets[1], ship);
    chartPlanet(state.planets[3], ship);
    chartPlanet(state.planets[5], ship);
    ship.science = 118;
    ship.upgrades.engine = 1;
    ship.maxFuel = 100; ship.fuel = 100; ship.hull = 100;
    const station = state.stations[1]; // Farshore Relay
    ship.x = station.x - 120; ship.y = station.y + 64;
    ship.heading = -0.5;
    state.dockedStation = station;
    state.target = state.planets[10]; // Tern Hollow
    state.elapsed = 618;
  } else {
    announce('A fresh chart', 'Fourteen worlds wait. Hold E near a planet to scan it.', 4.2);
    return;
  }
  // Snap the camera to the staged ship so the first frame is composed.
  state.camera.x = ship.x - VIEW_WIDTH / (2 * state.camera.zoom);
  state.camera.y = ship.y - VIEW_HEIGHT / (2 * state.camera.zoom);
  updateCamera(state.camera, ship, 1);
  state.prompt = '';
  updatePrompts();
  if (name === 'scan') state.prompt = '';
}

const sceneParam = new URLSearchParams(window.location.search).get('scene');
stageScene(sceneParam || 'start');

let lastTimestamp = performance.now();
function frameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  // Staged scan keeps its beam lit for the screenshot; live play re-derives it.
  const stagedScan = sceneParam === 'scan' ? state.scanning : null;
  stepGame(dt);
  if (stagedScan && !stagedScan.scanned) {
    state.scanning = stagedScan;
    stagedScan.scanProgress = Math.min(0.86, stagedScan.scanProgress + dt * 0.05);
  }
  drawFrame();
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
