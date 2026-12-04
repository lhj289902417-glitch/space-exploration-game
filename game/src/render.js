// render.js — drawing the voyage: nebula, parallax stars, glowing planets,
// stations, asteroid fields, the Ember Storm, particles and the survey ship.

import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// Camera follows the ship, easing so drift reads as motion against the stars.
export function updateCamera(camera, ship, dt) {
  const zoom = camera.zoom;
  const targetX = ship.x - VIEW_WIDTH / (2 * zoom) + ship.vx * 0.35;
  const targetY = ship.y - VIEW_HEIGHT / (2 * zoom) + ship.vy * 0.35;
  const ease = 1 - Math.pow(0.0015, dt);
  camera.x += (targetX - camera.x) * ease;
  camera.y += (targetY - camera.y) * ease;
  camera.x = Math.max(-160, Math.min(WORLD_WIDTH - VIEW_WIDTH / zoom + 160, camera.x));
  camera.y = Math.max(-160, Math.min(WORLD_HEIGHT - VIEW_HEIGHT / zoom + 160, camera.y));
}

export function worldToScreen(camera, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom,
    y: (wy - camera.y) * camera.zoom,
  };
}

export function screenToWorld(camera, sx, sy) {
  return { x: sx / camera.zoom + camera.x, y: sy / camera.zoom + camera.y };
}

function onScreen(camera, wx, wy, margin) {
  const p = worldToScreen(camera, wx, wy);
  return p.x > -margin && p.x < VIEW_WIDTH + margin && p.y > -margin && p.y < VIEW_HEIGHT + margin;
}

export function drawDeepSpace(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  grad.addColorStop(0, '#070b1e');
  grad.addColorStop(0.55, '#04060f');
  grad.addColorStop(1, '#0a0618');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawNebula(ctx, state);
  drawStarLayers(ctx, state);
}

function drawNebula(ctx, state) {
  const { camera, nebula } = state;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const cloud of nebula) {
    // Nebula sits far behind the chart plane: half-parallax.
    const sx = (cloud.x - camera.x * 0.5) * camera.zoom;
    const sy = (cloud.y - camera.y * 0.5) * camera.zoom;
    const r = cloud.radius * camera.zoom;
    if (sx < -r || sx > VIEW_WIDTH + r || sy < -r || sy > VIEW_HEIGHT + r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `${cloud.color}${cloud.alpha})`);
    g.addColorStop(0.6, `${cloud.color}${cloud.alpha * 0.45})`);
    g.addColorStop(1, `${cloud.color}0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStarLayers(ctx, state) {
  const { camera, starLayers, time } = state;
  for (const layer of starLayers) {
    for (const star of layer.stars) {
      const spanX = VIEW_WIDTH + 40;
      const spanY = VIEW_HEIGHT + 40;
      let sx = (star.x * spanX - camera.x * layer.parallax) % spanX;
      let sy = (star.y * spanY - camera.y * layer.parallax) % spanY;
      if (sx < 0) sx += spanX;
      if (sy < 0) sy += spanY;
      const twinkle = 0.72 + 0.28 * Math.sin(time * 2.1 + star.twinkle);
      ctx.globalAlpha = layer.alpha * twinkle;
      ctx.fillStyle = star.warm ? '#ffe3b8' : '#dbeaff';
      ctx.beginPath();
      ctx.arc(sx - 20, sy - 20, layer.size, 0, Math.PI * 2);
      ctx.fill();
      if (layer.size > 2) {
        // Bright stars get a small cross glint.
        ctx.globalAlpha *= 0.5;
        ctx.fillRect(sx - 20 - 5, sy - 20 - 0.6, 10, 1.2);
        ctx.fillRect(sx - 20 - 0.6, sy - 20 - 5, 1.2, 10);
      }
    }
  }
  ctx.globalAlpha = 1;
}

// The dashed course line to the selected target, with a distance readout.
export function drawRouteLine(ctx, state) {
  const { ship, target, camera } = state;
  if (!target) return;
  const a = worldToScreen(camera, ship.x, ship.y);
  const b = worldToScreen(camera, target.x, target.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([9, 8]);
  ctx.lineDashOffset = -state.time * 36;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Target reticle corners.
  const r = (target.radius + 16) * camera.zoom;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  for (const [cx, cy, dx, dy] of [[-1, -1, 1, 1], [1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(b.x + cx * r, b.y + cy * r - dy * 14);
    ctx.lineTo(b.x + cx * r, b.y + cy * r);
    ctx.lineTo(b.x + cx * r - dx * 14, b.y + cy * r);
    ctx.stroke();
  }
  const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${dist} km`, (a.x + b.x) / 2, (a.y + b.y) / 2 - 10);
  ctx.restore();
}

export function drawStorm(ctx, state) {
  const { storm, camera, time } = state;
  if (!onScreen(camera, storm.x, storm.y, storm.radius)) return;
  const p = worldToScreen(camera, storm.x, storm.y);
  const r = storm.radius * camera.zoom;
  ctx.save();
  const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, 'rgba(255, 120, 40, 0.30)');
  g.addColorStop(0.55, 'rgba(220, 70, 30, 0.18)');
  g.addColorStop(1, 'rgba(180, 40, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Swirling arcs make the danger legible at a glance.
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const rr = r * (0.28 + i * 0.082);
    const start = time * (0.25 + i * 0.05) + i * 1.7;
    ctx.strokeStyle = `rgba(255, ${150 + i * 9}, 70, ${0.34 - i * 0.025})`;
    ctx.lineWidth = 5 - i * 0.35;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, start, start + 1.5 + (i % 3) * 0.5);
    ctx.stroke();
  }
  ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 190, 130, 0.95)';
  ctx.fillText('EMBER STORM — HULL RISK', p.x, p.y - r * 0.72);
  ctx.restore();
}

export function drawPlanet(ctx, state, planet) {
  const { camera, time, ship } = state;
  if (!onScreen(camera, planet.x, planet.y, planet.radius * 2.6)) return;
  const p = worldToScreen(camera, planet.x, planet.y);
  const r = planet.radius * camera.zoom;
  const [light, mid, dark] = planet.palette;
  ctx.save();

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.85, p.x, p.y, r * 1.55);
  halo.addColorStop(0, hexToRgba(mid, 0.42));
  halo.addColorStop(1, hexToRgba(mid, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  if (planet.ring) drawPlanetRing(ctx, p, r, mid, 'back');

  // Lit sphere: highlight up-left, terminator falling to the lower right.
  const body = ctx.createRadialGradient(
    p.x - r * 0.42, p.y - r * 0.46, r * 0.12,
    p.x, p.y, r * 1.12,
  );
  body.addColorStop(0, light);
  body.addColorStop(0.45, mid);
  body.addColorStop(0.82, dark);
  body.addColorStop(1, shadeHex(dark, 0.55));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface bands and spots, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.20;
  for (let i = 0; i < 5; i++) {
    const bandY = p.y - r + (i + 0.5) * (r * 0.42) + Math.sin(planet.bandSeed + i) * r * 0.05;
    ctx.fillStyle = i % 2 ? light : dark;
    ctx.beginPath();
    ctx.ellipse(p.x, bandY, r * 1.05, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.32;
  for (const spot of planet.spots) {
    ctx.fillStyle = spot.tone > 0.5 ? light : dark;
    ctx.beginPath();
    ctx.ellipse(p.x + spot.dx * r, p.y + spot.dy * r, spot.r * r, spot.r * r * 0.68, spot.dx, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side shading.
  const night = ctx.createLinearGradient(p.x - r * 0.4, p.y - r * 0.4, p.x + r, p.y + r);
  night.addColorStop(0.55, 'rgba(2, 4, 16, 0)');
  night.addColorStop(1, 'rgba(2, 4, 16, 0.62)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = night;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.restore();

  if (planet.ring) drawPlanetRing(ctx, p, r, light, 'front');

  // Rim light.
  ctx.strokeStyle = hexToRgba(light, 0.65);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r - 0.8, Math.PI * 0.65, Math.PI * 1.55);
  ctx.stroke();

  drawPlanetLabel(ctx, state, planet, p, r);
  drawScanProgressRing(ctx, state, planet, p, r);
  void ship; void time;
  ctx.restore();
}

function drawPlanetRing(ctx, p, r, color, half) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = hexToRgba(color, half === 'back' ? 0.5 : 0.85);
  for (const [scale, width] of [[1.55, 7], [1.78, 4], [1.38, 3]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    if (half === 'back') ctx.ellipse(0, 0, r * scale, r * scale * 0.30, 0, Math.PI, Math.PI * 2);
    else ctx.ellipse(0, 0, r * scale, r * scale * 0.30, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlanetLabel(ctx, state, planet, p, r) {
  const near = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) < 900;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = planet.scanned ? '#9fe8c0' : '#eaf4ff';
  const mark = planet.scanned ? '✓ ' : '';
  ctx.fillText(`${mark}${planet.name}`, p.x, p.y - r - 16);
  if (near || planet.scanned) {
    ctx.font = '13px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(190, 216, 240, 0.92)';
    ctx.fillText(
      planet.scanned ? `${planet.kind} · charted` : `${planet.kind} · +${planet.science} science`,
      p.x, p.y - r + 2,
    );
  }
  ctx.restore();
}

function drawScanProgressRing(ctx, state, planet, p, r) {
  if (planet.scanned || planet.scanProgress <= 0) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.28)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#7ee7ff';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 13, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
  ctx.stroke();
  // Sweep beam from the ship while actively scanning this world.
  if (state.scanning === planet) {
    const s = worldToScreen(state.camera, state.ship.x, state.ship.y);
    const beam = ctx.createLinearGradient(s.x, s.y, p.x, p.y);
    beam.addColorStop(0, 'rgba(126, 231, 255, 0.85)');
    beam.addColorStop(1, 'rgba(126, 231, 255, 0.08)');
    ctx.strokeStyle = beam;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#aef1ff';
    ctx.fillText(`SCANNING ${Math.round(planet.scanProgress * 100)}%`, p.x, p.y + r + 34);
  }
  ctx.restore();
}

export function drawStation(ctx, state, station) {
  const { camera, time } = state;
  if (!onScreen(camera, station.x, station.y, 190)) return;
  const p = worldToScreen(camera, station.x, station.y);
  const r = station.radius * camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Docking halo.
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.1);
  halo.addColorStop(0, 'rgba(110, 220, 255, 0.20)');
  halo.addColorStop(1, 'rgba(110, 220, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Rotating ring with spokes and dock lights.
  ctx.rotate(station.spin + time * 0.12);
  ctx.strokeStyle = '#b8d4ea';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#6f93b5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.strokeStyle = '#8fb4d4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(time * 2.4 + i * 1.6));
    ctx.fillStyle = `rgba(255, 209, 102, ${blink})`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-(station.spin + time * 0.12));
  // Hub.
  const hub = ctx.createRadialGradient(-6, -6, 2, 0, 0, r * 0.34);
  hub.addColorStop(0, '#f4fbff');
  hub.addColorStop(1, '#5d7d9c');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = '#cfeeff';
  ctx.fillText(`⚓ ${station.name}`, 0, -r - 18);
  ctx.font = '13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(180, 220, 245, 0.92)';
  ctx.fillText('refuel · repair · upgrades', 0, -r - 1);
  ctx.restore();
}

export function drawAsteroids(ctx, state) {
  const { camera, rocks } = state;
  for (const rock of rocks) {
    if (!onScreen(camera, rock.x, rock.y, 90)) continue;
    const p = worldToScreen(camera, rock.x, rock.y);
    const r = rock.radius * camera.zoom;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rock.angle);
    const base = 58 + Math.floor(rock.tone * 38);
    ctx.fillStyle = `rgb(${base + 20}, ${base + 5}, ${base - 12})`;
    ctx.strokeStyle = 'rgba(230, 214, 190, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    rock.vertices.forEach((v, i) => {
      const a = (i / rock.vertices.length) * Math.PI * 2;
      const px = Math.cos(a) * r * v;
      const py = Math.sin(a) * r * v;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crater shading.
    ctx.fillStyle = 'rgba(40, 32, 26, 0.45)';
    ctx.beginPath();
    ctx.arc(-r * 0.25, r * 0.18, r * 0.30, 0, Math.PI * 2);
    ctx.arc(r * 0.34, -r * 0.28, r * 0.20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 214, 0.28)';
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.36, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Exhaust and spark particles, spawned by the game logic.
export function drawParticles(ctx, state) {
  const { camera, particles } = state;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const particle of particles) {
    const p = worldToScreen(camera, particle.x, particle.y);
    const life = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = life * 0.9;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, particle.size * (0.5 + life * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function spawnExhaust(state, dt) {
  const { ship, particles } = state;
  if (!ship.thrusting) return;
  const rate = ship.boosting ? 90 : 52;
  state.exhaustDebt = (state.exhaustDebt || 0) + rate * dt;
  while (state.exhaustDebt >= 1) {
    state.exhaustDebt -= 1;
    const back = ship.heading + Math.PI;
    const spread = (Math.random() - 0.5) * 0.42;
    const speed = 130 + Math.random() * 110 + (ship.boosting ? 90 : 0);
    particles.push({
      x: ship.x + Math.cos(back) * 20,
      y: ship.y + Math.sin(back) * 20,
      vx: ship.vx * 0.35 + Math.cos(back + spread) * speed,
      vy: ship.vy * 0.35 + Math.sin(back + spread) * speed,
      life: 0.55 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 3.4 + Math.random() * 3.4,
      color: Math.random() < 0.35 ? '#ffd166' : '#6fd3ff',
    });
  }
}

export function spawnBurst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.6 + Math.random() * 0.8,
      maxLife: 1.3,
      size: 2.4 + Math.random() * 3.2,
      color,
    });
  }
}

export function stepParticles(state, dt) {
  const kept = [];
  for (const particle of state.particles) {
    particle.life -= dt;
    if (particle.life <= 0) continue;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.pow(0.25, dt);
    particle.vy *= Math.pow(0.25, dt);
    kept.push(particle);
  }
  state.particles = kept.slice(-420);
}

// The ship: a recognizable survey dart with swept wings and a living flame.
export function drawShip(ctx, state) {
  const { ship, camera } = state;
  const p = worldToScreen(camera, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.heading);
  ctx.scale(camera.zoom * 1.32, camera.zoom * 1.32);

  if (ship.thrusting) {
    const flameLen = (ship.boosting ? 52 : 34) + Math.sin(ship.flameFlicker) * 7;
    const flame = ctx.createLinearGradient(-16, 0, -16 - flameLen, 0);
    flame.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
    flame.addColorStop(0.35, 'rgba(255, 170, 60, 0.85)');
    flame.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-15, -6.5);
    ctx.lineTo(-16 - flameLen, 0);
    ctx.lineTo(-15, 6.5);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(140, 230, 255, 0.75)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(16, side * 7);
      ctx.lineTo(30, side * 12);
      ctx.lineTo(17, side * 13);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Swept wings.
  ctx.fillStyle = '#31597e';
  ctx.strokeStyle = 'rgba(190, 226, 255, 0.8)';
  ctx.lineWidth = 1.3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(4, side * 5);
    ctx.lineTo(-17, side * 24);
    ctx.lineTo(-20, side * 10);
    ctx.lineTo(-9, side * 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wing tip light.
    ctx.fillStyle = side < 0 ? '#ff6b6b' : '#51e6a8';
    ctx.beginPath();
    ctx.arc(-17, side * 23, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#31597e';
  }

  // Hull.
  const hullGrad = ctx.createLinearGradient(0, -10, 0, 10);
  hullGrad.addColorStop(0, '#f2f8ff');
  hullGrad.addColorStop(0.5, '#a9c6de');
  hullGrad.addColorStop(1, '#5d7d9c');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(12, -9.5, -8, -8);
  ctx.lineTo(-17, -5);
  ctx.lineTo(-17, 5);
  ctx.lineTo(-8, 8);
  ctx.quadraticCurveTo(12, 9.5, 27, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 245, 255, 0.9)';
  ctx.stroke();

  // Survey stripe and cockpit canopy.
  ctx.fillStyle = '#f0a13e';
  ctx.fillRect(-13, -2.2, 17, 4.4);
  const canopy = ctx.createRadialGradient(10, -2.5, 1, 9, 0, 8);
  canopy.addColorStop(0, '#d9fbff');
  canopy.addColorStop(1, '#1c6f9e');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(9, 0, 8.5, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Soft engine glow under the ship.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 44);
  glow.addColorStop(0, ship.thrusting ? 'rgba(255, 190, 90, 0.30)' : 'rgba(120, 200, 255, 0.13)');
  glow.addColorStop(1, 'rgba(120, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * factor);
  const g = Math.round(((n >> 8) & 255) * factor);
  const b = Math.round((n & 255) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}
