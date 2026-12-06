// Starlight Survey — the ship: thrust, drift, fuel and the plotted route.
// The ship has inertia: thrust accelerates it, drag only slowly bleeds speed
// off, so every burn keeps moving you after you let go.

import { SHIP_THRUST, SHIP_MAX_SPEED, SHIP_DRAG, SHIP_RADIUS, FUEL_MAX, FUEL_BURN, SCOOP_RATE, SCOOP_RANGE, STATION_REFUEL_RATE, STATION_REFUEL_COST, ROUTE_FUEL_PER_UNIT } from './config.js';
import { nearestSite } from './world.js';

/** A fresh ship, docked at Meridian Station with a full tank. */
export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2, // nose up
    fuel: FUEL_MAX, radius: SHIP_RADIUS,
    thrusting: false, scooping: false,
    target: null, // the site the route is plotted to, or null
  };
}

/**
 * Advance the ship one step (dt seconds). input is {x, y} thrust direction
 * (-1..1 each, 0 when idle). Returns fuel burned this step.
 */
export function stepShip(ship, input, dt) {
  const mag = Math.hypot(input.x, input.y);
  let burned = 0;
  ship.thrusting = false;
  if (mag > 0.01 && ship.fuel > 0) {
    const nx = input.x / Math.max(1, mag);
    const ny = input.y / Math.max(1, mag);
    const thrust = SHIP_THRUST * Math.min(1, mag);
    ship.vx += nx * thrust * dt;
    ship.vy += ny * thrust * dt;
    ship.angle = Math.atan2(ny, nx);
    burned = FUEL_BURN * Math.min(1, mag) * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
    ship.thrusting = true;
  }
  // Drag: velocity decays slowly, so the ship drifts on after a burn.
  const drag = Math.exp(-SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return burned;
}

/** The ship's speed in world units per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Refuelling where the ship sits. Returns a note for the log, or null when
 * nothing to refuel from. Stations and refineries sell fuel; gas giants let
 * the ship scoop it free, slowly; Ember Deep is free once the bloom is found.
 */
export function refuelNear(ship, world, expedition, dt) {
  const site = nearestSite(world, ship.x, ship.y, SCOOP_RANGE + 40);
  ship.scooping = false;
  if (!site || !site.refuel) return null;
  if (site.refuel === 'scoop') {
    if (ship.fuel >= FUEL_MAX) return 'Tank full.';
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + SCOOP_RATE * dt);
    ship.scooping = true;
    return null; // scooping hums along quietly; the HUD shows it
  }
  if (site.refuel === 'bloom' && !world.bloomOn) return null;
  if (site.refuel === 'bloom' && world.bloomOn) {
    if (ship.fuel >= FUEL_MAX) return 'Tank full.';
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + SCOOP_RATE * 2 * dt);
    ship.scooping = true;
    return null;
  }
  // Station or refinery: press R to buy (handled by the caller); this step
  // only reports what is on offer.
  return null;
}

/** Buy one lot of station fuel (25 fuel for 10 credits). Returns true if bought. */
export function buyFuel(ship, expedition) {
  if (ship.fuel >= FUEL_MAX) return 'full';
  if (expedition.credits < STATION_REFUEL_COST) return 'broke';
  expedition.credits -= STATION_REFUEL_COST;
  ship.fuel = Math.min(FUEL_MAX, ship.fuel + STATION_REFUEL_RATE);
  return 'bought';
}

/** The nearest refuel site to the ship, for the HUD hint. */
export function nearestRefuel(world, ship) {
  return nearestSite(world, ship.x, ship.y, SCOOP_RANGE + 60);
}

/** Plot a route to a site: the dotted line and the fuel the trip should cost. */
export function plotRoute(ship, site) {
  ship.target = site;
}

/** Clear the plotted route. */
export function clearRoute(ship) {
  ship.target = null;
}

/** Route readout: distance and estimated fuel, or null with no route. */
export function routeInfo(ship) {
  if (!ship.target) return null;
  const dist = Math.hypot(ship.target.x - ship.x, ship.target.y - ship.y);
  return {
    site: ship.target,
    distance: Math.round(dist),
    fuel: Math.max(1, Math.round(dist * ROUTE_FUEL_PER_UNIT)),
  };
}
