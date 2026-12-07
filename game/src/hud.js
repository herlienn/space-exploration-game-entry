// Starlight Survey — the interface: the top bar with fuel, credits, data
// and survey progress, the discovery log panel, the minimap, the hints, the
// banners, and the title, help, pause and end screens. The world itself is
// painted by render.js; this file paints everything that frames it.

import { COLORS, GAME_TITLE, GAME_SUBTITLE, SHIP_NAME, HOME_NAME, SOL_LIMIT, SURVEY_TARGET, FUEL_MAX } from './config.js';
import { currentSol, solClock, recentEntries } from './log.js';
import { cameraFor } from './render.js';

/** Wrap text to lines that fit maxWidth. */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** A small panel: filled, edged, with a title. */
function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  if (title) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 10, y + 18);
  }
}

/** The whole interface for one frame of play. */
export function drawHUD(renderer, game) {
  const { ctx, w, h } = renderer;
  drawTopBar(renderer, game);
  drawLogPanel(renderer, game);
  drawMinimap(renderer, game);
  drawHints(renderer, game);
  if (game.survey && game.survey.active) drawSurveyProgress(renderer, game);
  const banner = game.log.banner;
  if (banner) drawBanner(renderer, banner, w, h);
}

/** Top bar: title and clock left, the figures right. */
function drawTopBar(renderer, game) {
  const { ctx, w } = renderer;
  const { ship, expedition, log } = game;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, w, 46);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(w, 46.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.bright;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE, 14, 20);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '12px system-ui, sans-serif';
  const sol = currentSol(log);
  ctx.fillText(`SOL ${sol}/${SOL_LIMIT} · ${solClock(log)} · ${SHIP_NAME}`, 14, 38);

  // Right-hand figures.
  let x = w - 14;
  ctx.textAlign = 'right';
  // Survey progress + keystones.
  const keys = ['chart', 'relay', 'relic'];
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`SURVEY ${expedition.surveyed}/${SURVEY_TARGET}`, x, 20);
  let kx = x - ctx.measureText(`SURVEY ${expedition.surveyed}/${SURVEY_TARGET}`).width - 10;
  for (const key of keys) {
    ctx.fillStyle = expedition.keystones[key] ? COLORS.gold : 'rgba(126, 150, 184, 0.4)';
    ctx.beginPath();
    ctx.arc(kx, 15, 5, 0, Math.PI * 2);
    ctx.fill();
    kx -= 14;
  }
  x = kx - 14;
  ctx.fillStyle = COLORS.green;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(`DATA ${expedition.data}`, x, 20);
  x -= ctx.measureText(`DATA ${expedition.data}`).width + 18;
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(`CR ${expedition.credits}`, x, 20);
  x -= ctx.measureText(`CR ${expedition.credits}`).width + 18;
  // Fuel gauge.
  const gaugeW = 130;
  const fuelFrac = Math.max(0, ship.fuel / FUEL_MAX);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x - gaugeW, 10, gaugeW, 12);
  ctx.fillStyle = fuelFrac < 0.2 ? COLORS.red : COLORS.cyan;
  ctx.fillRect(x - gaugeW, 10, gaugeW * fuelFrac, 12);
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`FUEL ${Math.ceil(ship.fuel)}`, x - gaugeW - 8, 20);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD thrust · SPACE scan · E survey · R refuel · P pause', w - 14, 38);
}

/** Discovery log panel, top right. */
function drawLogPanel(renderer, game) {
  const { ctx, w } = renderer;
  const x = w - 284;
  const y = 58;
  const pw = 272;
  const entries = recentEntries(game.log, 5);
  const ph = 34 + entries.length * 46 + 8;
  panel(ctx, x, y, pw, ph, 'DISCOVERY LOG');
  ctx.textAlign = 'left';
  let ey = y + 36;
  if (entries.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('No discoveries yet. Scan, then survey.', x + 10, ey);
    return;
  }
  for (const entry of entries) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`SOL ${entry.sol} — ${entry.title}`, x + 10, ey);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '11px system-ui, sans-serif';
    const lines = wrapText(ctx, entry.text, pw - 20);
    ctx.fillText(lines[0] || '', x + 10, ey + 14);
    if (lines[1]) ctx.fillText(lines[1], x + 10, ey + 28);
    ey += 46;
  }
}

/** Minimap: the whole chart in the corner, with the ship and the route. */
function drawMinimap(renderer, game) {
  const { ctx, w, h } = renderer;
  const { world, ship } = game;
  const mw = 190;
  const mh = 136;
  const x = w - mw - 12;
  const y = h - mh - 12;
  const sx = mw / 4200;
  const sy = mh / 3000;
  panel(ctx, x, y, mw, mh, '');
  // Lanes.
  ctx.strokeStyle = 'rgba(90, 140, 200, 0.35)';
  ctx.lineWidth = 1;
  for (const lane of world.lanes) {
    const a = world.systems.find((s) => s.id === lane.a);
    const b = world.systems.find((s) => s.id === lane.b);
    if (!a || !b) continue;
    if (lane.hidden && !world.hiddenRevealed) continue;
    ctx.beginPath();
    ctx.moveTo(x + a.x * sx, y + a.y * sy);
    ctx.lineTo(x + b.x * sx, y + b.y * sy);
    ctx.stroke();
  }
  // Systems.
  for (const sys of world.systems) {
    if (sys.hidden && !world.hiddenRevealed) continue;
    ctx.fillStyle = sys.color;
    ctx.beginPath();
    ctx.arc(x + sys.x * sx, y + sys.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Surveyed sites: gold ticks.
  for (const site of world.sites) {
    if (!site.surveyed) continue;
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(x + site.x * sx - 1.5, y + site.y * sy - 1.5, 3, 3);
  }
  // Solar storms: red marks, so the chart shows the danger too.
  for (const storm of world.storms || []) {
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(x + storm.x * sx, y + storm.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // The ship.
  ctx.fillStyle = COLORS.bright;
  ctx.beginPath();
  ctx.arc(x + ship.x * sx, y + ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // The route target.
  if (ship.target) {
    ctx.strokeStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.arc(x + ship.target.x * sx, y + ship.target.y * sy, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The viewport.
  const cam = cameraFor(ship, renderer.w, renderer.h);
  ctx.strokeStyle = 'rgba(207, 227, 255, 0.5)';
  ctx.strokeRect(x + cam.x * sx, y + cam.y * sy, renderer.w * sx, renderer.h * sy);
}

/** Context hint, bottom left: what the ship can do from here. */
function drawHints(renderer, game) {
  const { ctx, h } = renderer;
  const { ship, world } = game;
  let hint = 'WASD / arrows — thrust · SPACE — scan · Click a site — plot route';
  const near = game.nearSite;
  if (near) {
    if (near.refuel === 'station' || near.refuel === 'refinery') {
      hint = `${near.name}: press R — refuel (10 CR = 25 fuel) · E — survey`;
    } else if (near.refuel === 'scoop') {
      hint = `${near.name}: scooping gas — fuel rises · E — survey`;
    } else if (near.refuel === 'bloom') {
      hint = world.bloomOn
        ? `${near.name}: helium bloom open — fuel rises free · E — survey`
        : `${near.name}: survey it to open the helium bloom · E — survey`;
    } else if (near.find && !near.surveyed) {
      hint = `${near.name}: press E — survey this site`;
    } else if (near.surveyed) {
      hint = `${near.name}: surveyed. Scan for the next site.`;
    }
  }
  if (game.survey && game.survey.active) hint = `Surveying ${game.survey.site.name} — hold steady…`;
  if (game.inStorm) hint = 'SOLAR STORM — fuel draining. Burn clear of the red swirl.';
  if (ship.fuel <= 0) hint = 'OUT OF FUEL — drifting. Rescue costs 50 CR (press R near help, or wait).';
  if (ship.fuel < 20 && ship.fuel > 0) hint = 'LOW FUEL — find a station, a refinery, or a gas giant to scoop.';
  ctx.fillStyle = COLORS.panel;
  const tw = ctx.measureText(hint).width;
  ctx.fillRect(12, h - 34, tw + 200, 22);
  ctx.fillStyle = COLORS.text;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(hint, 16, h - 19);
  // Route readout, above the hint, when a route is plotted.
  if (game.route) {
    ctx.fillStyle = COLORS.cyan;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(`ROUTE → ${game.route.site.name}: ${game.route.distance}u · ~${game.route.fuel} fuel`, 16, h - 42);
  }
}

/** Survey progress bar, bottom centre. */
function drawSurveyProgress(renderer, game) {
  const { ctx, w, h } = renderer;
  const frac = game.survey.elapsed / game.survey.seconds;
  const bw = 260;
  const x = (w - bw) / 2;
  const y = h - 64;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x - 10, y - 8, bw + 20, 30);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SURVEYING ${game.survey.site.name.toUpperCase()}`, w / 2, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y + 10, bw, 8);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(x, y + 10, bw * Math.min(1, frac), 8);
}

/** A banner: big title, smaller sub, centred, fading by time. */
function drawBanner(renderer, banner, w, h) {
  const { ctx } = renderer;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7, 11, 24, 0.55)';
  // The band sits high (0.20 of the height) so a banner never covers the
  // ship or the site it celebrates — the discovery shot's star used to sit
  // behind the subtitle text.
  ctx.fillRect(0, h * 0.20 - 46, w, 96);
  ctx.fillStyle = banner.color;
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(banner.title, w / 2, h * 0.20);
  ctx.fillStyle = COLORS.text;
  ctx.font = '15px system-ui, sans-serif';
  const lines = wrapText(ctx, banner.sub, w * 0.7);
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.20 + 30 + i * 20));
}

/** Title screen: the game, the pitch, the keys, the best run. */
export function drawTitle(renderer, game) {
  const { ctx, w, h } = renderer;
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, w, h);
  // A quiet starfield behind the title.
  for (const star of game.world.stars) {
    const sx = (star.x / 4200) * w;
    const sy = (star.y / 3000) * h;
    ctx.globalAlpha = star.a * 0.8;
    ctx.fillStyle = COLORS.star;
    ctx.fillRect(sx, sy, star.r, star.r);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.bright;
  ctx.font = '700 56px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE, w / 2, h * 0.32);
  ctx.fillStyle = COLORS.cyan;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(GAME_SUBTITLE.toUpperCase(), w / 2, h * 0.32 + 36);
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Chart ten worlds, find the three keystones, and bring the Longlight home.', w / 2, h * 0.32 + 76);
  ctx.fillText('Fuel is the decision. The far systems hold the best finds.', w / 2, h * 0.32 + 100);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('— PRESS ENTER TO LAUNCH —', w / 2, h * 0.55);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows thrust · SPACE scan · E survey · R refuel · P pause · H help · M mute', w / 2, h * 0.55 + 34);
  ctx.fillText(`${SHIP_NAME} · Home: ${HOME_NAME} · Survey target: 10 discoveries, 3 keystones · Recall at Sol ${SOL_LIMIT}`, w / 2, h * 0.55 + 58);
  if (game.best > 0) {
    ctx.fillStyle = COLORS.amber;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Best expedition so far: ${game.best} discoveries`, w / 2, h * 0.55 + 84);
  }
}

/** Help overlay: the controls, over a dimmed game. */
export function drawHelp(renderer) {
  const { ctx, w, h } = renderer;
  ctx.fillStyle = 'rgba(7, 11, 24, 0.82)';
  ctx.fillRect(0, 0, w, h);
  const lines = [
    ['HOW TO FLY', ''],
    ['WASD / arrows', 'Thrust (the ship drifts — plan your burns)'],
    ['SPACE', 'Scan: a pulse that reveals nearby sites'],
    ['E', 'Survey a site in range (takes 3 seconds)'],
    ['Click a site', 'Plot a route — the readout estimates the fuel'],
    ['R', 'Buy fuel at a station or refinery (10 CR = 25 fuel)'],
    ['Gas giants', 'Fly close to scoop fuel free, slowly'],
    ['Solar storms', 'Red swirls that burn fuel — fly around them, or pay the tank'],
    ['P / Esc', 'Pause'],
    ['M', 'Mute'],
    ['', ''],
    ['THE JOB', ''],
    ['Survey 10 sites, find the 3 keystones,', 'then dock at Meridian Station to close the survey.'],
    ['Fuel runs out and the Longlight drifts;', 'a rescue costs 50 CR. At Sol 12 the fleet recalls you.'],
  ];
  ctx.textAlign = 'center';
  let y = h * 0.22;
  for (const [head, body] of lines) {
    if (head === '' && body === '') {
      y += 14;
      continue;
    }
    if (body === '') {
      ctx.fillStyle = COLORS.gold;
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillText(head, w / 2, y);
    } else {
      ctx.fillStyle = COLORS.bright;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(head, w / 2, y);
      ctx.fillStyle = COLORS.text;
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(body, w / 2, y + 20);
    }
    y += body === '' ? 30 : 48;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('H or Esc — back to the game', w / 2, y + 10);
}

/** Pause overlay. */
export function drawPause(renderer) {
  const { ctx, w, h } = renderer;
  ctx.fillStyle = 'rgba(7, 11, 24, 0.66)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.bright;
  ctx.font = '700 40px system-ui, sans-serif';
  ctx.fillText('PAUSED', w / 2, h * 0.45);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P or Esc — resume · H — help', w / 2, h * 0.45 + 32);
}

/** End screen: expedition complete or failed, with the tally. */
export function drawEnd(renderer, game) {
  const { ctx, w, h } = renderer;
  const done = game.expedition.status === 'complete';
  ctx.fillStyle = 'rgba(7, 11, 24, 0.78)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = done ? COLORS.gold : COLORS.red;
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(done ? 'EXPEDITION COMPLETE' : 'EXPEDITION FAILED', w / 2, h * 0.3);
  ctx.fillStyle = COLORS.text;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(game.expedition.endText || '', w / 2, h * 0.3 + 36);
  const tally = game.expedition.tally;
  const rows = [
    ['Discoveries', `${game.expedition.surveyed}`],
    ['Keystones', `${Object.values(game.expedition.keystones).filter(Boolean).length} / 3`],
    ['Credits', `${game.expedition.credits}`],
    ['Data', `${game.expedition.data}`],
    ['Sols used', `${currentSol(game.log)}`],
    ['SCORE', `${tally}`],
  ];
  let y = h * 0.3 + 84;
  for (const [label, value] of rows) {
    const isScore = label === 'SCORE';
    ctx.fillStyle = isScore ? COLORS.gold : COLORS.dim;
    ctx.font = (isScore ? '700 18px' : '15px') + ' system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(label, w / 2 - 12, y);
    ctx.fillStyle = isScore ? COLORS.gold : COLORS.bright;
    ctx.textAlign = 'left';
    ctx.fillText(value, w / 2 + 12, y);
    y += isScore ? 36 : 28;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER — fly again', w / 2, y + 22);
  if (game.best > 0) {
    ctx.fillStyle = COLORS.amber;
    ctx.fillText(`Best expedition: ${game.best} discoveries`, w / 2, y + 48);
  }
}
