// Starlight Survey — tuning, colours and names. One job: every number and
// name the game uses lives here, so balancing never means hunting through code.

export const GAME_TITLE = 'STARLIGHT SURVEY';
export const GAME_SUBTITLE = 'a deep-space expedition';

// World size in world units (the camera shows a 1280x800 window of it).
export const WORLD_W = 4200;
export const WORLD_H = 3000;

// Mission clock: one sol is this many real seconds; the expedition is
// recalled after SOL_LIMIT sols, so long detours cost the mission.
export const SOL_SECONDS = 45;
export const SOL_LIMIT = 12;

// Ship physics: thrust accelerates, drag bleeds speed slowly so the ship
// keeps drifting after you let go — thrust and drift you can see and feel.
export const SHIP_THRUST = 300; // world units / s^2 at full thrust
export const SHIP_MAX_SPEED = 330; // world units / s
export const SHIP_DRAG = 0.32; // per second, exponential decay of velocity
export const SHIP_RADIUS = 14;

// Fuel: the binding constraint. Full thrust burns FUEL_BURN per second;
// coasting is free, so every burn is a decision.
export const FUEL_MAX = 100;
export const FUEL_START = 100;
export const FUEL_BURN = 6; // per second at full thrust
export const FUEL_SURVEY = 0; // surveying costs time, not fuel
export const FUEL_SCAN = 2; // one scan pulse

// Money and data.
export const CREDITS_START = 60;
export const RESCUE_COST = 50; // towing a stranded ship home
export const SURVEY_TARGET = 10; // discoveries that complete the survey
export const KEYSTONES = ['chart', 'relay', 'relic']; // the three finds the survey needs

// Scan: a pulse from the ship that answers what is nearby.
export const SCAN_RADIUS = 560;
export const SCAN_COOLDOWN = 3; // seconds between pulses
export const SCAN_REVEAL = 560; // sites inside this range are revealed

// Survey: how close you must be, and how long a survey takes.
export const SURVEY_RANGE = 110;
export const SURVEY_SECONDS = 3;

// Refuelling.
export const STATION_REFUEL_RATE = 25; // fuel per 10 credits at a station
export const STATION_REFUEL_COST = 10; // credits per 25 fuel
export const SCOOP_RATE = 5; // fuel per second while scooping a gas giant
export const SCOOP_RANGE = 130;

// Navigation: click a revealed site to plot a route; the readout estimates
// fuel so a route is a decision before you burn for it.
export const ROUTE_FUEL_PER_UNIT = 0.055;

// Colours: deep space, one accent per resource, one per state.
export const COLORS = {
  space: '#070b18',
  nebulaA: 'rgba(88, 60, 160, 0.16)',
  nebulaB: 'rgba(24, 120, 130, 0.14)',
  nebulaC: 'rgba(150, 60, 90, 0.12)',
  star: '#dfe9ff',
  lane: 'rgba(90, 140, 200, 0.30)',
  laneHidden: 'rgba(150, 110, 220, 0.45)',
  panel: 'rgba(8, 14, 30, 0.84)',
  panelEdge: '#2a4a6b',
  text: '#cfe3ff',
  dim: '#7e96b8',
  bright: '#ffffff',
  amber: '#ffb454', // credits
  green: '#7ee2a0', // data
  cyan: '#6fd3ff', // fuel / scan
  red: '#ff6b6b', // danger / low fuel
  gold: '#ffd76a', // keystone / discovery
  ship: '#eaf6ff',
  flame: '#ff9a3d',
};

// Original names: the ship, the home station, and every system. Nothing here
// is borrowed from any existing game, film or book.
export const SHIP_NAME = 'SSV Longlight';
export const HOME_NAME = 'Meridian Station';
export const BEST_KEY = 'starlight-survey-best';
