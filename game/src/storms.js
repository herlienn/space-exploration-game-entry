// Starlight Survey — solar storms: hazards that burn fuel.
// A storm is a fixed patch of angry space, a red swirl on the chart. Inside
// one, the tank drains, so a route through a storm is a decision: pay the
// fuel or fly around it. Storms sit in open space, clear of every site, so
// they threaten routes without ever blocking a survey.

/** Fuel lost per second inside a storm. */
export const STORM_DRAIN = 1.5;

// Anchors are hand-placed: clear of sites, on the roads between systems.
export const STORM_DEFS = [
  { id: 'storm-cinder', x: 1250, y: 1200, r: 140 },
  { id: 'storm-kestrel', x: 2350, y: 1650, r: 170 },
  { id: 'storm-ember', x: 3350, y: 1750, r: 150 },
];

/** A fresh set of storms (copies, so a run never mutates the definitions). */
export function createStorms() {
  return STORM_DEFS.map((s) => ({ ...s }));
}

/** The storm at (x, y), or null in clear space. */
export function stormAt(storms, x, y) {
  for (const storm of storms) {
    if (Math.hypot(storm.x - x, storm.y - y) <= storm.r) return storm;
  }
  return null;
}
