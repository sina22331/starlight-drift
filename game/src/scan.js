// scan.js — scanning, discovery and mining. A scan answers: when a site
// is in range the ship learns its name, its story and its reward, and the
// discovery changes the next move — the log, the chart and the wallet all
// move at once. Asteroid ore is gathered by drifting through the reef.

import { distanceBetween, nearestSite } from './world.js';

export const SCAN_RANGE_BASE = 240;

/** Scan range for the ship's scanner level (1–3). */
export function scanRange(scannerLevel) {
  return SCAN_RANGE_BASE + 140 * (scannerLevel - 1);
}

/** The nearest undiscovered site inside scan range, or null. */
export function findScannableSite(state) {
  const { site, distance } = nearestSite(state.world, state.ship.x, state.ship.y);
  if (!site || site.kind === 'base' || site.discovered) return null;
  if (distance > scanRange(state.upgrades.scanner)) return null;
  return site;
}

/**
 * Run one scan. Returns { site } on a discovery, { tooFar } when nothing
 * is in range, or { already } when the nearest site is charted already.
 * The caller applies rewards, the log and the sound.
 */
export function tryScan(state) {
  const { site, distance } = nearestSite(state.world, state.ship.x, state.ship.y);
  if (!site || site.kind === 'base') return { tooFar: true };
  if (site.discovered) return { already: true, site };
  if (distance > scanRange(state.upgrades.scanner)) return { tooFar: true, site, distance };
  site.discovered = true;
  state.stats.scans += 1;
  state.scanPulse = { x: site.x, y: site.y, age: 0, max: site.radius + 130 };
  spawnDiscoveryBurst(state, site);
  return { site };
}

/** Apply a discovered site's reward to the wallet. */
export function applyDiscoveryReward(state, site) {
  const reward = site.reward || {};
  state.resources.ore += reward.ore || 0;
  state.resources.relics += reward.relics || 0;
  state.resources.credits += reward.credits || 0;
}

/** Burst of soft particles that marks where a discovery landed. */
export function spawnDiscoveryBurst(state, site) {
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2 + state.worldRand() * 0.3;
    const speed = 30 + state.worldRand() * 90;
    state.particles.push({
      x: site.x, y: site.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      age: 0, life: 1.1 + state.worldRand() * 0.7,
      size: 1.5 + state.worldRand() * 2.5,
      color: site.accent,
    });
  }
}

/**
 * Drift through the Cinder Reef: touching an unmined rock gathers ore.
 * Returns the ore gained this frame (0 when nothing was touched).
 */
export function collectReefOre(state) {
  if (state.ship.docked || state.ship.rescuing) return 0;
  let gained = 0;
  for (const rock of state.world.asteroids) {
    if (rock.mined) continue;
    const d = distanceBetween(state.ship.x, state.ship.y, rock.x, rock.y);
    if (d < rock.radius + 26) {
      rock.mined = true;
      gained += 2;
      state.particles.push({
        x: rock.x, y: rock.y, vx: 0, vy: -14, age: 0, life: 1.4,
        size: 3, color: '#ffd28a',
      });
    }
  }
  if (gained > 0) {
    state.resources.ore += gained;
    state.stats.oreMined += gained;
  }
  return gained;
}

/** How many charted (non-deep, non-base) sites have been discovered. */
export function chartedCount(state) {
  return state.world.sites.filter((s) => !s.deep && s.discovered).length;
}

/** True once every charted site has been discovered. */
export function isChartComplete(state) {
  return state.world.sites.filter((s) => !s.deep).every((s) => s.discovered);
}
