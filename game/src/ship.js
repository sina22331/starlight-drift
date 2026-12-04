// ship.js — the survey ship: thrust, steering, drift, fuel and the gentle
// rescue. There is no game over here: when the tank runs dry the ship
// drifts, and Harborlight sends a tug to tow it home.

import { distanceBetween } from './world.js';

export const SHIP_THRUST_BASE = 150;
export const SHIP_DRAG = 0.10;
export const SHIP_MAX_SPEED = 300;
export const FUEL_BURN_PER_SECOND = 4.5;
export const RESCUE_TOW_SPEED = 260;

/** A fresh ship, parked beside Harborlight Station. */
export function createShip(world) {
  return {
    x: world.base.x + 150,
    y: world.base.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: 100,
    maxFuel: 100,
    thrusting: false,
    docked: false,
    rescuing: false,
    rescuePhase: 0,
  };
}

/** Thrust power for the ship's engine level (1–3). */
export function thrustPower(engineLevel) {
  return SHIP_THRUST_BASE * (1 + 0.35 * (engineLevel - 1));
}

/** Fuel capacity for the ship's tank level (1–3). */
export function tankCapacity(tankLevel) {
  return 100 + 50 * (tankLevel - 1);
}

/**
 * Step the ship one frame. input is { thrust, left, right, brake }.
 * Returns a small event object: { ranDry, arrivedHome } for the log.
 */
export function updateShip(ship, input, dt, world, upgrades) {
  const events = { ranDry: false, arrivedHome: false };
  if (ship.rescuing) {
    updateRescueTow(ship, dt, world);
    if (distanceBetween(ship.x, ship.y, world.base.x, world.base.y) < 190) {
      ship.rescuing = false;
      ship.vx = 0;
      ship.vy = 0;
      ship.fuel = Math.max(ship.fuel, 30);
      events.arrivedHome = true;
    }
    return events;
  }
  if (ship.docked) {
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = Math.min(ship.maxFuel, ship.fuel + 22 * dt);
    return events;
  }

  if (input.left) ship.angle -= 2.6 * dt;
  if (input.right) ship.angle += 2.6 * dt;

  ship.thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    const power = thrustPower(upgrades.engine);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN_PER_SECOND * dt);
    ship.thrusting = true;
    if (ship.fuel <= 0) events.ranDry = true;
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }

  // Gentle drag keeps the drift slow and dreamy, never dead still.
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world edge in chart mode: the Reach ends, the ship turns around.
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.x > world.width - margin) { ship.x = world.width - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y > world.height - margin) { ship.y = world.height - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Out of fuel and barely moving: Harborlight sends the tug.
  // The tug is called a touch early (0.5 fuel) so a ship that is
  // already drifting on fumes does not have to crawl to a dead stop.
  if (ship.fuel <= 0.5 && speed < 12) {
    ship.rescuing = true;
    ship.rescuePhase = 0;
  }
  return events;
}

/** Steer the ship toward the base during a rescue tow. */
export function updateRescueTow(ship, dt, world) {
  ship.rescuePhase += dt;
  const dx = world.base.x - ship.x;
  const dy = world.base.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const pull = Math.min(RESCUE_TOW_SPEED, dist / Math.max(dt, 0.001));
  ship.vx = (dx / dist) * pull * 0.55;
  ship.vy = (dy / dist) * pull * 0.55;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.angle = Math.atan2(dy, dx);
}

/** True when the ship is close enough to Harborlight to dock. */
export function isNearBase(ship, world) {
  return distanceBetween(ship.x, ship.y, world.base.x, world.base.y) < world.base.radius + 130;
}
