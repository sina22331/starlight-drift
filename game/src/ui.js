// ui.js — the DOM interface that fits the fiction: the top resource bar,
// the star-chart objective list, the discovery log, the dock upgrade panel
// and the toast that announces each discovery. The canvas paints the sky;
// this file keeps the numbers honest and readable.

import { chartedCount, isChartComplete } from './scan.js';
import { tankCapacity } from './ship.js';

const LOG_LIMIT = 5;

export const UPGRADE_COSTS = {
  engine: [
    { credits: 40, ore: 10 },
    { credits: 90, ore: 25 },
  ],
  tank: [
    { credits: 30, ore: 8 },
    { credits: 70, ore: 20 },
  ],
  scanner: [
    { credits: 35, ore: 8 },
    { credits: 80, ore: 20 },
  ],
};

/** Grab every HUD element once. */
export function createUi() {
  const $ = (id) => document.getElementById(id);
  return {
    fuelBar: $('fuelBar'),
    fuelText: $('fuelText'),
    oreText: $('oreText'),
    relicText: $('relicText'),
    creditText: $('creditText'),
    chartText: $('chartText'),
    solText: $('solText'),
    chartList: $('chartList'),
    chartHint: $('chartHint'),
    deepBtn: $('deepBtn'),
    logList: $('logList'),
    toast: $('toast'),
    dockPanel: $('dockPanel'),
    dockText: $('dockText'),
    enginePips: $('enginePips'),
    tankPips: $('tankPips'),
    scanPips: $('scanPips'),
    buyEngine: $('buyEngine'),
    buyTank: $('buyTank'),
    buyScanner: $('buyScanner'),
    sellBtn: $('sellBtn'),
    undockBtn: $('undockBtn'),
    scanBtn: $('scanBtn'),
    dockBtn: $('dockBtn'),
    musicBtn: $('musicBtn'),
    status: $('status'),
  };
}

/** Refresh every number in the top bar from the state. */
export function renderHud(ui, state) {
  const ship = state.ship;
  const fuelPct = Math.max(0, Math.min(100, (ship.fuel / ship.maxFuel) * 100));
  ui.fuelBar.style.width = `${fuelPct}%`;
  ui.fuelBar.classList.toggle('low', fuelPct < 25);
  ui.fuelText.textContent = `${Math.ceil(ship.fuel)} / ${ship.maxFuel}`;
  ui.oreText.textContent = String(state.resources.ore);
  ui.relicText.textContent = String(state.resources.relics);
  ui.creditText.textContent = String(state.resources.credits);
  ui.chartText.textContent = `${chartedCount(state)} / 6`;
  ui.solText.textContent = (1 + state.elapsed / 90).toFixed(1);
  ui.dockBtn.disabled = !state.nearBase || state.ship.docked || state.ship.rescuing;
  ui.scanBtn.disabled = state.ship.docked || state.ship.rescuing;
  ui.deepBtn.classList.toggle('hidden', !(isChartComplete(state) && state.mode === 'chart'));
}

/** Rebuild the star-chart list: every site, its state, its distance.
 * A deep-space signal shows how long it has left — it fades, so the
 * list is where the route decision gets made. */
export function renderChartList(ui, state) {
  const sol = 1 + state.elapsed / 90;
  const items = [state.world.base, ...state.world.sites].map((site) => {
    const dist = Math.round(Math.hypot(state.ship.x - site.x, state.ship.y - site.y));
    const found = site.discovered || site.kind === 'base';
    const isTarget = state.navTarget === site;
    const cls = `${found ? 'found' : ''}${isTarget ? ' target' : ''}`.trim();
    const mark = site.kind === 'base' ? '⌂' : '';
    let fade = '';
    if (site.deep && !site.discovered && site.expiresSol != null) {
      const left = Math.max(0, Math.ceil(site.expiresSol - sol));
      fade = `<span class="fade">SIGNAL FADES IN ${left} SOL</span>`;
    }
    return `<li data-site="${site.id}" class="${cls}">${mark} ${site.name}${fade}<span class="dist">${dist}</span></li>`;
  });
  ui.chartList.innerHTML = items.join('');
}

/** Add one line to the discovery log, newest first. */
export function addLogEntry(ui, state, text) {
  const sol = (1 + state.elapsed / 90).toFixed(1);
  state.log.unshift({ sol, text });
  if (state.log.length > LOG_LIMIT) state.log.length = LOG_LIMIT;
  ui.logList.innerHTML = state.log
    .map((entry, i) => `<li class="${i === 0 ? 'fresh' : 'old'}"><span class="sol">SOL ${entry.sol}</span> — ${escapeHtml(entry.text)}</li>`)
    .join('');
  ui.status.textContent = text;
}

/** A centre toast for discoveries and milestones, fading on its own. */
let toastTimer = null;
export function showToast(ui, title, subtitle) {
  ui.toast.innerHTML = `${escapeHtml(title)}${subtitle ? `<small>${escapeHtml(subtitle)}</small>` : ''}`;
  ui.toast.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 4200);
}

/** Open the dock panel and refresh its upgrade buttons and prices. */
export function showDockPanel(ui, state) {
  ui.dockPanel.classList.remove('hidden');
  refreshUpgradePanel(ui, state);
}

/** Close the dock panel. */
export function hideDockPanel(ui) {
  ui.dockPanel.classList.add('hidden');
}

/** Update pips, prices and affordability on the upgrade buttons. */
export function refreshUpgradePanel(ui, state) {
  const pips = (level) => '●'.repeat(level) + '○'.repeat(3 - level);
  ui.enginePips.textContent = pips(state.upgrades.engine);
  ui.tankPips.textContent = pips(state.upgrades.tank);
  ui.scanPips.textContent = pips(state.upgrades.scanner);
  setUpgradeButton(ui.buyEngine, state, 'engine');
  setUpgradeButton(ui.buyTank, state, 'tank');
  setUpgradeButton(ui.buyScanner, state, 'scanner');
  ui.sellBtn.disabled = state.resources.ore <= 0;
  ui.sellBtn.textContent = state.resources.ore > 0
    ? `SELL ORE (${state.resources.ore} → +${state.resources.ore * 3} CR)`
    : 'SELL ORE';
}

function setUpgradeButton(button, state, kind) {
  const level = state.upgrades[kind];
  if (level >= 3) {
    button.textContent = 'MAXED';
    button.disabled = true;
    return;
  }
  const cost = UPGRADE_COSTS[kind][level - 1];
  const label = kind === 'engine' ? 'ENGINE' : kind === 'tank' ? 'TANK' : 'SCANNER';
  button.textContent = `${label} MK ${level + 1} — ${cost.credits} CR + ${cost.ore} ORE`;
  button.disabled = state.resources.credits < cost.credits || state.resources.ore < cost.ore;
}

/**
 * Try to buy an upgrade. Returns true when it was bought (the caller
 * applies the effect and the log line).
 */
export function tryBuyUpgrade(state, kind) {
  const level = state.upgrades[kind];
  if (level >= 3) return false;
  const cost = UPGRADE_COSTS[kind][level - 1];
  if (state.resources.credits < cost.credits || state.resources.ore < cost.ore) return false;
  state.resources.credits -= cost.credits;
  state.resources.ore -= cost.ore;
  state.upgrades[kind] = level + 1;
  if (kind === 'tank') {
    state.ship.maxFuel = tankCapacity(level + 1);
    state.ship.fuel = state.ship.maxFuel;
  }
  return true;
}

/** Sell all ore for credits at the dock. Returns credits gained. */
export function sellAllOre(state) {
  const gained = state.resources.ore * 3;
  state.resources.ore = 0;
  state.resources.credits += gained;
  return gained;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
