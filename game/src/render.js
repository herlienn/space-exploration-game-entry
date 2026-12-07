// Starlight Survey — the renderer: everything the camera sees of the world.
// The starfield, the nebulae, the lanes, the systems and their sites, the
// ship with its flame and drift, the scan ring, the route. The HUD lives in
// hud.js; this file only paints the space itself.

import { COLORS, WORLD_W, WORLD_H } from './config.js';

/** A renderer bound to a canvas. Call resize when the window changes. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, w: 0, h: 0 };
}

/** Fit the canvas to its window (device pixels). */
export function resizeRenderer(renderer) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.floor(window.innerWidth);
  const h = Math.floor(window.innerHeight);
  renderer.canvas.width = Math.floor(w * dpr);
  renderer.canvas.height = Math.floor(h * dpr);
  renderer.canvas.style.width = `${w}px`;
  renderer.canvas.style.height = `${h}px`;
  renderer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.w = w;
  renderer.h = h;
}

/** Clamp the camera so it never shows outside the world. */
export function cameraFor(ship, w, h) {
  const x = Math.max(0, Math.min(WORLD_W - w, ship.x - w / 2));
  const y = Math.max(0, Math.min(WORLD_H - h, ship.y - h / 2));
  return { x, y };
}

/** Paint the world. cam is {x, y} (top-left in world units), time is seconds. */
export function drawWorld(renderer, world, ship, scan, time) {
  const { ctx, w, h } = renderer;
  const cam = cameraFor(ship, w, h);
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, w, h);

  // Nebulae: big soft colour, drawn in world space.
  for (const neb of world.nebulae) {
    const sx = neb.x - cam.x;
    const sy = neb.y - cam.y;
    if (sx < -neb.r || sx > w + neb.r || sy < -neb.r || sy > h + neb.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, neb.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }

  // Stars, twinkling slowly. Bright ones carry their own colour.
  for (const star of world.stars) {
    const sx = star.x - cam.x;
    const sy = star.y - cam.y;
    if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
    const a = star.a * (0.7 + 0.3 * Math.sin(time * 1.4 + star.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = star.c || COLORS.star;
    ctx.fillRect(sx, sy, star.r, star.r);
  }
  ctx.globalAlpha = 1;

  // Solar storms: red swirls that burn fuel. They sit in open space, on
  // the roads between systems — a route through one is a decision.
  for (const storm of world.storms || []) {
    const sx = storm.x - cam.x;
    const sy = storm.y - cam.y;
    if (sx < -storm.r || sx > w + storm.r || sy < -storm.r || sy > h + storm.r) continue;
    drawStorm(ctx, storm, sx, sy, time);
  }

  // Lanes between systems.
  ctx.lineWidth = 1;
  for (const lane of world.lanes) {
    const a = world.systems.find((s) => s.id === lane.a);
    const b = world.systems.find((s) => s.id === lane.b);
    if (!a || !b) continue;
    if (lane.hidden && !world.hiddenRevealed) continue;
    ctx.strokeStyle = lane.hidden ? COLORS.laneHidden : COLORS.lane;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(a.x - cam.x, a.y - cam.y);
    ctx.lineTo(b.x - cam.x, b.y - cam.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Systems: star glow, disc, name.
  for (const sys of world.systems) {
    if (sys.hidden && !world.hiddenRevealed) continue;
    const sx = sys.x - cam.x;
    const sy = sys.y - cam.y;
    if (sx < -120 || sx > w + 120 || sy < -120 || sy > h + 120) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sys.r * 4.2);
    g.addColorStop(0, sys.color);
    g.addColorStop(0.35, sys.color + '44');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, sys.r * 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sys.color;
    ctx.beginPath();
    ctx.arc(sx, sy, sys.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.dim;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sys.name.toUpperCase(), sx, sy + sys.r + 22);
  }

  // Sites: planets, giants, stations, relics, signals.
  for (const site of world.sites) {
    if (site.hidden && !world.hiddenRevealed) continue;
    const sx = site.x - cam.x;
    const sy = site.y - cam.y;
    if (sx < -90 || sx > w + 90 || sy < -90 || sy > h + 90) continue;
    drawSite(ctx, site, sx, sy, time);
  }

  // The plotted route: a dotted line to the target, with a moving dash.
  if (ship.target) {
    const tx = ship.target.x - cam.x;
    const ty = ship.target.y - cam.y;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 10]);
    ctx.lineDashOffset = -time * 30;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    // A pulsing ring on the target.
    ctx.strokeStyle = COLORS.cyan;
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 4);
    ctx.beginPath();
    ctx.arc(tx, ty, ship.target.r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // The scan pulse: a ring racing outward, with a soft wave behind it so
  // the pulse reads as an answer, not an empty circle.
  if (scan.pulse) {
    const px = scan.pulse.x - cam.x;
    const py = scan.pulse.y - cam.y;
    const frac = scan.pulse.r / scan.pulse.max;
    const fill = ctx.createRadialGradient(px, py, 0, px, py, scan.pulse.r);
    fill.addColorStop(0, 'rgba(111, 211, 255, 0.05)');
    fill.addColorStop(0.8, 'rgba(111, 211, 255, 0.02)');
    fill.addColorStop(1, 'rgba(111, 211, 255, 0)');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(px, py, scan.pulse.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.cyan;
    ctx.globalAlpha = Math.max(0, 0.9 - frac * 0.8);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, scan.pulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, 0.5 - frac * 0.4);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, scan.pulse.r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // The ship: a silhouette you know — a dart with a lit cockpit and, while
  // thrusting, a flame and a short drift trail behind it.
  drawShip(ctx, ship, cam, time);
}

/** One site, drawn by kind. Sites paint 1.35x their game radius so a planet
 * reads as a place at a glance; the game radius still rules surveys. */
function drawSite(ctx, site, sx, sy, time) {
  const surveyed = site.surveyed;
  const revealed = site.revealed || surveyed;
  const vr = site.r * 1.35; // visual radius
  // Unrevealed sites are a faint "?" — something is there, but what?
  if (!revealed) {
    ctx.strokeStyle = 'rgba(207, 227, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(207, 227, 255, 0.65)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', sx, sy + 5);
    return;
  }
  if (site.kind === 'station') {
    // A station: a ring with spokes.
    ctx.strokeStyle = site.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, vr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - vr, sy);
    ctx.lineTo(sx + vr, sy);
    ctx.moveTo(sx, sy - vr);
    ctx.lineTo(sx, sy + vr);
    ctx.stroke();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'giant') {
    // A gas giant: banded disc.
    const g = ctx.createRadialGradient(sx - vr * 0.3, sy - vr * 0.3, 2, sx, sy, vr);
    g.addColorStop(0, site.color);
    g.addColorStop(1, '#5a3418');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, vr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sx, sy, vr * 1.05, vr * 0.32, -0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + vr * 0.28, vr * 0.9, vr * 0.2, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (site.kind === 'relic') {
    // A relic: a gold diamond, gently pulsing.
    const pulse = 1 + 0.12 * Math.sin(time * 2.5);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = site.color;
    const s = vr * pulse;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    ctx.strokeStyle = site.color;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(sx, sy, vr + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (site.kind === 'signal') {
    // A signal: a small hollow circle with a blip.
    ctx.strokeStyle = site.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, vr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // A planet: a disc with a terminator shade, a darker surface patch and,
    // sometimes, a ring — plus a thin atmosphere rim so it reads as a world.
    const g = ctx.createRadialGradient(sx - vr * 0.35, sy - vr * 0.35, 2, sx, sy, vr);
    g.addColorStop(0, site.color);
    g.addColorStop(1, '#0a0f1e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, vr, 0, Math.PI * 2);
    ctx.fill();
    // One surface patch, placed by a fixed hash of the site's position so
    // the same planet always paints the same patch (no Math.random here).
    const hash = Math.sin(site.x * 12.9898 + site.y * 78.233) * 43758.5453;
    const patch = hash - Math.floor(hash);
    const pa = patch * Math.PI * 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(pa) * vr * 0.35, sy + Math.sin(pa) * vr * 0.3, vr * 0.34, vr * 0.2, pa, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = site.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, vr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (site.r >= 22) {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, vr * 1.25, vr * 0.3, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // A surveyed site wears a small gold tick.
  if (surveyed) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx + vr * 0.4, sy - vr - 2);
    ctx.lineTo(sx + vr * 0.75, sy - vr + 5);
    ctx.lineTo(sx + vr * 1.15, sy - vr - 8);
    ctx.stroke();
  }
  // Name under the site.
  ctx.fillStyle = surveyed ? COLORS.gold : COLORS.text;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.name, sx, sy + vr + 16);
}

/** A solar storm: a dashed danger ring, a warm core glow, and three arcs
 * turning slowly — the swirl is a sum of sines of the frame time, so the
 * same moment always paints the same storm. */
function drawStorm(ctx, storm, sx, sy, time) {
  const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, storm.r);
  core.addColorStop(0, 'rgba(255, 90, 50, 0.16)');
  core.addColorStop(1, 'rgba(255, 90, 50, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, storm.r, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 3; k += 1) {
    const a0 = time * (0.25 + k * 0.07) + k * 2.1;
    ctx.strokeStyle = `rgba(255, ${110 + k * 20}, 60, ${0.5 - k * 0.12})`;
    ctx.lineWidth = 6 - k * 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, storm.r * (0.55 + k * 0.16), a0, a0 + 1.5);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 90, 60, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.arc(sx, sy, storm.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff8a6a';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLAR STORM', sx, sy + storm.r + 16);
}

/** The ship, drawn at its position and angle, with flame and trail. */
function drawShip(ctx, ship, cam, time) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  const speed = Math.hypot(ship.vx, ship.vy);
  // Drift trail: a fading line behind the velocity.
  if (speed > 30) {
    const tx = sx - (ship.vx / speed) * 34;
    const ty = sy - (ship.vy / speed) * 34;
    const g = ctx.createLinearGradient(sx, sy, tx, ty);
    g.addColorStop(0, 'rgba(111, 211, 255, 0.5)');
    g.addColorStop(1, 'rgba(111, 211, 255, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.scale(1.25, 1.25); // the ship reads at a glance, even shrunk
  // Engine flame while thrusting, flickering. The flicker is a sum of
  // sines of the frame time, so the same moment always paints the same
  // flame (no Math.random in the renderer: a staged frame is repeatable).
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 4 + Math.sin(time * 97) * 1.5 + Math.sin(time * 61) * 1.5;
    ctx.fillStyle = COLORS.flame;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flick);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(-3.5, 12);
    ctx.lineTo(0, 12 + flick * 0.55);
    ctx.lineTo(3.5, 12);
    ctx.closePath();
    ctx.fill();
  }
  // The hull: a dart.
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(10, 12);
  ctx.lineTo(4, 8);
  ctx.lineTo(-4, 8);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#1a5a7a';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Low-fuel warning ring.
  if (ship.fuel < 20 && Math.sin(time * 6) > 0) {
    ctx.strokeStyle = COLORS.red;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
}
