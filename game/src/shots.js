// shots.js — deterministic screenshot scenes for ?shot=cover|scan|dock|deep.
// Each scene sets the ship, the camera, the wallet and the log to a fixed,
// readable state so the screenshots are real renders of the game code and
// reproducible. Normal play (no ?shot=) never touches these.

import { spawnDeepSpaceSite } from './world.js';
import { createSeededRandom } from './random.js';

function siteById(state, id) {
  if (state.world.base.id === id) return state.world.base;
  return state.world.sites.find((site) => site.id === id);
}

function discoverSite(state, id) {
  const site = siteById(state, id);
  if (site) site.discovered = true;
  return site;
}

function seedLog(state, lines) {
  state.log = [];
  state.elapsed = 0;
  for (const text of lines) {
    state.elapsed += 47;
    state.log.push({ sol: (1 + state.elapsed / 90).toFixed(1), text });
  }
  state.log.reverse();
  state.elapsed = 320;
}

function setWallet(state, ore, relics, credits) {
  state.resources.ore = ore;
  state.resources.relics = relics;
  state.resources.credits = credits;
}

/** The cover: ship mid-chart between two worlds, a scan answering, the log full. */
export function applyCoverScene(state) {
  discoverSite(state, 'emberfall');
  discoverSite(state, 'reef');
  const tideglass = siteById(state, 'tideglass');
  state.ship.x = tideglass.x - 210;
  state.ship.y = tideglass.y + 150;
  state.ship.angle = Math.atan2(tideglass.y - state.ship.y, tideglass.x - state.ship.x);
  state.ship.vx = 46;
  state.ship.vy = -22;
  state.ship.thrusting = true;
  state.shotThrust = true;
  state.ship.fuel = 72;
  state.navTarget = tideglass;
  state.scanPulse = { x: tideglass.x, y: tideglass.y, age: 0.7, max: tideglass.radius + 130 };
  setWallet(state, 24, 2, 86);
  seedLog(state, [
    'Launched from Harborlight. The Reach is quiet.',
    'Scanned Emberfall — basalt plains. +10 ore, +12 CR.',
    'Drifted the Cinder Reef — slow ore for the patient.',
    'Tideglass ahead. Glass seas, something humming.',
  ]);
  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
}

/** The scan: the ship at the Hollow Choir as the ring answers. */
export function applyScanScene(state) {
  discoverSite(state, 'emberfall');
  discoverSite(state, 'tideglass');
  discoverSite(state, 'garden');
  const choir = siteById(state, 'choir');
  state.ship.x = choir.x - 190;
  state.ship.y = choir.y + 150;
  state.ship.angle = Math.atan2(choir.y - state.ship.y, choir.x - state.ship.x);
  state.ship.vx = 20;
  state.ship.vy = -10;
  state.ship.thrusting = true;
  state.shotThrust = true;
  state.ship.fuel = 58;
  state.navTarget = choir;
  state.scanPulse = { x: choir.x, y: choir.y, age: 0.35, max: choir.radius + 130 };
  setWallet(state, 31, 2, 104);
  seedLog(state, [
    'Scanned Tideglass — a drowned beacon. +1 relic.',
    'Pale Garden charted. Ice ore shines like light.',
    'Hollow Choir in range. Arches older than any chart.',
  ]);
  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
}

/** The dock: berthed at Harborlight with the upgrade panel open. */
export function applyDockScene(state) {
  discoverSite(state, 'emberfall');
  discoverSite(state, 'tideglass');
  discoverSite(state, 'garden');
  discoverSite(state, 'reef');
  const base = state.world.base;
  state.ship.x = base.x + 120;
  state.ship.y = base.y + 40;
  state.ship.angle = Math.PI;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.fuel = 100;
  state.ship.docked = true;
  state.docked = true;
  state.navTarget = null;
  setWallet(state, 42, 3, 132);
  seedLog(state, [
    'Scanned Emberfall — basalt plains. +10 ore, +12 CR.',
    'Tideglass charted. A drowned beacon — a relic, intact.',
    'Pale Garden charted. Ice ore shines like light.',
    'Docked at Harborlight. Fuel full, hull warm.',
  ]);
  state.camera.x = base.x + 420;
  state.camera.y = base.y - 100;
  state.camera.lockX = base.x + 420;
  state.camera.lockY = base.y - 100;
}

/** Deep space: chart complete, one endless site ahead, the Reach behind.
 * The camera sits close: the deep planet fills the right of the frame
 * and the ship rides its edge, a different composition from the cover. */
export function applyDeepScene(state) {
  for (const site of state.world.sites) site.discovered = true;
  state.mode = 'deep';
  // The scene's log is stamped at SOL 4.6, so spawn the signal on that
  // clock: it reads "fades in 6 SOL" in both the log and the chart list.
  const solNow = 1 + 320 / 90;
  const deep = spawnDeepSpaceSite(state.world, createSeededRandom(state.seed + 202), solNow);
  // The deep shot shows the textured planet: stage this one as a planet.
  deep.kind = 'planet';
  state.ship.x = deep.x - (deep.radius + 70);
  state.ship.y = deep.y + deep.radius * 0.35;
  state.ship.angle = Math.atan2(deep.y - state.ship.y, deep.x - state.ship.x);
  state.ship.vx = 60;
  state.ship.vy = -18;
  state.ship.thrusting = true;
  state.shotThrust = true;
  state.ship.fuel = 81;
  state.navTarget = deep;
  setWallet(state, 58, 5, 214);
  seedLog(state, [
    'Star chart complete — all six sites charted.',
    'Entered deep space. The map ends; the voyage goes on.',
    `New signal: ${deep.name} — fades in 6 SOL.`,
  ]);
  // Frame the planet big on the right, the ship at its edge on the left.
  const lockX = deep.x - deep.radius * 0.45;
  const lockY = deep.y + deep.radius * 0.1;
  state.camera.x = lockX;
  state.camera.y = lockY;
  state.camera.lockX = lockX;
  state.camera.lockY = lockY;
}

/** Apply a named scene, if one was requested in the URL. */
export function applyShotScene(state, name) {
  const scenes = {
    cover: applyCoverScene,
    scan: applyScanScene,
    dock: applyDockScene,
    deep: applyDeepScene,
  };
  const scene = scenes[name];
  if (scene) scene(state);
  return Boolean(scene);
}
