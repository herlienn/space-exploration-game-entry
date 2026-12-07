// Starlight Survey — the chart itself: star systems, planets, sites and the
// discoveries they hold. Positions are hand-placed so the map reads well:
// home on the left, the good finds far to the right, one system hidden
// until a discovery unlocks it. The small sky (stars, nebulae) is seeded.

import { createRandom, randomRange } from './random.js';
import { WORLD_W, WORLD_H } from './config.js';
import { createStorms } from './storms.js';

// Every site worth reaching. kind: planet | giant | station | relic | signal.
// refuel: station (buy fuel), scoop (free, slow), refinery (buy fuel).
// find.effect: chart (reveals the hidden system), scan (wider scans),
// reveal (reveals every site), bloom (free fuel at Ember Deep),
// keystone-* (one of the three finds the survey needs).
const SITE_DEFS = [
  // Haven — home.
  { id: 'haven-world', name: 'Haven', system: 'haven', x: 430, y: 1430, kind: 'planet', r: 26, color: '#4d9de0', find: { title: 'Haven Shallows', text: 'Warm seas, old buoys, a calm first page for the log.', credits: 0, data: 10, effect: null } },
  { id: 'meridian', name: 'Meridian Station', system: 'haven', x: 300, y: 1580, kind: 'station', r: 18, color: '#9fb4c8', refuel: 'station', find: null },
  // Cinder — near, red dwarf.
  { id: 'ashfall', name: 'Ashfall', system: 'cinder', x: 1030, y: 820, kind: 'planet', r: 22, color: '#c65a3c', find: { title: 'Basalt Relics', text: 'Carved basalt, older than the station. Someone was here first.', credits: 20, data: 10, effect: null } },
  { id: 'ember-rock', name: 'Ember', system: 'cinder', x: 880, y: 990, kind: 'planet', r: 16, color: '#8a5a3c', find: { title: 'Iron Ore Seam', text: 'A rich seam, easy to lift. The hold fills fast.', credits: 25, data: 0, effect: null } },
  // Tallow — gas giant.
  { id: 'tallow-giant', name: 'Tallow', system: 'tallow', x: 1080, y: 2050, kind: 'giant', r: 40, color: '#d88a3d', refuel: 'scoop', find: { title: 'Storm Diving', text: 'Lightning in the bands, mapped from the inside. Worth the shake.', credits: 0, data: 15, effect: null } },
  { id: 'mote', name: 'Mote', system: 'tallow', x: 930, y: 2180, kind: 'planet', r: 12, color: '#b8a88a', find: { title: 'Ice Cores', text: 'Clean ice, layered like pages. Water for the long way out.', credits: 0, data: 10, effect: null } },
  // Vesper — mid.
  { id: 'vesper-prime', name: 'Vesper Prime', system: 'vesper', x: 1830, y: 540, kind: 'planet', r: 24, color: '#d8b25a', find: { title: 'Desert Archive', text: 'A buried library of weather. The desert keeps records.', credits: 0, data: 20, effect: null } },
  { id: 'relay-k7', name: 'Relay K-7', system: 'vesper', x: 1680, y: 680, kind: 'station', r: 16, color: '#9fb4c8', find: { title: 'Ancient Star Chart', text: 'A chart in a dead relay, inked in starlight. It marks a system that is not on any map.', credits: 0, data: 30, effect: 'chart', keystone: 'chart' } },
  // Kestrel — mid, ice.
  { id: 'kestrel-rest', name: "Kestrel's Rest", system: 'kestrel', x: 1930, y: 1840, kind: 'planet', r: 24, color: '#a8c8e0', refuel: 'refinery', find: { title: 'Subglacial Lake', text: 'Liquid water under a kilometre of ice. The drill sings.', credits: 0, data: 15, effect: null } },
  { id: 'glass-sea', name: 'The Glass Sea', system: 'kestrel', x: 1770, y: 1980, kind: 'planet', r: 18, color: '#7fb8d8', find: { title: 'Glass Plankton', text: 'Light-eating life in the frozen sea. It glows when spoken to.', credits: 0, data: 25, effect: null } },
  // Nadir — mid, purple.
  { id: 'nadir-deep', name: 'Nadir Deep', system: 'nadir', x: 1830, y: 2540, kind: 'planet', r: 26, color: '#5a7fd8', find: { title: 'Abyssal Vent', text: 'A vent on the ocean floor, warm and loud with chemistry.', credits: 20, data: 10, effect: null } },
  { id: 'spore-garden', name: 'Spore Garden', system: 'nadir', x: 1670, y: 2680, kind: 'planet', r: 16, color: '#8ae0a8', find: { title: 'Xeno Spore Garden', text: 'Spores that drift in formation, like a slow dance. First contact, of a sort.', credits: 0, data: 40, effect: null } },
  // Aurel — far, gold.
  { id: 'aurel-prime', name: 'Aurel Prime', system: 'aurel', x: 2780, y: 740, kind: 'planet', r: 26, color: '#7ec850', find: { title: 'Garden World Census', text: 'Forests pole to pole, and something counting the trees with us.', credits: 0, data: 30, effect: null } },
  { id: 'comet-vault', name: 'Comet Vault', system: 'aurel', x: 2620, y: 880, kind: 'signal', r: 12, color: '#c8d8e8', find: { title: 'Comet Vault', text: 'Frozen volatiles in a comet heart. Fuel, if you can crack it.', credits: 40, data: 0, effect: null } },
  // The Pale — far, white dwarf.
  { id: 'pale-star', name: 'The Pale', system: 'pale', x: 2880, y: 2140, kind: 'signal', r: 20, color: '#e8e8f8', find: { title: 'White Dwarf Echo', text: 'The dead star still hums its old song. We record every note.', credits: 0, data: 25, effect: null } },
  { id: 'ion-archive', name: 'Ion Archive', system: 'pale', x: 2720, y: 2280, kind: 'relic', r: 14, color: '#a8c8ff', find: { title: 'Ion Archive', text: 'A beacon that teaches the scanner to listen wider. Scans reach half again as far now.', credits: 0, data: 20, effect: 'scan' } },
  // Ember Deep — far, red giant.
  { id: 'ember-deep', name: 'Ember Deep', system: 'ember', x: 3580, y: 1440, kind: 'giant', r: 44, color: '#e04a2a', refuel: 'bloom', find: { title: 'Helium-3 Bloom', text: 'The giant breathes helium-3. From now on, Ember Deep refuels the ship free.', credits: 20, data: 0, effect: 'bloom' } },
  { id: 'precursor-relay', name: 'Precursor Relay', system: 'ember', x: 3420, y: 1580, kind: 'relic', r: 16, color: '#ffd76a', find: { title: 'Precursor Relay', text: 'It wakes, and every unmapped site in the sector lights up at once.', credits: 0, data: 40, effect: 'reveal', keystone: 'relay' } },
  // The Hollow Choir — hidden until the chart is found.
  { id: 'hollow-choir', name: 'The Hollow Choir', system: 'hollow', x: 4030, y: 540, kind: 'relic', r: 30, color: '#b48ae0', hidden: true, find: { title: 'The Hollow Choir', text: 'A structure that sings in radio. It has been waiting a very long time.', credits: 0, data: 30, effect: null } },
  { id: 'choir-relic', name: 'Choir Relic', system: 'hollow', x: 3880, y: 680, kind: 'relic', r: 14, color: '#ffd76a', hidden: true, find: { title: 'Choir Relic', text: 'The heart of the Choir, warm as a held hand. The survey is complete.', credits: 100, data: 30, effect: null, keystone: 'relic' } },
];

const SYSTEM_DEFS = [
  { id: 'haven', name: 'Haven', x: 350, y: 1500, color: '#6fb7ff', r: 34 },
  { id: 'cinder', name: 'Cinder', x: 950, y: 900, color: '#ff7a5c', r: 28 },
  { id: 'tallow', name: 'Tallow', x: 1000, y: 2100, color: '#e8a34d', r: 30 },
  { id: 'vesper', name: 'Vesper', x: 1750, y: 600, color: '#ffd76a', r: 30 },
  { id: 'kestrel', name: 'Kestrel', x: 1850, y: 1900, color: '#eaf6ff', r: 30 },
  { id: 'nadir', name: 'Nadir', x: 1750, y: 2600, color: '#b48ae0', r: 30 },
  { id: 'aurel', name: 'Aurel', x: 2700, y: 800, color: '#ffd24d', r: 32 },
  { id: 'pale', name: 'The Pale', x: 2800, y: 2200, color: '#f0f0ff', r: 26 },
  { id: 'ember', name: 'Ember Deep', x: 3500, y: 1500, color: '#ff5a3c', r: 40 },
  { id: 'hollow', name: 'The Hollow Choir', x: 3950, y: 600, color: '#c9a8ff', r: 30, hidden: true },
];

// Lanes between systems: the charted routes. The ember–hollow lane is hidden
// until the chart is found, like the system it leads to.
const LANE_DEFS = [
  ['haven', 'cinder'], ['haven', 'tallow'], ['cinder', 'vesper'],
  ['tallow', 'kestrel'], ['vesper', 'aurel'], ['kestrel', 'nadir'],
  ['vesper', 'kestrel'], ['aurel', 'ember'], ['nadir', 'pale'],
  ['pale', 'ember'], ['aurel', 'pale'], ['ember', 'hollow'],
];

/** Build a fresh world from a seed. Sites are copies, so a run never mutates the definitions. */
export function createWorld(seed) {
  const rng = createRandom(seed);
  const stars = [];
  for (let i = 0; i < 650; i++) {
    const bright = i % 26 === 0;
    stars.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: bright ? randomRange(rng, 2.2, 3.0) : randomRange(rng, 0.6, 2.2),
      tw: rng() * Math.PI * 2,
      a: bright ? randomRange(rng, 0.9, 1) : randomRange(rng, 0.35, 0.95),
      c: bright ? ['#ffd76a', '#9fd3ff', '#ffb4a0', '#dfe9ff'][i % 4] : null,
    });
  }
  const nebulae = [];
  const nebColors = ['rgba(88, 60, 160, 0.20)', 'rgba(24, 120, 130, 0.18)', 'rgba(150, 60, 90, 0.16)', 'rgba(40, 140, 90, 0.14)'];
  for (let i = 0; i < 16; i++) {
    nebulae.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H, r: randomRange(rng, 260, 600),
      color: nebColors[i % nebColors.length],
    });
  }
  const systems = SYSTEM_DEFS.map((s) => ({ ...s }));
  const sites = SITE_DEFS.map((s) => ({ ...s, revealed: false, surveyed: false }));
  const lanes = LANE_DEFS.map(([a, b]) => ({ a, b, hidden: a === 'hollow' || b === 'hollow' }));
  return { seed, stars, nebulae, systems, sites, lanes, storms: createStorms(), hiddenRevealed: false, bloomOn: false };
}

/** A system by id. */
export function systemById(world, id) {
  return world.systems.find((s) => s.id === id);
}

/** A site by id. */
export function siteById(world, id) {
  return world.sites.find((s) => s.id === id);
}

/** The nearest site to (x, y) within maxDist, or null. Hidden sites do not count until revealed. */
export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const site of world.sites) {
    if (site.hidden && !world.hiddenRevealed) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** Reveal every unrevealed, unhidden site within radius of (x, y). Returns the newly revealed ones. */
export function revealNear(world, x, y, radius) {
  const found = [];
  for (const site of world.sites) {
    if (site.revealed || site.surveyed) continue;
    if (site.hidden && !world.hiddenRevealed) continue;
    if (Math.hypot(site.x - x, site.y - y) <= radius) {
      site.revealed = true;
      found.push(site);
    }
  }
  return found;
}

/** Reveal every site in the sector (the Precursor Relay's gift). */
export function revealAll(world) {
  let n = 0;
  for (const site of world.sites) {
    if (site.hidden && !world.hiddenRevealed) continue;
    if (!site.revealed && !site.surveyed) {
      site.revealed = true;
      n++;
    }
  }
  return n;
}

/**
 * Apply a surveyed site's find to the expedition and the world. Returns the
 * find. Discoveries change the next move: the chart reveals a hidden
 * system, the archive widens scans, the relay reveals the whole map, the
 * bloom opens free fuel at Ember Deep.
 */
export function applyDiscovery(world, site, expedition) {
  const find = site.find;
  if (!find) return null;
  site.surveyed = true;
  site.revealed = true;
  expedition.surveyed += 1;
  expedition.credits += find.credits;
  expedition.data += find.data;
  if (find.keystone) expedition.keystones[find.keystone] = true;
  if (find.effect === 'chart') {
    world.hiddenRevealed = true;
  } else if (find.effect === 'reveal') {
    revealAll(world);
  } else if (find.effect === 'bloom') {
    world.bloomOn = true;
  } else if (find.effect === 'scan') {
    expedition.scanBonus = 1.5;
  }
  return find;
}

/** Whether the survey is ready to close: enough finds, all three keystones. */
export function isSurveyReady(expedition, target) {
  return expedition.surveyed >= target
    && expedition.keystones.chart
    && expedition.keystones.relay
    && expedition.keystones.relic;
}
