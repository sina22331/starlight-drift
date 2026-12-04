// render.js — everything the eye sees, drawn procedurally on one canvas:
// drifting nebulae, twinkling parallax stars, banded planets with
// atmosphere glow, ruin arches, the home station, the survey ship with its
// engine flame and drift trail, scan pulses, and the navigation beacon.
// No images: every place is painted in code, in one visual voice.

import { distanceBetween } from './world.js';

/** A camera that follows the ship smoothly, zoomed to the window. */
export function createCamera() {
  return { x: 0, y: 0, zoom: 1, targetX: 0, targetY: 0, lockX: null, lockY: null };
}

export function updateCamera(camera, ship, canvas, dt) {
  const zoom = Math.max(0.62, Math.min(1.05, Math.min(canvas.width / 1500, canvas.height / 950)));
  camera.zoom = zoom;
  // A locked camera (screenshot scenes) stays put instead of following.
  camera.targetX = camera.lockX ?? ship.x;
  camera.targetY = camera.lockY ?? ship.y;
  const ease = 1 - Math.exp(-4 * dt);
  camera.x += (camera.targetX - camera.x) * ease;
  camera.y += (camera.targetY - camera.y) * ease;
}

/** Draw the whole scene for one frame. */
export function renderGame(ctx, state, camera, nowSeconds) {
  const canvas = ctx.canvas;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawNebulae(ctx, state.world, nowSeconds);
  drawBackgroundStars(ctx, state.world, camera, nowSeconds);
  drawScanRangeRing(ctx, state);
  for (const site of state.world.sites) drawSite(ctx, site, nowSeconds);
  drawBaseStation(ctx, state.world.base, nowSeconds);
  drawAsteroids(ctx, state.world);
  drawNavigationBeacon(ctx, state);
  drawShipTrail(ctx, state);
  drawShip(ctx, state.ship, nowSeconds);
  drawRescueTug(ctx, state, nowSeconds);
  drawScanPulse(ctx, state);
  drawParticles(ctx, state);
  drawFloatingLabels(ctx, state, nowSeconds);
  ctx.restore();

  drawOffscreenIndicators(ctx, state, camera, w, h);
}

/** Soft layered nebula clouds, drifting almost imperceptibly. */
export function drawNebulae(ctx, world, nowSeconds) {
  for (const nebula of world.nebulae) {
    const drift = Math.sin(nowSeconds * 0.02 + nebula.x * 0.001) * 14;
    const gradient = ctx.createRadialGradient(
      nebula.x + drift, nebula.y, 0,
      nebula.x + drift, nebula.y, nebula.radius,
    );
    gradient.addColorStop(0, hexWithAlpha(nebula.hue, nebula.alpha));
    gradient.addColorStop(1, hexWithAlpha(nebula.hue, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(nebula.x + drift, nebula.y, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBackgroundStars(ctx, world, camera, nowSeconds) {
  for (const star of world.stars) {
    const px = star.x * star.layer + camera.x * (1 - star.layer);
    const py = star.y * star.layer + camera.y * (1 - star.layer);
    const twinkle = 0.55 + 0.45 * Math.sin(nowSeconds * star.twinkle + star.phase);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(px, py, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The faint ring that shows how far the scanner reaches right now. */
export function drawScanRangeRing(ctx, state) {
  const range = state.scanRange;
  ctx.save();
  ctx.strokeStyle = 'rgba(127, 227, 208, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.arc(state.ship.x, state.ship.y, range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** One site: a planet, a ruin ring, a derelict station or a rock field. */
export function drawSite(ctx, site, nowSeconds) {
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(site.x, site.y, site.radius * 0.7, site.x, site.y, site.radius * 1.7);
  glow.addColorStop(0, hexWithAlpha(site.color, 0.30));
  glow.addColorStop(1, hexWithAlpha(site.color, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'planet') drawPlanetBody(ctx, site, nowSeconds);
  else if (site.kind === 'ruin') drawRuinRing(ctx, site, nowSeconds);
  else if (site.kind === 'station') drawDerelictStation(ctx, site, nowSeconds);
  else drawRockField(ctx, site, nowSeconds);

  drawSiteLabel(ctx, site);
}

/** A banded planet: gradient body, slow bands, craters, terminator shade. */
export function drawPlanetBody(ctx, site, nowSeconds) {
  const body = ctx.createRadialGradient(
    site.x - site.radius * 0.35, site.y - site.radius * 0.4, site.radius * 0.1,
    site.x, site.y, site.radius,
  );
  body.addColorStop(0, lighten(site.color, 0.55));
  body.addColorStop(0.55, site.color);
  body.addColorStop(1, darken(site.color, 0.45));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.fill();

  // Slow horizontal bands, clipped to the disc. Deep-space worlds
  // read bolder, so they stand apart from the charted six.
  ctx.save();
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = site.deep ? 0.32 : 0.22;
  ctx.fillStyle = site.accent;
  for (let i = 0; i < 4; i++) {
    const bandY = site.y - site.radius * 0.6 + i * site.radius * 0.38;
    const wobble = Math.sin(nowSeconds * 0.12 + site.seedOffset * 9 + i) * 4;
    ctx.beginPath();
    ctx.ellipse(site.x, bandY + wobble, site.radius * 1.05, site.radius * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Craters: deep worlds carry more of them, bigger and darker.
  ctx.globalAlpha = site.deep ? 0.32 : 0.20;
  ctx.fillStyle = '#000000';
  const craterCount = site.deep ? 11 : 5;
  for (let i = 0; i < craterCount; i++) {
    const a = site.seedOffset * 12 + i * 1.7;
    const cx = site.x + Math.cos(a) * site.radius * 0.45;
    const cy = site.y + Math.sin(a * 1.3) * site.radius * 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy, site.radius * (site.deep && i % 3 === 0 ? 0.13 : 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
  // Deep worlds also get a pale highlight crater, for a second tone.
  if (site.deep) {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = site.accent;
    for (let i = 0; i < 3; i++) {
      const a = site.seedOffset * 7 + i * 2.4 + 0.8;
      const cx = site.x + Math.cos(a) * site.radius * 0.55;
      const cy = site.y + Math.sin(a * 1.1) * site.radius * 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, site.radius * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side.
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#02040a';
  ctx.beginPath();
  ctx.arc(site.x + site.radius * 0.45, site.y + site.radius * 0.3, site.radius * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thin bright rim on the sun side.
  ctx.strokeStyle = hexWithAlpha(site.accent, 0.65);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, Math.PI * 0.9, Math.PI * 1.7);
  ctx.stroke();

  // A ring for the ice world and the ember world, for silhouette variety.
  // Every deep-space planet gets one too, wider and brighter, so the
  // endless frontier never looks like a flat recolour.
  if (site.id === 'garden' || site.id === 'emberfall' || site.deep) {
    ctx.save();
    ctx.translate(site.x, site.y);
    ctx.rotate(site.deep ? -0.35 : -0.42);
    ctx.strokeStyle = hexWithAlpha(site.accent, site.deep ? 0.5 : 0.35);
    ctx.lineWidth = site.deep ? 6 : 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, site.radius * 1.55, site.radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (site.deep) {
      ctx.strokeStyle = hexWithAlpha(site.accent, 0.22);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, site.radius * 1.8, site.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A ring of silent arches: the Hollow Choir ruin. */
export function drawRuinRing(ctx, site, nowSeconds) {
  ctx.save();
  ctx.translate(site.x, site.y);
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + site.seedOffset;
    const ax = Math.cos(angle) * site.radius * 0.8;
    const ay = Math.sin(angle) * site.radius * 0.8;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle + Math.PI / 2);
    ctx.strokeStyle = hexWithAlpha(site.accent, 0.85);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 16, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }
  // The slow heart-light at the centre.
  const pulse = 0.5 + 0.5 * Math.sin(nowSeconds * 0.8 + site.seedOffset * 5);
  const heart = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
  heart.addColorStop(0, hexWithAlpha(site.accent, 0.35 + 0.4 * pulse));
  heart.addColorStop(1, hexWithAlpha(site.accent, 0));
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The Long Relay: a derelict station with a dish aimed at nothing. */
export function drawDerelictStation(ctx, site, nowSeconds) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(Math.sin(nowSeconds * 0.1 + site.seedOffset * 4) * 0.08);
  ctx.fillStyle = '#8a7a5c';
  ctx.fillRect(-34, -8, 68, 16);
  ctx.fillStyle = '#6a5c44';
  ctx.fillRect(-10, -26, 20, 52);
  ctx.strokeStyle = hexWithAlpha(site.accent, 0.8);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(34, -14, 16, -0.6, Math.PI * 0.9);
  ctx.stroke();
  ctx.fillStyle = hexWithAlpha('#ffd98a', 0.7);
  ctx.beginPath();
  ctx.arc(-34, 0, 3, 0, Math.PI * 2);
  ctx.arc(34, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The Cinder Reef: a loose tumble of warm rocks. */
export function drawRockField(ctx, site) {
  ctx.save();
  ctx.strokeStyle = hexWithAlpha(site.accent, 0.30);
  ctx.setLineDash([4, 9]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Harborlight Station: a warm ring with spokes, the one safe light. */
export function drawBaseStation(ctx, base, nowSeconds) {
  const glow = ctx.createRadialGradient(base.x, base.y, 10, base.x, base.y, base.radius * 2.1);
  glow.addColorStop(0, 'rgba(255, 217, 138, 0.30)');
  glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(base.x, base.y, base.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.rotate(nowSeconds * 0.05);
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, base.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * base.radius * 0.62, Math.sin(a) * base.radius * 0.62);
    ctx.lineTo(Math.cos(a) * base.radius, Math.sin(a) * base.radius);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#fff3c8';
  ctx.beginPath();
  ctx.arc(base.x, base.y, 10, 0, Math.PI * 2);
  ctx.fill();
  drawSiteLabel(ctx, base);
}

/** Mineable reef rocks; mined ones shrink to dim embers. */
export function drawAsteroids(ctx, world) {
  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.phase);
    ctx.fillStyle = rock.mined ? 'rgba(120, 80, 50, 0.45)' : '#9a6a42';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = rock.radius * (0.75 + 0.25 * Math.sin(i * 2.3 + rock.phase));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    if (!rock.mined) {
      ctx.fillStyle = 'rgba(255, 210, 138, 0.85)';
      ctx.beginPath();
      ctx.arc(rock.radius * 0.25, -rock.radius * 0.2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** The dotted line and marker to the navigation target. */
export function drawNavigationBeacon(ctx, state) {
  const target = state.navTarget;
  if (!target) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  const r = target.radius + 14;
  ctx.beginPath();
  ctx.arc(target.x, target.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The ship's fading drift trail. */
export function drawShipTrail(ctx, state) {
  const trail = state.trail;
  if (!trail || trail.length < 2) return;
  ctx.save();
  for (let i = 1; i < trail.length; i++) {
    const a = i / trail.length;
    ctx.strokeStyle = `rgba(127, 227, 208, ${0.45 * a})`;
    ctx.lineWidth = 1 + 2.5 * a;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

/** The survey ship: a small dart with a lit canopy and a visible flame. */
export function drawShip(ctx, ship, nowSeconds) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.35, 1.35);
  // Engine flame, flickering while thrusting.
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(nowSeconds * 42) * 4 + Math.random() * 3;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker - 14, 0);
    flame.addColorStop(0, 'rgba(255, 220, 140, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 80, 0.7)');
    flame.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flicker - 12, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull.
  const hull = ctx.createLinearGradient(-14, 0, 18, 0);
  hull.addColorStop(0, '#7d90b8');
  hull.addColorStop(0.6, '#dfeaff');
  hull.addColorStop(1, '#9fb4dd');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -9);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 9);
  ctx.closePath();
  ctx.fill();
  // Canopy.
  ctx.fillStyle = '#2fa8a0';
  ctx.beginPath();
  ctx.ellipse(7, 0, 5.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rescue beacon blinks while the tug is coming.
  if (ship.rescuing) {
    ctx.fillStyle = `rgba(255, 157, 177, ${0.5 + 0.5 * Math.sin(nowSeconds * 6)})`;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The rescue tug: a dotted tow line back to Harborlight. */
export function drawRescueTug(ctx, state, nowSeconds) {
  const ship = state.ship;
  if (!ship.rescuing) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 217, 138, ${0.5 + 0.3 * Math.sin(nowSeconds * 5)})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(state.world.base.x, state.world.base.y);
  ctx.stroke();
  ctx.restore();
}

/** The expanding ring that answers a scan. */
export function drawScanPulse(ctx, state) {
  const pulse = state.scanPulse;
  if (!pulse) return;
  const progress = pulse.age / 1.4;
  if (progress >= 1) return;
  ctx.save();
  ctx.strokeStyle = `rgba(127, 227, 208, ${0.85 * (1 - progress)})`;
  ctx.lineWidth = 3 * (1 - progress) + 1;
  ctx.beginPath();
  ctx.arc(pulse.x, pulse.y, 12 + progress * pulse.max, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Discovery burst particles and drifting motes. */
export function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const life = 1 - p.age / p.life;
    if (life <= 0) continue;
    ctx.globalAlpha = Math.max(0, life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Floating "+12 CREDITS" style labels where things happen. */
export function drawFloatingLabels(ctx, state, nowSeconds) {
  void nowSeconds;
  for (const label of state.floaters) {
    const progress = label.age / label.life;
    if (progress >= 1) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = label.color;
    ctx.textAlign = 'center';
    ctx.fillText(label.text, label.x, label.y - progress * 34);
    ctx.restore();
  }
}

/** A site's name, with a small marker when it is still undiscovered. */
export function drawSiteLabel(ctx, site) {
  ctx.save();
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(223, 234, 255, 0.92)';
  ctx.fillText(site.name.toUpperCase(), site.x, site.y + site.radius + 22);
  if (!site.discovered && site.kind !== 'base') {
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255, 217, 138, 0.9)';
    ctx.fillText('? UNSCANNED', site.x, site.y + site.radius + 38);
  } else if (site.discovered && site.kind !== 'base') {
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(127, 227, 208, 0.9)';
    ctx.fillText('✓ CHARTED', site.x, site.y + site.radius + 38);
  }
  ctx.restore();
}

/** Edge arrows pointing at off-screen sites, with distance. */
export function drawOffscreenIndicators(ctx, state, camera, width, height) {
  const viewHalfW = width / 2 / camera.zoom;
  const viewHalfH = height / 2 / camera.zoom;
  // The DOM HUD owns these rectangles: never paint an arrow over it.
  const hudRects = [
    { x: 0, y: 0, w: width, h: 84 }, // top resource bar
    { x: 0, y: 84, w: 262, h: 330 }, // star-chart panel
    { x: 0, y: height - 170, w: 470, h: 170 }, // discovery log
    { x: width - 340, y: height - 170, w: 340, h: 170 }, // controls
  ];
  const insideHud = (x, y) => hudRects.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  ctx.save();
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const site of [state.world.base, ...state.world.sites]) {
    const dx = site.x - camera.x;
    const dy = site.y - camera.y;
    if (Math.abs(dx) < viewHalfW - 40 && Math.abs(dy) < viewHalfH - 40) continue;
    const edgeX = width / 2 + Math.max(-width / 2 + 46, Math.min(width / 2 - 46, dx * camera.zoom));
    const edgeY = height / 2 + Math.max(-height / 2 + 46, Math.min(height / 2 - 46, dy * camera.zoom));
    if (insideHud(edgeX, edgeY)) continue;
    const angle = Math.atan2(dy, dx);
    const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
    ctx.save();
    ctx.translate(edgeX, edgeY);
    ctx.rotate(angle);
    ctx.fillStyle = site.discovered || site.kind === 'base' ? 'rgba(127, 227, 208, 0.9)' : 'rgba(255, 217, 138, 0.95)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const labelX = Math.max(84, Math.min(width - 84, edgeX));
    const labelY = Math.max(34, Math.min(height - 16, edgeY + 24));
    ctx.fillStyle = 'rgba(223, 234, 255, 0.9)';
    ctx.fillText(`${site.name} · ${dist}`, labelX, labelY);
  }
  ctx.restore();
}

/** Hex colour with an alpha channel, e.g. #2fa8a0 + 0.3. */
export function hexWithAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lighten(hex, amount) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (v) => Math.round(v + (255 - v) * amount);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function darken(hex, amount) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const mix = (v) => Math.round(v * (1 - amount));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}
