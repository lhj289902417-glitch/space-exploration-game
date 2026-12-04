// hud.js — the cartographer's instruments: resources, discovery log, minimap,
// prompts, the station upgrade panel, banners and the voyage's end screens.

import { VIEW_WIDTH, VIEW_HEIGHT } from './render.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { UPGRADE_CATALOG, upgradeCost, MAX_UPGRADE_LEVEL } from './ship.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const LOG_PANEL = { x: VIEW_WIDTH - 292, y: 18, w: 274, h: 468 };
export const MINIMAP = { x: VIEW_WIDTH - 292, y: VIEW_HEIGHT - 212, w: 274, h: 194 };

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 16, 34, 0.78)';
  ctx.strokeStyle = 'rgba(126, 196, 240, 0.55)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText(title, x + 14, y + 24);
    ctx.strokeStyle = 'rgba(126, 196, 240, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 33);
    ctx.lineTo(x + w - 14, y + 33);
    ctx.stroke();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function resourceBar(ctx, x, y, w, label, value, max, color, warnBelow) {
  ctx.save();
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe6f7';
  ctx.fillText(label, x, y + 13);
  ctx.textAlign = 'right';
  ctx.font = `bold 19px ${FONT}`;
  const low = value / max < warnBelow;
  ctx.fillStyle = low && Math.sin(performance.now() / 180) > -0.2 ? '#ff8a7a' : '#ffffff';
  ctx.fillText(`${Math.ceil(value)} / ${max}`, x + w, y + 15);
  // Track and fill.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y + 21, w, 11, 5);
  ctx.fill();
  const frac = Math.max(0, Math.min(1, value / max));
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = low ? '#ff6b57' : grad;
  if (frac > 0.01) {
    roundRect(ctx, x, y + 21, Math.max(11, w * frac), 11, 5);
    ctx.fill();
  }
  ctx.restore();
}

// Top-left: title, fuel / hull / science figures, chart progress, ship speed.
export function drawResourcePanel(ctx, state) {
  const { ship, planets, elapsed } = state;
  panel(ctx, 18, 18, 316, 196, null);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = `bold 23px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('✦ STARWARD', 34, 50);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('C A R T O G R A P H E R', 35, 72);
  resourceBar(ctx, 34, 84, 284, 'FUEL', ship.fuel, ship.maxFuel, '#ffb84d', 0.22);
  resourceBar(ctx, 34, 122, 284, 'HULL', ship.hull, ship.maxHull, '#51e6a8', 0.3);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#cfe6f7';
  ctx.fillText('SCIENCE', 34, 186);
  ctx.textAlign = 'right';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = '#7ee7ff';
  ctx.fillText(String(ship.science), 190, 188);
  const charted = planets.filter((p) => p.scanned).length;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#cfe6f7';
  ctx.fillText('CHART', 262, 186);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = '#9fe8c0';
  ctx.fillText(`${charted}/${planets.length}`, 318, 188);
  void elapsed;
  ctx.restore();
}

// Right side: the discovery log — every world found, newest first, with notes.
export function drawDiscoveryLog(ctx, state) {
  const { log, planets } = state;
  const { x, y, w, h } = LOG_PANEL;
  panel(ctx, x, y, w, h, 'DISCOVERY LOG');
  ctx.save();
  const charted = planets.filter((p) => p.scanned).length;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fe8c0';
  ctx.fillText(`${charted} of ${planets.length} charted`, x + w - 14, y + 24);
  ctx.textAlign = 'left';
  if (log.length === 0) {
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = 'rgba(207, 230, 247, 0.85)';
    wrapText(ctx, 'No worlds charted yet. Fly to a planet and hold E to scan it.', x + 14, y + 62, w - 28, 21);
  }
  let cursorY = y + 58;
  for (const entry of log.slice(0, 7)) {
    ctx.fillStyle = entry.color;
    ctx.beginPath();
    ctx.arc(x + 22, cursorY - 5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(entry.name, x + 38, cursorY);
    ctx.textAlign = 'right';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = '#7ee7ff';
    ctx.fillText(`+${entry.science} sci`, x + w - 14, cursorY);
    ctx.textAlign = 'left';
    ctx.font = `italic 13px ${FONT}`;
    ctx.fillStyle = 'rgba(190, 216, 240, 0.92)';
    cursorY = wrapText(ctx, entry.note, x + 38, cursorY + 20, w - 52, 17) + 24;
    if (cursorY > y + h - 150) break;
  }
  // Nearest uncharted worlds: the log always suggests the next course.
  const upcoming = state.planets
    .filter((p) => !p.scanned)
    .map((p) => ({ p, d: Math.round(Math.hypot(p.x - state.ship.x, p.y - state.ship.y)) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  if (upcoming.length) {
    const headY = y + h - 132;
    ctx.strokeStyle = 'rgba(126, 196, 240, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 14, headY - 16);
    ctx.lineTo(x + w - 14, headY - 16);
    ctx.stroke();
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText('NEXT COURSES — UNCHARTED', x + 14, headY);
    upcoming.forEach(({ p, d }, i) => {
      const rowY = headY + 26 + i * 25;
      ctx.fillStyle = p.palette[1];
      ctx.beginPath();
      ctx.arc(x + 22, rowY - 5, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `15px ${FONT}`;
      ctx.fillStyle = '#eaf4ff';
      ctx.fillText(p.name, x + 38, rowY);
      ctx.textAlign = 'right';
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = 'rgba(190, 216, 240, 0.92)';
      ctx.fillText(`${d} km · +${p.science}`, x + w - 14, rowY);
      ctx.textAlign = 'left';
    });
  }
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY;
}

// Bottom-right minimap: every world as a dot, stations as anchors, ship as arrow.
export function drawMinimap(ctx, state) {
  const { x, y, w, h } = MINIMAP;
  panel(ctx, x, y, w, h, 'STAR CHART');
  ctx.save();
  const mapX = x + 12, mapY = y + 42, mapW = w - 24, mapH = h - 56;
  ctx.fillStyle = 'rgba(10, 22, 48, 0.9)';
  roundRect(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.fill();
  const toMap = (wx, wy) => ({
    x: mapX + (wx / WORLD_WIDTH) * mapW,
    y: mapY + (wy / WORLD_HEIGHT) * mapH,
  });
  // Storm stain.
  const stormAt = toMap(state.storm.x, state.storm.y);
  ctx.fillStyle = 'rgba(255, 110, 50, 0.30)';
  ctx.beginPath();
  ctx.arc(stormAt.x, stormAt.y, (state.storm.radius / WORLD_WIDTH) * mapW, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of state.planets) {
    const p = toMap(planet.x, planet.y);
    ctx.fillStyle = planet.palette[1];
    ctx.beginPath();
    ctx.arc(p.x, p.y, planet.scanned ? 5 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    if (planet.scanned) {
      ctx.strokeStyle = '#9fe8c0';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (state.target === planet) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  for (const station of state.stations) {
    const p = toMap(station.x, station.y);
    ctx.fillStyle = '#cfeeff';
    ctx.fillText('⚓', p.x, p.y + 4);
  }
  // Ship arrow.
  const shipAt = toMap(state.ship.x, state.ship.y);
  ctx.translate(shipAt.x, shipAt.y);
  ctx.rotate(state.ship.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -5.5);
  ctx.lineTo(-3.5, 0);
  ctx.lineTo(-6, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Bottom-left controls, always visible so the game teaches itself.
export function drawControlsHint(ctx, state) {
  ctx.save();
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 4;
  ctx.fillStyle = 'rgba(220, 238, 252, 0.94)';
  const lines = [
    'WASD / arrows — thrust & drift      Shift — boost      Space — brake',
    'Hold E (or mouse) near a world — scan      Click a world — plot course',
    'F at a station — dock, refuel, repair      1/2/3 — buy upgrades      R — restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 22, VIEW_HEIGHT - 58 + i * 21));
  if (state.muted) {
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Sound off (M)', 22, VIEW_HEIGHT - 122);
  }
  ctx.restore();
}

// Context prompt above the ship: scan, dock, or a warning.
export function drawContextPrompt(ctx, state) {
  const text = state.prompt;
  if (!text) return;
  ctx.save();
  ctx.font = `bold 19px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const x = (VIEW_WIDTH - w) / 2;
  const y = VIEW_HEIGHT - 150;
  ctx.fillStyle = 'rgba(8, 16, 34, 0.82)';
  ctx.strokeStyle = state.promptWarn ? '#ff8a7a' : '#7ee7ff';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, 40, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = state.promptWarn ? '#ffb3a3' : '#dff6ff';
  ctx.fillText(text, VIEW_WIDTH / 2, y + 27);
  ctx.restore();
}

// Big center banner for discoveries and milestones; fades with state.bannerT.
export function drawBanner(ctx, state) {
  if (!state.banner || state.bannerT <= 0) return;
  const alpha = Math.min(1, state.bannerT / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.95)';
  ctx.shadowBlur = 10;
  ctx.font = `bold 33px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.banner.title, VIEW_WIDTH / 2 - 80, 122);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(state.banner.sub, VIEW_WIDTH / 2 - 80, 150);
  ctx.restore();
}

// The station panel: refuel/repair status and the three science upgrades.
// Returns clickable button rectangles for the mouse.
export function drawStationPanel(ctx, state) {
  const station = state.dockedStation;
  if (!station) return [];
  const w = 470, h = 300;
  const x = 238;
  const y = 238;
  panel(ctx, x, y, w, h, null);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 27px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`⚓ ${station.name}`, x + w / 2, y + 44);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#9fe8c0';
  ctx.fillText('Tank full · hull patched · dock crew salutes you', x + w / 2, y + 70);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#7ee7ff';
  ctx.fillText(`Science available: ${state.ship.science}`, x + w / 2, y + 96);

  const buttons = [];
  UPGRADE_CATALOG.forEach((item, i) => {
    const by = y + 116 + i * 52;
    const level = state.ship.upgrades[item.key];
    const cost = upgradeCost(state.ship, item.key);
    const afford = cost !== null && state.ship.science >= cost;
    ctx.fillStyle = afford ? 'rgba(38, 84, 120, 0.92)' : 'rgba(30, 42, 64, 0.85)';
    ctx.strokeStyle = afford ? '#7ee7ff' : 'rgba(140, 170, 200, 0.4)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x + 26, by, w - 52, 44, 9);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${i + 1} · ${item.name}`, x + 42, by + 20);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = 'rgba(200, 226, 246, 0.92)';
    ctx.fillText(item.blurb, x + 42, by + 37);
    ctx.textAlign = 'right';
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = cost === null ? '#9fe8c0' : afford ? '#ffd166' : '#ff9d8a';
    const pips = '●'.repeat(level) + '○'.repeat(MAX_UPGRADE_LEVEL - level);
    ctx.fillText(cost === null ? `${pips} MAX` : `${pips}  ${cost} sci`, x + w - 42, by + 28);
    buttons.push({ x: x + 26, y: by, w: w - 52, h: 44, key: item.key });
  });
  ctx.textAlign = 'center';
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = 'rgba(207, 230, 247, 0.9)';
  ctx.fillText('Press 1 / 2 / 3 or click to fit an upgrade · thrust to undock', x + w / 2, y + h - 14);
  ctx.restore();
  return buttons;
}

export function drawEndScreen(ctx, state) {
  if (!state.ended) return;
  const won = state.ended === 'won';
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const w = 620, h = 330;
  const x = (VIEW_WIDTH - w) / 2, y = (VIEW_HEIGHT - h) / 2;
  panel(ctx, x, y, w, h, null);
  ctx.textAlign = 'center';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillStyle = won ? '#9fe8c0' : '#ff9d8a';
  ctx.fillText(won ? '✦ CHART COMPLETE ✦' : state.ended === 'stranded' ? 'ADRIFT' : 'SHIP LOST', VIEW_WIDTH / 2, y + 76);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = '#eaf4ff';
  const charted = state.planets.filter((p) => p.scanned).length;
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  const lines = won
    ? [
        'All fourteen worlds are inked into the chart.',
        'The next cartographer sails by your light.',
        '',
        `Voyage time ${minutes}:${String(seconds).padStart(2, '0')} · science gathered ${state.totalScience}`,
      ]
    : [
        state.ended === 'stranded'
          ? 'The tank is dry and the stars are far.'
          : 'The hull gave out among the rocks and fire.',
        `You charted ${charted} of ${state.planets.length} worlds.`,
        '',
        `Voyage time ${minutes}:${String(seconds).padStart(2, '0')} · science gathered ${state.totalScience}`,
      ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, y + 128 + i * 30));
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText('Press R to sail again', VIEW_WIDTH / 2, y + h - 38);
  ctx.restore();
}

export function drawPausedVeil(ctx, state) {
  if (!state.paused || state.ended) return;
  ctx.save();
  ctx.fillStyle = 'rgba(3, 6, 18, 0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = `bold 38px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED — press P to resume', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.restore();
}

// A red edge glow when the hull is failing or the storm has the ship.
export function drawDangerVignette(ctx, state) {
  const danger = state.ship.inStorm || state.ship.hull / state.ship.maxHull < 0.3;
  if (!danger || state.ended) return;
  const pulse = 0.16 + 0.10 * Math.sin(state.time * 5);
  const g = ctx.createRadialGradient(
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.34,
    VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.78,
  );
  g.addColorStop(0, 'rgba(255, 60, 30, 0)');
  g.addColorStop(1, `rgba(255, 60, 30, ${pulse})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}
