// main.js — Starlight Drift bootstrap and game loop. Builds the world,
// owns the game state, steps physics / scanning / mining each frame, and
// wires the HUD buttons. The ship, the chart and the log live here; the
// painting lives in render.js, the sounds in audio.js.

import { generateStarChart, nearestSite, spawnDeepSpaceSite } from './world.js';
import { createSeededRandom } from './random.js';
import { createShip, isNearBase, tankCapacity, updateShip } from './ship.js';
import {
  applyDiscoveryReward,
  chartedCount,
  collectReefOre,
  findScannableSite,
  isChartComplete,
  scanRange,
  tryScan,
} from './scan.js';
import { createCamera, renderGame, updateCamera } from './render.js';
import {
  addLogEntry,
  createUi,
  hideDockPanel,
  refreshUpgradePanel,
  renderChartList,
  renderHud,
  sellAllOre,
  showDockPanel,
  showToast,
  tryBuyUpgrade,
} from './ui.js';
import { bindInput, createInput } from './input.js';
import {
  isMusicOn,
  playDiscoveryChime,
  playUiBlip,
  startAmbientMusic,
  toggleMusic,
} from './audio.js';
import { applyShotScene } from './shots.js';

const params = new URLSearchParams(window.location.search);
const SEED = Number(params.get('seed') || 7);
const SHOT = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

/** The whole game state in one object. */
function createGameState() {
  const world = generateStarChart(SEED);
  const state = {
    seed: SEED,
    mode: 'chart',
    world,
    worldRand: createSeededRandom(SEED + 101),
    deepRand: createSeededRandom(SEED + 202),
    ship: createShip(world),
    resources: { ore: 0, relics: 0, credits: 0 },
    upgrades: { engine: 1, tank: 1, scanner: 1 },
    log: [],
    particles: [],
    floaters: [],
    trail: [],
    scanPulse: null,
    navTarget: null,
    nearBase: false,
    docked: false,
    elapsed: 0,
    chartAnnounced: false,
    deepAnnounced: false,
    stats: { scans: 0, oreMined: 0, distance: 0 },
    scanRange: scanRange(1),
    camera: createCamera(),
  };
  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
  return state;
}

const state = createGameState();
const ui = createUi();
const input = createInput();

addLogEntry(ui, state, 'Launched from Harborlight Station. The Reach is quiet tonight.');

// --- actions ---------------------------------------------------------------

/** Run one scan: discover, reward, log, toast and chime — or explain why not. */
function doScan() {
  if (state.ship.docked || state.ship.rescuing) return;
  const result = tryScan(state);
  if (result.site && !result.tooFar && !result.already) {
    const site = result.site;
    applyDiscoveryReward(state, site);
    const reward = site.reward || {};
    const bits = [];
    if (reward.ore) bits.push(`+${reward.ore} ore`);
    if (reward.relics) bits.push(`+${reward.relics} relic`);
    if (reward.credits) bits.push(`+${reward.credits} credits`);
    addLogEntry(ui, state, `Scanned ${site.name} — ${site.short || site.blurb} (${bits.join(', ')})`);
    showToast(ui, `${site.name} charted`, bits.join(' · '));
    state.floaters.push({
      x: site.x, y: site.y - site.radius - 10, age: 0, life: 2.2,
      text: bits.join('  '), color: '#ffd98a',
    });
    playDiscoveryChime();
    if (isChartComplete(state) && !state.chartAnnounced) {
      state.chartAnnounced = true;
      setTimeout(() => {
        addLogEntry(ui, state, 'Star chart complete — all six sites charted. Deep space is open.');
        showToast(ui, 'Star chart complete', 'Deep space is open — fly on, further out.');
      }, 1600);
    }
  } else if (result.already) {
    addLogEntry(ui, state, `${result.site.name} is already charted. The next unknown is further out.`);
  } else {
    const hint = result.site
      ? `${result.site.name} is out of scan range — fly closer.`
      : 'Nothing to scan here. Follow the gold arrows to the next site.';
    addLogEntry(ui, state, hint);
  }
  renderChartList(ui, state);
}

/** Dock at Harborlight: refuel, open the upgrade panel. */
function doDock() {
  if (!state.nearBase || state.ship.docked || state.ship.rescuing) return;
  state.ship.docked = true;
  state.docked = true;
  state.ship.vx = 0;
  state.ship.vy = 0;
  showDockPanel(ui, state);
  addLogEntry(ui, state, 'Docked at Harborlight Station. Fuel topped up, hull warm.');
  playUiBlip();
}

/** Leave the dock and fly on. */
function doUndock() {
  state.ship.docked = false;
  state.docked = false;
  state.ship.x = state.world.base.x + 150;
  state.ship.y = state.world.base.y + 60;
  state.ship.angle = -Math.PI / 2;
  hideDockPanel(ui);
  addLogEntry(ui, state, 'Launched from Harborlight Station. The Reach is quiet tonight.');
  playUiBlip();
}

/** Enter endless deep space once the chart is complete. */
function enterDeepSpace() {
  if (!isChartComplete(state) || state.mode === 'deep') return;
  state.mode = 'deep';
  const site = spawnDeepSpaceSite(state.world, state.deepRand, currentSol());
  state.navTarget = site;
  addLogEntry(ui, state, `Entered deep space. New signal: ${site.name} — fades in 6 SOL.`);
  showToast(ui, 'Deep space', `New signal: ${site.name} — fades in 6 SOL.`);
  renderChartList(ui, state);
  playUiBlip();
}

/** The current in-game SOL, the clock deep-space signals run on. */
function currentSol() {
  return 1 + state.elapsed / 90;
}

/**
 * The rescue tug is not free: it costs 15 credits, or half the ore
 * when the wallet is short. Charged once, the moment the tug is called.
 */
function applyTowFee() {
  const res = state.resources;
  if (res.credits >= 15) {
    res.credits -= 15;
    addLogEntry(ui, state, 'Fuel dry — tug is coming. Tow fee: 15 credits.');
  } else if (res.ore > 0) {
    const taken = Math.max(1, Math.ceil(res.ore / 2));
    res.ore -= taken;
    addLogEntry(ui, state, `Fuel dry — tug is coming. Short on credits, it takes ${taken} ore instead.`);
  } else {
    addLogEntry(ui, state, 'Fuel dry — tug is coming. Hold is empty; this tow is on the house.');
  }
}

/** Buy one upgrade level, if the wallet covers it. */
function buyUpgrade(kind) {
  if (!tryBuyUpgrade(state, kind)) return;
  state.scanRange = scanRange(state.upgrades.scanner);
  const names = { engine: 'Engine', tank: 'Fuel tank', scanner: 'Scanner' };
  addLogEntry(ui, state, `${names[kind]} upgraded to Mk ${state.upgrades[kind]}. The ship feels lighter already.`);
  refreshUpgradePanel(ui, state);
  playUiBlip();
}

// --- input wiring ----------------------------------------------------------

bindInput(input, canvas, {
  onFirstGesture: () => startAmbientMusic(),
  onScan: () => doScan(),
  onToggleMusic: () => {
    const on = toggleMusic();
    ui.musicBtn.textContent = on ? '♪ MUSIC ON' : '♪ MUSIC OFF';
  },
  onNavigate: (screenX, screenY) => {
    // Clicking a site (or its chart-list row) sets the nav beacon to it.
    const worldX = state.camera.x + (screenX * (canvas.width / window.innerWidth) - canvas.width / 2) / state.camera.zoom;
    const worldY = state.camera.y + (screenY * (canvas.height / window.innerHeight) - canvas.height / 2) / state.camera.zoom;
    const { site, distance } = nearestSite(state.world, worldX, worldY);
    if (site && distance < site.radius + 60) {
      state.navTarget = site;
      addLogEntry(ui, state, `Nav set: ${site.name}. Follow the dotted line.`);
      renderChartList(ui, state);
    } else {
      state.navTarget = null;
      renderChartList(ui, state);
    }
  },
});

ui.scanBtn.addEventListener('click', () => { startAmbientMusic(); doScan(); });
ui.dockBtn.addEventListener('click', () => { startAmbientMusic(); doDock(); });
ui.undockBtn.addEventListener('click', doUndock);
ui.deepBtn.addEventListener('click', enterDeepSpace);
ui.buyEngine.addEventListener('click', () => buyUpgrade('engine'));
ui.buyTank.addEventListener('click', () => buyUpgrade('tank'));
ui.buyScanner.addEventListener('click', () => buyUpgrade('scanner'));
ui.sellBtn.addEventListener('click', () => {
  const gained = sellAllOre(state);
  addLogEntry(ui, state, `Sold ore at Harborlight for +${gained} credits.`);
  refreshUpgradePanel(ui, state);
  playUiBlip();
});
ui.musicBtn.addEventListener('click', () => {
  startAmbientMusic();
  const on = toggleMusic();
  ui.musicBtn.textContent = on ? '♪ MUSIC ON' : '♪ MUSIC OFF';
});
ui.chartList.addEventListener('click', (event) => {
  const row = event.target.closest('li[data-site]');
  if (!row) return;
  const site = row.dataset.site === 'harborlight'
    ? state.world.base
    : state.world.sites.find((s) => s.id === row.dataset.site);
  if (!site) return;
  state.navTarget = site;
  addLogEntry(ui, state, `Nav set: ${site.name}. Follow the dotted line.`);
  renderChartList(ui, state);
});

// --- screenshot scenes -----------------------------------------------------
// A ?shot= scene is applied once, after the world exists, before the loop.
if (SHOT) {
  applyShotScene(state, SHOT);
  // Screenshot scenes show their own log: rebuild the DOM log from state.
  ui.logList.innerHTML = state.log
    .map((entry, i) => `<li class="${i === 0 ? 'fresh' : 'old'}"><span class="sol">SOL ${entry.sol}</span> — ${entry.text}</li>`)
    .join('');
  if (state.ship.docked) showDockPanel(ui, state);
  renderChartList(ui, state);
  renderHud(ui, state);
}

// --- game loop -------------------------------------------------------------

let lastTime = performance.now();
let hudTimer = 0;

function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
  lastTime = nowMs;
  const nowSeconds = nowMs / 1000;
  state.elapsed += dt;

  const wasRescuing = state.ship.rescuing;
  const events = updateShip(state.ship, input, dt, state.world, state.upgrades);
  // Screenshot scenes stage the ship mid-thrust: keep the flame lit,
  // since the loop would otherwise clear it every frame.
  if (state.shotThrust) state.ship.thrusting = true;
  if (state.ship.rescuing && !wasRescuing) applyTowFee();
  if (events.ranDry) {
    addLogEntry(ui, state, 'Fuel dry. Drifting — the tug comes once we slow down.');
  }
  if (events.arrivedHome) {
    addLogEntry(ui, state, 'The rescue tug brought you home. Fuel topped to 30.');
    showToast(ui, 'Rescued, gently', 'The tug towed you home. Fuel topped to 30.');
  }
  state.stats.distance += Math.hypot(state.ship.vx, state.ship.vy) * dt;

  // Trail, particles, floaters and the scan pulse age every frame.
  state.trail.push({ x: state.ship.x, y: state.ship.y });
  if (state.trail.length > 42) state.trail.shift();
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  for (const label of state.floaters) label.age += dt;
  state.floaters = state.floaters.filter((label) => label.age < label.life);
  if (state.scanPulse) {
    state.scanPulse.age += dt;
    if (state.scanPulse.age > 1.4) state.scanPulse = null;
  }

  collectReefOre(state);
  state.nearBase = isNearBase(state.ship, state.world);
  if (state.nearBase && !state.ship.docked && !state.ship.rescuing) {
    // Docking is the player's choice (DOCK button), never automatic.
  }

  // Deep space keeps generating: each discovery out here calls the next.
  // A signal that is left too long fades first, and the chart says so.
  if (state.mode === 'deep') {
    const sol = currentSol();
    for (let i = state.world.sites.length - 1; i >= 0; i--) {
      const site = state.world.sites[i];
      if (site.deep && !site.discovered && site.expiresSol != null && sol >= site.expiresSol) {
        state.world.sites.splice(i, 1);
        if (state.navTarget === site) state.navTarget = null;
        addLogEntry(ui, state, `Signal faded: ${site.name} — gone before we reached it.`);
      }
    }
    const undiscovered = state.world.sites.filter((s) => s.deep && !s.discovered);
    if (undiscovered.length === 0 && !state.deepAnnounced) {
      state.deepAnnounced = true;
      const site = spawnDeepSpaceSite(state.world, state.deepRand, sol);
      state.navTarget = site;
      addLogEntry(ui, state, `Deep space answers again — new signal: ${site.name}, fades in 6 SOL.`);
    } else if (undiscovered.length > 0) {
      state.deepAnnounced = false;
    }
  }

  updateCamera(state.camera, state.ship, canvas, dt);
  renderGame(ctx, state, state.camera, nowSeconds);

  hudTimer += dt;
  if (hudTimer > 0.25) {
    hudTimer = 0;
    renderHud(ui, state);
    renderChartList(ui, state);
  }
  requestAnimationFrame(frame);
}

renderHud(ui, state);
renderChartList(ui, state);
requestAnimationFrame(frame);

// Test hooks: Playwright drives the game through these, never the UI.
window.__starlight = {
  state,
  doScan,
  doDock,
  doUndock,
  enterDeepSpace,
  findScannableSite: () => findScannableSite(state),
  chartedCount: () => chartedCount(state),
};
