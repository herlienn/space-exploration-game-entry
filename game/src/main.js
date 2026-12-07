// Starlight Survey — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between four screens: title, play, paused and end.
//
// The game: fly the survey ship SSV Longlight across a 4200x3000 chart of
// ten star systems and nineteen sites. WASD thrusts with drift, SPACE scans,
// E surveys, clicks plot routes. Fuel is the binding decision: thrust burns
// it, stations sell it, gas giants scoop it free, and solar storms burn it.
// Three keystones change the map — an Ancient Star Chart reveals a hidden
// system, a Precursor Relay lights every unmapped site, a Helium-3 Bloom
// opens free fuel at gas giants. Win by surveying ten sites, including all
// three keystones, and docking home before Sol 12; run dry without rescue
// credits, or be recalled at Sol 12, and the expedition fails.
//
// ?seed=N fixes the sky. ?shot=cover|scan|discovery|far (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CREDITS_START, FUEL_MAX, RESCUE_COST, SHIP_NAME, HOME_NAME, SOL_LIMIT, SOL_SECONDS, STATION_REFUEL_COST, SURVEY_TARGET, SURVEY_RANGE, SURVEY_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, nearestSite, applyDiscovery, isSurveyReady, siteById } from './world.js';
import { createShip, stepShip, refuelNear, buyFuel, plotRoute, clearRoute, routeInfo } from './ship.js';
import { createScan, fireScan, stepScan, scanReady } from './scan.js';
import { stormAt, STORM_DRAIN } from './storms.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_SURVEY, ACTION_REFUEL, ACTION_MUTE, ACTION_HELP, createInput, bindInput, takePressed, takeClick } from './input.js';
import { createLog, stepLog, addEntry, showBanner, currentSol } from './log.js';
import { createAudio, ensureAudio, resumeAudio, playScan, playDiscovery, playWarning, playClick, setHum, setMuted } from './audio.js';
import { createRenderer, resizeRenderer, drawWorld, cameraFor } from './render.js';
import { drawHUD, drawTitle, drawHelp, drawPause, drawEnd } from './hud.js';
import { stageShot } from './shots.js';
import { COLORS } from './config.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** One fixed step. */
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

/** A fresh expedition: ship docked at Meridian Station, tank full. */
function newGame() {
  const world = createWorld(seed);
  const ship = createShip(300, 1580);
  return {
    world,
    ship,
    scan: createScan(),
    input: createInput(),
    log: createLog(),
    audio: createAudio(),
    expedition: {
      credits: CREDITS_START, data: 0, surveyed: 0,
      keystones: { chart: false, relay: false, relic: false },
      scanBonus: 1, status: 'active', endText: '', tally: 0,
    },
    screen: 'title',
    help: false,
    best: readBest(),
    nearSite: null,
    route: null,
    survey: null,
    inStorm: null,
    stormWarned: false,
    lowFuelWarned: false,
  };
}

let game = newGame();
// A read-only handle for play-testing and screenshots (the starter sets
// window.__shotReady the same way). Nothing in the game reads it.
Object.defineProperty(window, '__game', { get: () => game });
const renderer = createRenderer(canvas);
resizeRenderer(renderer);
window.addEventListener('resize', () => resizeRenderer(renderer));
bindInput(game.input, canvas);

function announce(text) {
  status.textContent = text;
}

/** End the expedition, for better or worse, and show the tally. */
function endExpedition(complete, endText) {
  const exp = game.expedition;
  if (exp.status !== 'active') return;
  exp.status = complete ? 'complete' : 'failed';
  exp.endText = endText;
  const keys = Object.values(exp.keystones).filter(Boolean).length;
  exp.tally = exp.surveyed * 100 + exp.data * 2 + exp.credits + keys * 150;
  if (exp.surveyed > game.best) {
    game.best = exp.surveyed;
    saveBest(exp.surveyed);
  }
  game.screen = 'end';
  game.survey = null;
  setHum(game.audio, 0);
  if (complete) playDiscovery(game.audio);
  else playWarning(game.audio);
  announce(endText);
}

/** Start a survey of a site in range. */
function startSurvey(site) {
  game.survey = { site, elapsed: 0, seconds: SURVEY_SECONDS, active: true };
}

/** Finish a survey: the discovery lands, the log grows, the map may change. */
function finishSurvey() {
  const site = game.survey.site;
  game.survey = null;
  const find = applyDiscovery(game.world, site, game.expedition);
  if (!find) return;
  addEntry(game.log, find.title, find.text);
  playDiscovery(game.audio);
  const keyNote = find.keystone ? ' — keystone found.' : '';
  showBanner(game.log, `DISCOVERY — ${find.title.toUpperCase()}`, `${find.text}${keyNote}`, COLORS.gold, 4.5);
  announce(`Discovery: ${find.title}. ${find.text}`);
  if (find.effect === 'chart') {
    showBanner(game.log, 'NEW SYSTEM REVEALED — THE HOLLOW CHOIR', 'The chart marks a system no map holds. The far road is open.', '#c9a8ff', 5);
  } else if (find.effect === 'reveal') {
    showBanner(game.log, 'THE WHOLE SECTOR LIGHTS UP', 'The relay wakes every unmapped site at once.', COLORS.gold, 5);
  }
  if (isSurveyReady(game.expedition, SURVEY_TARGET)) {
    showBanner(game.log, 'SURVEY READY — RETURN TO MERIDIAN STATION', 'Ten finds, three keystones. Bring the Longlight home.', COLORS.gold, 6);
  }
}

/** One fixed step of play (dt seconds). */
function stepPlay(dt) {
  const { world, ship, scan, input, log, expedition, audio } = game;
  stepLog(log, dt);
  // The recall: at Sol 12 the fleet calls the ship home, finished or not.
  if (currentSol(log) > SOL_LIMIT && expedition.status === 'active') {
    endExpedition(false, `Recalled at Sol ${SOL_LIMIT}: the survey closed with ${expedition.surveyed} discoveries.`);
    return;
  }
  const actions = takePressed(input);
  if (actions.has(ACTION_PAUSE)) {
    game.screen = 'paused';
    setHum(audio, 0);
    return;
  }
  if (actions.has(ACTION_HELP)) game.help = !game.help;
  if (actions.has(ACTION_MUTE)) {
    audio.muted = !audio.muted;
    setMuted(audio, audio.muted);
  }
  if (game.help) return; // help overlay freezes the world

  // Thrust and drift.
  stepShip(ship, input.thrust, dt);
  setHum(audio, ship.thrusting ? 1 : 0);

  // Solar storms: inside one, the tank drains — a route through a storm
  // is a decision, not a shortcut.
  const storm = stormAt(world.storms, ship.x, ship.y);
  if (storm && ship.fuel > 0) {
    ship.fuel = Math.max(0, ship.fuel - STORM_DRAIN * dt);
    game.inStorm = storm;
    if (!game.stormWarned) {
      game.stormWarned = true;
      showBanner(log, 'SOLAR STORM', 'The swirl is burning fuel. Burn clear of it.', COLORS.red, 3);
      playWarning(audio);
    }
  } else {
    game.inStorm = null;
    game.stormWarned = false;
  }

  // The scanner answers.
  stepScan(scan, dt);
  if (actions.has(ACTION_SCAN)) {
    const found = fireScan(scan, ship, world, expedition);
    if (found !== null) {
      playScan(audio);
      if (found.length > 0) {
        announce(`Scan: ${found.length} site${found.length === 1 ? '' : 's'} revealed.`);
      }
    } else if (!scanReady(scan)) {
      announce('Scanner recharging.');
    } else {
      announce('Not enough fuel to scan.');
    }
  }

  // Refuelling: scooping is automatic near a giant; stations sell fuel.
  refuelNear(ship, world, expedition, dt);
  if (actions.has(ACTION_REFUEL)) {
    const near = nearestSite(world, ship.x, ship.y, 170);
    const atStation = near && (near.refuel === 'station' || near.refuel === 'refinery');
    if (atStation) {
      // Docked at a station, the tank can be bought back even from empty:
      // a rescue tow to the place you are already docked at would be silly.
      const result = buyFuel(ship, expedition);
      if (result === 'bought') {
        playClick(audio);
        addEntry(log, `Refuelled at ${near.name}`, '10 CR for 25 fuel. The tank is heavier now.');
      } else if (result === 'full') {
        announce('Tank already full.');
      } else {
        announce('Not enough credits to refuel.');
        playWarning(audio);
      }
    } else if (ship.fuel <= 0) {
      // Stranded: a rescue tows the ship home, or ends the expedition.
      if (expedition.credits >= RESCUE_COST) {
        expedition.credits -= RESCUE_COST;
        ship.x = 300;
        ship.y = 1580;
        ship.vx = 0;
        ship.vy = 0;
        ship.fuel = 40;
        clearRoute(ship);
        addEntry(log, 'Rescue', 'Towed home to Meridian Station. The fleet is not amused.');
        showBanner(log, 'RESCUED — TOWED TO MERIDIAN STATION', `The tow cost ${RESCUE_COST} CR. The tank holds 40 fuel.`, COLORS.red, 4);
        playWarning(audio);
      } else {
        endExpedition(false, 'Stranded out of fuel, without the credits for a rescue.');
      }
      return;
    }
  }

  // Surveying: hold steady near a site.
  if (game.survey) {
    const site = game.survey.site;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d > SURVEY_RANGE + 40) {
      game.survey = null; // drifted away: the survey is lost
      announce('Survey interrupted — drifted out of range.');
    } else {
      game.survey.elapsed += dt;
      if (game.survey.elapsed >= game.survey.seconds) finishSurvey();
    }
  } else if (actions.has(ACTION_SURVEY)) {
    const near = nearestSite(world, ship.x, ship.y, SURVEY_RANGE);
    if (near && near.find && !near.surveyed) {
      startSurvey(near);
      playClick(audio);
    } else if (near && near.surveyed) {
      announce(`${near.name} is already surveyed.`);
    }
  }

  // The nearest site, for the hint line.
  game.nearSite = nearestSite(world, ship.x, ship.y, SURVEY_RANGE + 60);
  game.route = routeInfo(ship);

  // Clicks plot routes: a revealed site under the click becomes the target.
  const click = takeClick(input);
  if (click) {
    ensureAudio(audio);
    resumeAudio(audio);
    const cam = cameraFor(ship, renderer.w, renderer.h);
    const wx = click.x + cam.x;
    const wy = click.y + cam.y;
    const site = nearestSite(world, wx, wy, 46);
    if (site && (site.revealed || site.surveyed)) {
      plotRoute(ship, site);
      playClick(audio);
    } else {
      clearRoute(ship);
    }
  }

  // Low fuel warning, once per dip.
  if (ship.fuel < 20 && ship.fuel > 0 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    playWarning(audio);
    showBanner(log, 'LOW FUEL', 'Find a station, a refinery, or a gas giant to scoop.', COLORS.red, 3);
  }
  if (ship.fuel >= 25) game.lowFuelWarned = false;

  // The way home: survey ready and docked at Meridian Station.
  if (isSurveyReady(expedition, SURVEY_TARGET)) {
    const home = siteById(world, 'meridian');
    if (home && Math.hypot(home.x - ship.x, home.y - ship.y) < 100) {
      endExpedition(true, 'Ten finds, three keystones, and the Longlight home. The survey is complete.');
    }
  }
  // Out of fuel with no way to buy or scoop: the drift itself is the danger.
  // A station in reach with 10 CR for fuel is a way out, not a dead end.
  if (ship.fuel <= 0) {
    const near = nearestSite(world, ship.x, ship.y, 170);
    const canScoop = near && (near.refuel === 'scoop' || (near.refuel === 'bloom' && world.bloomOn));
    const canBuy = near && (near.refuel === 'station' || near.refuel === 'refinery') && expedition.credits >= STATION_REFUEL_COST;
    if (!canScoop && !canBuy && expedition.credits < RESCUE_COST) {
      endExpedition(false, 'Out of fuel, adrift, without the credits for a rescue.');
    }
  }
}

/** Paint one frame for the current screen. */
function draw(time) {
  const { ctx } = renderer;
  if (game.screen === 'title') {
    drawTitle(renderer, game);
    if (game.help) drawHelp(renderer);
    return;
  }
  drawWorld(renderer, game.world, game.ship, game.scan, time);
  if (game.screen === 'play') {
    drawHUD(renderer, game);
    if (game.help) drawHelp(renderer);
  } else if (game.screen === 'paused') {
    drawHUD(renderer, game);
    drawPause(renderer);
    if (game.help) drawHelp(renderer);
  } else if (game.screen === 'end') {
    drawEnd(renderer, game);
  }
}

/** The loop: fixed steps, then one paint. */
let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  if (game.screen === 'play') {
    acc += elapsed;
    while (acc >= STEP) {
      stepPlay(STEP);
      acc -= STEP;
      if (game.screen !== 'play') {
        acc = 0;
        break;
      }
    }
  } else if (game.screen === 'title' || game.screen === 'end') {
    const actions = takePressed(game.input);
    if (actions.has(ACTION_CONFIRM) || actions.has(ACTION_HELP)) {
      if (actions.has(ACTION_HELP)) {
        game.help = !game.help;
      } else {
        ensureAudio(game.audio);
        resumeAudio(game.audio);
        playClick(game.audio);
        if (game.screen === 'end') {
          game = newGame();
          bindInput(game.input, canvas);
        }
        game.screen = 'play';
        game.help = false;
        addEntry(game.log, 'Launch', `Expedition launched from ${HOME_NAME} aboard ${SHIP_NAME}.`);
        announce('Expedition launched.');
      }
    }
    takeClick(game.input);
  } else if (game.screen === 'paused') {
    const actions = takePressed(game.input);
    if (actions.has(ACTION_PAUSE)) game.screen = 'play';
    if (actions.has(ACTION_HELP)) game.help = !game.help;
    takeClick(game.input);
  }
  draw(now / 1000);
  requestAnimationFrame(frame);
}

// Staged screenshots: pose the scene, paint it twice, say ready.
if (shot) {
  stageShot(shot, game);
  let painted = 0;
  const paint = () => {
    draw(performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  requestAnimationFrame(frame);
}
