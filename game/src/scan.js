// Starlight Survey — the scanner. A pulse leaves the ship, expands, and
// answers: every site inside its reach lights up with a name and a hint.
// A scan costs a little fuel and needs a few seconds to recharge.

import { SCAN_RADIUS, SCAN_COOLDOWN, FUEL_SCAN } from './config.js';
import { revealNear } from './world.js';

/** A fresh scanner: charged, no pulse in the air. */
export function createScan() {
  return {
    cooldown: 0, // seconds until the next pulse may fire
    pulse: null, // {x, y, r, max} while a pulse is expanding, else null
    lastFound: [], // sites the last pulse revealed
  };
}

/** The scan's reach right now (the Ion Archive widens it). */
export function scanRadius(expedition) {
  return SCAN_RADIUS * (expedition.scanBonus || 1);
}

/** Whether a pulse may fire now. */
export function scanReady(scan) {
  return scan.cooldown <= 0;
}

/**
 * Fire a pulse from the ship. Costs fuel; reveals what it touches.
 * Returns the sites it revealed (possibly none), or null when it cannot fire.
 */
export function fireScan(scan, ship, world, expedition) {
  if (!scanReady(scan)) return null;
  if (ship.fuel < FUEL_SCAN) return null;
  ship.fuel -= FUEL_SCAN;
  scan.cooldown = SCAN_COOLDOWN;
  const radius = scanRadius(expedition);
  scan.pulse = { x: ship.x, y: ship.y, r: 0, max: radius };
  scan.lastFound = revealNear(world, ship.x, ship.y, radius);
  return scan.lastFound;
}

/** Advance the pulse and the cooldown one step (dt seconds). */
export function stepScan(scan, dt) {
  if (scan.cooldown > 0) scan.cooldown = Math.max(0, scan.cooldown - dt);
  if (scan.pulse) {
    scan.pulse.r += 900 * dt; // the ring races outward
    if (scan.pulse.r >= scan.pulse.max) scan.pulse = null;
  }
}
