// Starlight Survey — the expedition log and the mission clock. The log is
// what the survey leaves behind: every discovery, in order, with the time
// it was found. Banners are the big moments: a discovery landing, a warning,
// the end of the expedition.

import { SOL_SECONDS } from './config.js';

/** A fresh log: empty, no banner up, the clock at the start of Sol 1. */
export function createLog() {
  return {
    entries: [], // {sol, title, text} newest last
    banner: null, // {title, sub, color, until} while one is showing
    time: 0, // real seconds since launch
  };
}

/** The current sol (1-based) from the log's clock. */
export function currentSol(log) {
  return 1 + Math.floor(log.time / SOL_SECONDS);
}

/** Seconds into the current sol, for the clock readout. */
export function solClock(log) {
  const into = log.time % SOL_SECONDS;
  const mins = Math.floor(into / 60);
  const secs = Math.floor(into % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Advance the clock one step (dt seconds). */
export function stepLog(log, dt) {
  log.time += dt;
  if (log.banner && log.time >= log.banner.until) log.banner = null;
}

/** Add a discovery to the log. */
export function addEntry(log, title, text) {
  log.entries.push({ sol: currentSol(log), title, text });
  if (log.entries.length > 40) log.entries.shift();
}

/** Raise a banner over the view for `seconds` (a discovery landing, a warning). */
export function showBanner(log, title, sub, color, seconds) {
  log.banner = { title, sub: sub || '', color: color || '#ffd76a', until: log.time + (seconds || 4) };
}

/** The last n log entries, newest first, for the HUD panel. */
export function recentEntries(log, n) {
  return log.entries.slice(-n).reverse();
}
