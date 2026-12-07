// Starlight Survey — staged scenes for screenshots. ?shot=cover|scan|
// discovery|far (with &seed=N) poses the game instead of running the loop,
// so a screenshot shows a real moment of play: the ship, the map, the
// figures and the log, all rendered by the game's own code.

import { siteById, applyDiscovery } from './world.js';
import { plotRoute } from './ship.js';
import { addEntry, showBanner } from './log.js';
import { COLORS } from './config.js';

/** Mark a site surveyed in the staged state (rewards added, log written). */
function stageSurveyed(game, siteId) {
  const site = siteById(game.world, siteId);
  if (!site || !site.find) return;
  const find = applyDiscovery(game.world, site, game.expedition);
  if (find) addEntry(game.log, find.title, find.text);
}

/** Pose the game for a named shot. Returns the screen to paint ('play'). */
export function stageShot(name, game) {
  const { world, ship, expedition, log, scan } = game;
  // Every staged scene starts from a clean slate, then builds its moment.
  log.entries = [];
  log.banner = null;
  scan.pulse = null;
  scan.cooldown = 0;
  ship.target = null;

  if (name === 'cover') {
    // Early expedition, the ship in close among the Cinder cluster: the
    // star, two planets and the ship all in one frame, a small scan pulse,
    // the log written, a route plotted to Vesper ahead. The old cover was
    // one giant empty ring with the ship alone in the dark — this one is
    // crowded at a glance.
    stageSurveyed(game, 'haven-world');
    stageSurveyed(game, 'ashfall');
    stageSurveyed(game, 'ember-rock');
    expedition.credits = 105;
    expedition.data = 20;
    ship.x = 1000;
    ship.y = 980;
    ship.vx = 190;
    ship.vy = -60;
    ship.angle = Math.atan2(-60, 190);
    ship.fuel = 78;
    ship.thrusting = true;
    scan.pulse = { x: ship.x, y: ship.y, r: 150, max: 560 };
    const target = siteById(world, 'vesper-prime');
    target.revealed = true;
    plotRoute(ship, target);
  } else if (name === 'scan') {
    // A scan answering over Vesper: a modest ring out, four sites lit up,
    // the ship in among them — the ring no longer swallows the frame.
    stageSurveyed(game, 'haven-world');
    stageSurveyed(game, 'ashfall');
    expedition.credits = 80;
    expedition.data = 20;
    ship.x = 1620;
    ship.y = 640;
    ship.vx = 40;
    ship.vy = 10;
    ship.angle = 0;
    ship.fuel = 64;
    scan.pulse = { x: ship.x, y: ship.y, r: 180, max: 560 };
    scan.cooldown = 1.8;
    for (const id of ['vesper-prime', 'relay-k7', 'cinder', 'ashfall']) {
      const site = siteById(world, id);
      if (site) site.revealed = true;
    }
    addEntry(log, 'Desert Archive', 'A buried library of weather. The desert keeps records.');
  } else if (name === 'discovery') {
    // The moment a discovery lands: the Ancient Star Chart, the hidden
    // system revealed, the banner up, the log written. The ship sits beside
    // the relay it just surveyed, under Vesper — and the banner now rides
    // high, clear of the star and the planet below it.
    stageSurveyed(game, 'haven-world');
    stageSurveyed(game, 'ashfall');
    stageSurveyed(game, 'ember-rock');
    stageSurveyed(game, 'mote');
    stageSurveyed(game, 'vesper-prime');
    stageSurveyed(game, 'relay-k7');
    expedition.credits = 105;
    expedition.data = 80;
    ship.x = 1800;
    ship.y = 640;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = 52;
    showBanner(log, 'DISCOVERY — ANCIENT STAR CHART', 'A chart in a dead relay. It marks a system that is not on any map.', COLORS.gold, 30);
  } else if (name === 'far') {
    // The deep field: Ember Deep, eight finds in, the relay lit, the road
    // to the Hollow Choir plotted and the tank running low. The ship now
    // sits beside the giant and its relay, with the storm in frame — the
    // old far shot left the bottom half empty black.
    for (const id of ['haven-world', 'ashfall', 'ember-rock', 'mote', 'vesper-prime', 'relay-k7', 'kestrel-rest', 'glass-sea', 'ember-deep', 'precursor-relay']) {
      stageSurveyed(game, id);
    }
    expedition.credits = 125;
    expedition.data = 160;
    ship.x = 3300;
    ship.y = 1580;
    ship.vx = -70;
    ship.vy = 40;
    ship.angle = Math.atan2(40, -70);
    ship.fuel = 34;
    const target = siteById(world, 'choir-relic');
    if (target) {
      target.revealed = true;
      plotRoute(ship, target);
    }
  } else {
    return 'title';
  }
  game.screen = 'play';
  return 'play';
}
