// Diegetic cockpit HUD controller for HELIOGRAPH: Deep Sector Survey.
// Renders crisp resource bars (Fuel, Hull, O2 Reserve, Data Credits), active Discovery Log,
// Discovery Landed cards, Ship Telemetry, Upgrade Bay modal, and Tactical Map legend.

import { countSurveyTargets, getSectorZoneName } from './galaxy.js';
import { UPGRADE_CATALOG, estimateFuelRange } from './ship.js';

export function createHudController(callbacks) {
  const elZone = document.getElementById('hud-zone');
  const elFuelVal = document.getElementById('val-fuel');
  const elFuelBar = document.getElementById('bar-fuel');
  const elHullVal = document.getElementById('val-hull');
  const elHullBar = document.getElementById('bar-hull');
  const elO2Val = document.getElementById('val-o2');
  const elO2Bar = document.getElementById('bar-o2');
  const elCreditsVal = document.getElementById('val-credits');

  const elChartCount = document.getElementById('log-count');
  const elLogList = document.getElementById('discovery-log-list');
  const elTelemetry = document.getElementById('ship-telemetry');
  const elStatusBanner = document.getElementById('status-banner');
  const elDiscoveryCard = document.getElementById('discovery-card');
  const elUpgradeModal = document.getElementById('upgrade-modal');
  const elUpgradeList = document.getElementById('upgrade-list');
  const elGameOver = document.getElementById('gameover-modal');
  const elGameOverReason = document.getElementById('gameover-reason');
  const elMapHint = document.getElementById('map-mode-banner');
  const elBtnMap = document.getElementById('btn-map');
  const elBtnUpgrades = document.getElementById('btn-upgrades');
  const elBtnScan = document.getElementById('btn-scan');
  const elBtnAudio = document.getElementById('btn-audio');

  elBtnMap?.addEventListener('click', () => callbacks.onToggleMap());
  elBtnUpgrades?.addEventListener('click', () => callbacks.onToggleUpgrades());
  elBtnScan?.addEventListener('click', () => callbacks.onScan());
  elBtnAudio?.addEventListener('click', () => callbacks.onToggleAudio());
  document.getElementById('btn-restart')?.addEventListener('click', () => callbacks.onRestart());
  document.getElementById('btn-close-upgrades')?.addEventListener('click', () => callbacks.onToggleUpgrades());

  let lastLogSignature = '';
  let lastUpgradeSignature = '';
  let lastCardId = '';

  function setBar(barEl, ratio, warnThreshold = 0.25) {
    const pct = Math.max(0, Math.min(100, ratio * 100));
    barEl.style.width = `${pct.toFixed(1)}%`;
    barEl.classList.toggle('is-low', ratio <= warnThreshold);
  }

  function renderDiscoveryLog(scanner, totalTargets) {
    elChartCount.textContent = `${scanner.discoveryLog.length} / ${totalTargets} CHARTED`;
    const sig = scanner.discoveryLog.map((e) => e.id).join('|');
    if (sig === lastLogSignature) return;
    lastLogSignature = sig;

    if (scanner.discoveryLog.length === 0) {
      elLogList.innerHTML =
        '<div class="log-empty">Orbit nearby worlds or press <b>SPACE</b> to pulse-scan hidden frontier signals.</div>';
      return;
    }

    elLogList.innerHTML = scanner.discoveryLog
      .slice(0, 3)
      .map(
        (entry) => `
        <article class="log-entry">
          <div class="log-entry-head">
            <span class="log-name">${entry.name}</span>
            <span class="log-cr">+${entry.credits} CR</span>
          </div>
          <div class="log-meta">${entry.classification} · ${entry.ring}</div>
          <p class="log-finding">${entry.finding}</p>
        </article>`,
      )
      .join('');
  }

  function renderUpgradeModal(state) {
    elUpgradeModal.classList.toggle('hidden', !state.upgradesOpen);
    if (!state.upgradesOpen) return;

    const { ship } = state;
    const sig = `${ship.credits}|${Object.values(ship.upgrades).join(',')}`;
    if (sig === lastUpgradeSignature) return;
    lastUpgradeSignature = sig;

    elUpgradeList.innerHTML = UPGRADE_CATALOG.map((u) => {
      const lvl = ship.upgrades[u.id];
      const maxed = lvl >= u.maxLevel;
      const cost = maxed ? 0 : u.costs[lvl];
      const canBuy = !maxed && ship.credits >= cost;
      const desc = maxed ? u.descriptions[u.maxLevel - 1] : u.descriptions[lvl];
      return `
        <div class="upgrade-row">
          <div class="upgrade-info">
            <div class="upgrade-title">${u.name} <span class="mk-pill">MK ${lvl}</span></div>
            <div class="upgrade-desc">${maxed ? 'MAX TIER INSTALLED — ' : 'NEXT: '}${desc}</div>
          </div>
          <button class="upgrade-buy ${canBuy ? 'ready' : ''}" data-upgrade="${u.id}" ${canBuy ? '' : 'disabled'}>
            ${maxed ? 'MAXED' : `INSTALL · ${cost} CR`}
          </button>
        </div>`;
    }).join('');

    elUpgradeList.querySelectorAll('button[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onBuyUpgrade(btn.getAttribute('data-upgrade'));
      });
    });
  }

  function renderDiscoveryCard(scanner) {
    const card = scanner.activeDiscoveryCard;
    if (!card) {
      elDiscoveryCard.classList.add('hidden');
      lastCardId = '';
      return;
    }
    elDiscoveryCard.classList.remove('hidden');
    if (lastCardId === card.entry.id) return;
    lastCardId = card.entry.id;

    elDiscoveryCard.innerHTML = `
      <div class="card-kicker">DISCOVERY LOGGED · ${card.entry.ring}</div>
      <div class="card-title-row">
        <h3>${card.entry.name}</h3>
        <span class="card-reward">+${card.entry.credits} DATA CR</span>
      </div>
      <div class="card-class">${card.entry.classification}</div>
      <p class="card-body">${card.entry.finding}</p>
      ${card.entry.bonusText ? `<div class="card-bonus">${card.entry.bonusText}</div>` : ''}
      ${card.upgradeHint ? `<div class="card-upgrade-hint">UPGRADE UNLOCKED: ${card.upgradeHint} [U]</div>` : ''}
    `;
  }

  function update(state) {
    const { ship, bodies, scanner } = state;
    const totalTargets = countSurveyTargets(bodies);

    elZone.textContent = getSectorZoneName(ship.x, ship.y);

    // Core numeric resource figures
    elFuelVal.textContent = `${Math.round(ship.fuel)} / ${ship.maxFuel}`;
    setBar(elFuelBar, ship.fuel / ship.maxFuel, 0.24);

    elHullVal.textContent = `${Math.round(ship.hull)}%`;
    setBar(elHullBar, ship.hull / ship.maxHull, 0.30);

    elO2Val.textContent = `${Math.round(ship.o2)}%`;
    setBar(elO2Bar, ship.o2 / ship.maxO2, 0.25);

    elCreditsVal.textContent = `${ship.credits} CR`;

    // Telemetry strip (velocity, fuel reach, installed Mk modules, active survey or scoop)
    const speed = Math.round(Math.hypot(ship.vx, ship.vy));
    const reach = Math.round(estimateFuelRange(ship));
    const modules = `DRV Mk${ship.upgrades.drive} · SCN Mk${ship.upgrades.scanner} · TNK Mk${ship.upgrades.tank} · SHD Mk${ship.upgrades.shield}`;
    elTelemetry.innerHTML = `
      <div class="telem-row">
        <span>VEL <b>${speed} m/s</b></span>
        <span>RANGE <b>${reach}m</b></span>
        <span>SCAN <b>${ship.specs.scanRange}m</b></span>
      </div>
      <div class="telem-mods">${modules}</div>
    `;

    // Contextual live status banner (scooping, docking, surveying, hazard, or alert)
    let bannerText = '';
    let bannerTone = '';
    if (ship.hazardWarning) {
      bannerText = `CAUTION · ${ship.hazardWarning.type} (${ship.hazardWarning.body.name.toUpperCase()})`;
      bannerTone = 'tone-danger';
    } else if (ship.scoopingFrom) {
      bannerText = `CORONA FUEL SCOOP ACTIVE · +${Math.round(ship.specs.scoopRate)}/s (${ship.scoopingFrom.name.toUpperCase()})`;
      bannerTone = 'tone-amber';
    } else if (scanner.activeTarget) {
      const pct = Math.round(scanner.activeTarget.surveyProgress * 100);
      bannerText = `ORBITAL SURVEY LOCKED · ${scanner.activeTarget.name.toUpperCase()} (${pct}%)`;
      bannerTone = 'tone-teal';
    } else if (ship.dockedAt) {
      bannerText = 'DOCKED AT HELIOS-0 RELAY · FUEL, O2 & HULL REPLENISHING';
      bannerTone = 'tone-teal';
    } else if (scanner.recentAlerts.length > 0) {
      bannerText = scanner.recentAlerts[0].text;
      bannerTone = 'tone-amber';
    }

    if (bannerText) {
      elStatusBanner.textContent = bannerText;
      elStatusBanner.className = `status-banner ${bannerTone}`;
    } else {
      elStatusBanner.className = 'status-banner hidden';
    }

    // Active tactical map banner
    elMapHint.classList.toggle('hidden', !state.mapMode);
    elBtnMap?.classList.toggle('is-active', state.mapMode);
    elBtnUpgrades?.classList.toggle('is-active', state.upgradesOpen);
    if (elBtnAudio) {
      elBtnAudio.textContent = state.audioMuted ? 'SFX OFF [N]' : 'SFX ON [N]';
    }

    renderDiscoveryLog(scanner, totalTargets);
    renderDiscoveryCard(scanner);
    renderUpgradeModal(state);

    // Game-over / sector-complete state
    const allCharted = scanner.discoveryLog.length >= totalTargets;
    if (!ship.alive || allCharted) {
      elGameOver.classList.remove('hidden');
      elGameOverReason.textContent = allCharted
        ? `SECTOR 07-K FULLY CHARTED · ${scanner.totalDataEarned} TOTAL DATA CREDITS EARNED`
        : ship.failureReason || 'EXPEDITION SIGNAL LOST';
    } else {
      elGameOver.classList.add('hidden');
    }
  }

  return { update };
}
