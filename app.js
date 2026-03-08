/**
 * BasisPro — Farm Basis Tracker
 * app.js — Shared application logic
 *
 * Futures prices are SIMULATED for demo purposes.
 * To integrate real data, replace getFutures() with a fetch() call to:
 *   - Barchart OnDemand API: https://www.barchart.com/ondemand/api
 *   - CME Group API: https://developer.cmegroup.com
 *   - Polygon.io Futures: https://polygon.io/docs/options/get_v3_snapshot_options__underlyingasset
 * The Claude API can be used to interpret basis trends and generate market commentary.
 */

'use strict';

// ============================================================
//  FUTURES DATA — Simulated CBOT prices (realistic early 2026)
// ============================================================

// Base prices ($/bu) and daily change as of market open simulation
const FUTURES_STATE = {
  // --- CORN ---
  corn_may26: {
    symbol:   'ZCK26',
    name:     'Corn May \'26',
    crop:     'corn',
    price:    4.6225,
    change:   0.0125,
    contract: 'May \'26',
    _base:    4.6225,
  },
  corn_jul26: {
    symbol:   'ZCN26',
    name:     'Corn Jul \'26',
    crop:     'corn',
    price:    4.6975,
    change:   0.0100,
    contract: 'Jul \'26',
    _base:    4.6975,
  },
  corn_dec26: {
    symbol:   'ZCZ26',
    name:     'Corn Dec \'26',
    crop:     'corn',
    price:    4.7550,
    change:  -0.0050,
    contract: 'Dec \'26',
    _base:    4.7550,
  },
  // --- SOYBEANS ---
  soybeans_may26: {
    symbol:   'ZSK26',
    name:     'Beans May \'26',
    crop:     'soybeans',
    price:   10.1775,
    change:  -0.0325,
    contract: 'May \'26',
    _base:   10.1775,
  },
  soybeans_nov26: {
    symbol:   'ZSX26',
    name:     'Beans Nov \'26',
    crop:     'soybeans',
    price:   10.0325,
    change:  -0.0425,
    contract: 'Nov \'26',
    _base:   10.0325,
  },
  // --- SRW WHEAT ---
  wheat_srw_may26: {
    symbol:   'ZWK26',
    name:     'SRW Wht May \'26',
    crop:     'wheat_srw',
    price:    5.6450,
    change:   0.0225,
    contract: 'May \'26',
    _base:    5.6450,
  },
  wheat_srw_jul26: {
    symbol:   'ZWN26',
    name:     'SRW Wht Jul \'26',
    crop:     'wheat_srw',
    price:    5.7200,
    change:   0.0275,
    contract: 'Jul \'26',
    _base:    5.7200,
  },
  // --- HRW WHEAT ---
  wheat_hrw_may26: {
    symbol:   'KWK26',
    name:     'HRW Wht May \'26',
    crop:     'wheat_hrw',
    price:    5.9875,
    change:  -0.0175,
    contract: 'May \'26',
    _base:    5.9875,
  },
  wheat_hrw_jul26: {
    symbol:   'KWN26',
    name:     'HRW Wht Jul \'26',
    crop:     'wheat_hrw',
    price:    6.0550,
    change:  -0.0125,
    contract: 'Jul \'26',
    _base:    6.0550,
  },
};

/**
 * Simulate a realistic market tick.
 * Prices move ±0.2% per 15-second interval with a slight mean-reversion.
 */
function simulateFuturesTick() {
  Object.values(FUTURES_STATE).forEach(f => {
    const volatility = 0.002; // 0.2% per tick
    const reversion  = 0.001; // pull back toward base
    const drift = (Math.random() - 0.5) * 2 * volatility * f._base;
    const rev   = (f._base - f.price) * reversion;
    const newPrice = f.price + drift + rev;
    const delta    = newPrice - f._base;

    f.price  = Math.max(f._base * 0.85, Math.min(f._base * 1.15, newPrice));
    f.change = +(f.price - f._base + (f.change * 0.85)).toFixed(4); // ewma
    f.change = Math.max(-0.30, Math.min(0.30, f.change));
  });
}

/** Returns the full futures state map */
function getFutures() {
  return FUTURES_STATE;
}

/** Returns contracts available for a given crop, in ticker order */
function getContractsForCrop(crop) {
  return Object.entries(FUTURES_STATE)
    .filter(([, f]) => f.crop === crop)
    .map(([key, f]) => ({ key, label: `${f.symbol} — ${f.contract}` }));
}

/** Returns a flat map of { contractKey → display label } for all contracts */
function getAllContractLabels() {
  const out = {};
  Object.entries(FUTURES_STATE).forEach(([key, f]) => {
    out[key] = `${f.symbol} ${f.contract}`;
  });
  return out;
}

// ============================================================
//  TICKER BANNER
// ============================================================

const CROP_ICONS = {
  corn:      '🌽',
  soybeans:  '🌱',
  wheat_srw: '🌾',
  wheat_hrw: '🌾',
};

function buildTickerHTML() {
  const items = Object.values(FUTURES_STATE).map(f => {
    const sign  = f.change >= 0 ? '+' : '';
    const dir   = f.change > 0 ? 'up' : f.change < 0 ? 'down' : 'flat';
    const arrow = f.change > 0 ? '▲' : f.change < 0 ? '▼' : '▸';
    const icon  = CROP_ICONS[f.crop] || '🌾';

    return `
      <div class="ticker-item">
        <span class="crop-icon">${icon}</span>
        <span class="symbol">${f.symbol}</span>
        <span class="price">$${f.price.toFixed(4)}</span>
        <span class="change ${dir}">${arrow} ${sign}${f.change.toFixed(4)}</span>
      </div>
    `;
  }).join('');

  // Duplicate for seamless loop
  return items + items;
}

/** Initialize the ticker in a given element by ID */
function initTicker(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = buildTickerHTML();
}

/** Update ticker content (called on each futures tick) */
function updateTickerContent() {
  const el = document.getElementById('tickerContent');
  if (!el) return;

  // Update values in-place without restarting animation
  const items = el.querySelectorAll('.ticker-item');
  const futures = Object.values(FUTURES_STATE);
  const count = futures.length;

  items.forEach((item, i) => {
    const f = futures[i % count];
    if (!f) return;
    const sign  = f.change >= 0 ? '+' : '';
    const dir   = f.change > 0 ? 'up' : f.change < 0 ? 'down' : 'flat';
    const arrow = f.change > 0 ? '▲' : f.change < 0 ? '▼' : '▸';

    const priceEl  = item.querySelector('.price');
    const changeEl = item.querySelector('.change');

    if (priceEl)  priceEl.textContent  = `$${f.price.toFixed(4)}`;
    if (changeEl) {
      changeEl.textContent = `${arrow} ${sign}${f.change.toFixed(4)}`;
      changeEl.className   = `change ${dir}`;
    }
  });
}

// ============================================================
//  LOCAL STORAGE — Basis Entries
// ============================================================

const ENTRIES_KEY   = 'bp_basis_entries';
const ELEVATORS_KEY = 'bp_elevators';

function getBasisEntries() {
  try {
    return JSON.parse(localStorage.getItem(ENTRIES_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveBasisEntries(entries) {
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
}

function getElevators() {
  try {
    return JSON.parse(localStorage.getItem(ELEVATORS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveElevators(elevators) {
  localStorage.setItem(ELEVATORS_KEY, JSON.stringify(elevators));
}

// ============================================================
//  SEED — Pre-populate with example data if fresh install
// ============================================================

(function seedIfEmpty() {
  const entries = getBasisEntries();
  if (entries.length > 0) return; // already has data

  // Seed some demo elevators
  if (!getElevators().length) {
    saveElevators([
      { name: 'Cargill – Decatur',    location: 'Decatur, IL',    phone: '217-555-0100', addedAt: Date.now() - 86400000 * 10 },
      { name: 'ADM Grain',            location: 'Bloomington, IL', phone: '309-555-0200', addedAt: Date.now() - 86400000 * 8 },
      { name: 'Heartland Co-op',      location: 'Ames, IA',        phone: '515-555-0300', addedAt: Date.now() - 86400000 * 5 },
    ]);
  }

  // Seed some demo entries (past 10 days)
  const demo = [
    { daysAgo: 9, elevator: 'Cargill – Decatur',  crop: 'corn',      contract: 'corn_dec26',       basis: -18, notes: 'HTA contract interest' },
    { daysAgo: 8, elevator: 'ADM Grain',           crop: 'corn',      contract: 'corn_dec26',       basis: -22, notes: '' },
    { daysAgo: 7, elevator: 'Heartland Co-op',     crop: 'corn',      contract: 'corn_may26',       basis: -15, notes: 'Board trade' },
    { daysAgo: 6, elevator: 'Cargill – Decatur',   crop: 'soybeans',  contract: 'soybeans_nov26',   basis: -28, notes: '' },
    { daysAgo: 5, elevator: 'ADM Grain',           crop: 'soybeans',  contract: 'soybeans_nov26',   basis: -32, notes: 'Checked morning bid' },
    { daysAgo: 4, elevator: 'Heartland Co-op',     crop: 'wheat_srw', contract: 'wheat_srw_jul26',  basis: -45, notes: '' },
    { daysAgo: 3, elevator: 'Cargill – Decatur',   crop: 'corn',      contract: 'corn_dec26',       basis: -16, notes: 'Basis improved 2¢' },
    { daysAgo: 2, elevator: 'ADM Grain',           crop: 'soybeans',  contract: 'soybeans_may26',   basis: -25, notes: '' },
    { daysAgo: 1, elevator: 'Heartland Co-op',     crop: 'corn',      contract: 'corn_may26',       basis: -19, notes: 'Called for afternoon bid' },
    { daysAgo: 0, elevator: 'Cargill – Decatur',   crop: 'corn',      contract: 'corn_dec26',       basis: -14, notes: 'Best basis in weeks!' },
  ];

  const seeded = demo.map((d, i) => {
    const ts = Date.now() - d.daysAgo * 86400000 - Math.random() * 3600000;
    const f  = FUTURES_STATE[d.contract];
    const futPrice = f ? f._base + (Math.random() - 0.5) * 0.05 : null;
    const cash = futPrice ? futPrice + d.basis / 100 : null;
    const date = new Date(ts).toISOString().split('T')[0];
    return {
      id:        ts + i,
      timestamp: ts,
      date,
      elevator:  d.elevator,
      crop:      d.crop,
      contract:  d.contract,
      futures:   futPrice,
      basis:     d.basis,
      cash,
      notes:     d.notes,
      archived:  false,
    };
  });

  saveBasisEntries(seeded);
})();

// ============================================================
//  TOAST NOTIFICATIONS
// ============================================================

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || '•'}</span> ${message}`;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toast-in 0.3s ease reverse';
    setTimeout(() => toast.remove(), 280);
  }, 3000);
}
