// Diegetic Cockpit HUD, Live Absorption Spectrograph, Relic Tech Badges,
// Upgrade Bay Modal, and Scrollable Discovery Log controller.

import { RELIC_CATALOG } from './sector-atlas.js';
import { SPECTRAL_BANDS } from './pulse-scanner.js';
import { UPGRADE_TRACKS, purchaseShipUpgrade } from './ship-flight.js';

export function createCockpitHud() {
  const els = {
    sectorBadge: document.getElementById('hud-sector-name'),
    modeSub: document.getElementById('hud-sector-sub'),
    fuelText: document.getElementById('val-fuel'),
    fuelFill: document.getElementById('bar-fuel'),
    hullText: document.getElementById('val-hull'),
    hullFill: document.getElementById('bar-hull'),
    habText: document.getElementById('val-hab'),
    habFill: document.getElementById('bar-hab'),
    clockText: document.getElementById('val-clock'),
    creditsText: document.getElementById('val-credits'),
    assistBadge: document.getElementById('val-assist'),
    relicStrip: document.getElementById('relic-strip'),
    statusCallout: document.getElementById('route-decision-bar'),
    specCanvas: document.getElementById('spectrograph-canvas'),
    specCaption: document.getElementById('spectrograph-caption'),
    logCount: document.getElementById('log-count'),
    logList: document.getElementById('discovery-log-list'),
    banner: document.getElementById('expedition-banner'),
    upgradeModal: document.getElementById('upgrade-modal'),
    upgradeList: document.getElementById('upgrade-list'),
    keyGuide: document.querySelector('.key-guide'),
    btnScan: document.getElementById('btn-action-scan'),
    btnModeSurface: document.getElementById('btn-action-land'),
    btnChart: document.getElementById('btn-action-chart'),
    btnAssist: document.getElementById('btn-action-assist'),
    btnAudio: document.getElementById('btn-action-audio'),
  };

  let lastLogSignature = '';

  function renderSpectrograph(gameState) {
    const c = els.specCanvas;
    if (!c) return;
    const g = c.getContext('2d');
    const w = c.width;
    const h = c.height;
    g.clearRect(0, 0, w, h);

    g.fillStyle = 'rgba(4, 12, 24, 0.9)';
    g.fillRect(0, 0, w, h);

    const bars = gameState.scanner.liveSpectrum;
    const bw = (w - 12) / bars.length;
    for (let i = 0; i < bars.length; i += 1) {
      const val = bars[i];
      const bh = Math.max(3, val * (h - 20));
      const x = 6 + i * bw;
      const y = h - 14 - bh;
      g.fillStyle = val > 0.72 ? '#ffd166' : val > 0.45 ? '#56f2b3' : '#4cf3df';
      g.fillRect(x, y, Math.max(2, bw - 2), bh);
    }

    g.font = '600 8.5px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = '#8ecae6';
    g.textAlign = 'center';
    SPECTRAL_BANDS.forEach((lbl, idx) => {
      const lx = 22 + idx * ((w - 44) / (SPECTRAL_BANDS.length - 1));
      g.fillText(lbl, lx, h - 3);
    });
  }

  function renderUpgradeModal(gameState) {
    if (!els.upgradeModal || !els.upgradeList) return;
    if (!gameState.upgradeOpen) {
      els.upgradeModal.classList.add('hidden');
      return;
    }
    els.upgradeModal.classList.remove('hidden');
    els.upgradeList.innerHTML = '';

    for (const track of UPGRADE_TRACKS) {
      const tier = gameState.upgrades[track.key] || 0;
      const maxed = tier >= 2;
      const nextCost = maxed ? 0 : track.costs[tier + 1];
      const canBuy = !maxed && gameState.credits >= nextCost;

      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `
        <div>
          <div class="upg-title">${track.name} <span class="upg-tier">Mk ${tier + 1}/3</span></div>
          <div class="upg-desc">${track.desc[Math.min(2, tier + 1)]}</div>
        </div>
        <button class="upg-btn" ${canBuy ? '' : 'disabled'} data-track="${track.key}">
          ${maxed ? 'MAXED' : `INSTALL · ${nextCost} CR`}
        </button>
      `;
      const btn = row.querySelector('button');
      if (btn && canBuy) {
        btn.addEventListener('click', () => {
          purchaseShipUpgrade(gameState, track.key);
          renderUpgradeModal(gameState);
        });
      }
      els.upgradeList.appendChild(row);
    }
  }

  function syncCockpitHud(gameState) {
    const { ship, currentSystem, mode, relics } = gameState;

    if (els.sectorBadge) els.sectorBadge.textContent = currentSystem.name;
    if (els.modeSub) {
      els.modeSub.textContent = mode === 'surface' && gameState.surface
        ? `SURFACE EXPEDITION · ${gameState.surface.body.name}`
        : mode === 'chart'
          ? 'SECTOR HYPERJUMP CHART'
          : `${currentSystem.starClass} · ${currentSystem.hazardLabel}`;
    }

    const fuelPct = Math.round((ship.fuel / ship.maxFuel) * 100);
    if (els.fuelText) els.fuelText.textContent = `${ship.fuel.toFixed(1)} / ${ship.maxFuel} t`;
    if (els.fuelFill) els.fuelFill.style.width = `${Math.max(2, Math.min(100, fuelPct))}%`;

    const hullPct = Math.round((ship.hull / ship.maxHull) * 100);
    if (els.hullText) els.hullText.textContent = `${hullPct}%`;
    if (els.hullFill) els.hullFill.style.width = `${Math.max(2, Math.min(100, hullPct))}%`;

    if (els.habText) els.habText.textContent = `${Math.round(gameState.arkHabitability)}%`;
    if (els.habFill) els.habFill.style.width = `${Math.max(2, Math.min(100, gameState.arkHabitability))}%`;

    const wholeDays = Math.floor(gameState.missionDays);
    const hrs = Math.floor((gameState.missionDays - wholeDays) * 24);
    const mins = Math.floor((((gameState.missionDays - wholeDays) * 24) - hrs) * 60);
    if (els.clockText) {
      els.clockText.textContent = `DAY ${String(wholeDays).padStart(2, '0')} · ${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    }
    if (els.creditsText) els.creditsText.textContent = `${gameState.credits} CR`;
    if (els.assistBadge) {
      els.assistBadge.textContent = ship.flightAssist ? 'ASSIST: STABILIZED' : 'DRIFT: INERTIAL';
    }

    // Relic Tech Badges
    if (els.relicStrip) {
      const unlockedIds = Object.keys(relics).filter((k) => RELIC_CATALOG[k]);
      els.relicStrip.innerHTML = unlockedIds.length === 0
        ? '<span class="relic-empty">RELIC BAY: SCAN & LAND ON PRECURSOR VAULTS</span>'
        : unlockedIds.map((id) => `<span class="relic-chip" title="${RELIC_CATALOG[id].effectText}">${RELIC_CATALOG[id].code}</span>`).join('');
    }

    // Contextual Route / Action Status Callout
    if (els.statusCallout) {
      let msg = '';
      let tone = 'cyan';
      if (gameState.colonyFounded && mode !== 'chart') {
        msg = 'ARK COLONY CHARTER COMPLETE ON ELYSIUM PRIME — FREE-SURVEY MODE ACTIVE';
        tone = 'gold';
      } else if (mode === 'surface' && gameState.surface) {
        const left = gameState.surface.body.surfaceSites.filter((s) => !s.collected).length;
        msg = left > 0
          ? `ROVER [A/D] DRIVE · [W] JUMP-JETS · PAUSE NEAR SITE OR HOLD [E] TO LASER-DRILL (${left} SITES LEFT) · [Q] ASCEND`
          : `ALL 3 SURFACE CORES RECOVERED ON ${gameState.surface.body.name} — PRESS [Q] TO RETURN TO ORBIT`;
        tone = 'emerald';
      } else if (mode === 'chart') {
        msg = 'CLICK ANY STAR SYSTEM TO COMPARE FUEL vs TRANSIT DAYS · PRESS [J] OR DOUBLE-CLICK TO HYPERJUMP';
        tone = 'gold';
      } else if (ship.hazardActive) {
        msg = `WARNING: ${ship.hazardActive} — ALTER VECTOR OR UNLOCK CRYO-SHIELD`;
        tone = 'danger';
      } else if (ship.scoopActive) {
        msg = `CORONAL FUEL SCOOP ACTIVE (${ship.scoopActive.body.name}): +${ship.scoopActive.rate} t/s DEUTERIUM`;
        tone = 'gold';
      } else if (ship.orbitBody) {
        const uncollected = ship.orbitBody.surfaceSites.filter((s) => !s.collected).length;
        msg = `ORBITAL LOCK: ${ship.orbitBody.name} — PRESS [E] TO DEPLOY ROVER (${uncollected} SURFACE SITES)`;
        tone = 'emerald';
      } else if (ship.dockedHub) {
        msg = `DOCKED AT ${ship.dockedHub.name}: REFUELING DEUTERIUM & REPAIRING HULL PLATING`;
        tone = 'cyan';
      } else {
        msg = `${gameState.scanner.lastAnswerText} · [M] SECTOR JUMP CHART`;
      }
      els.statusCallout.textContent = msg;
      els.statusCallout.className = `route-callout tone-${tone}`;
    }

    if (els.specCaption) {
      els.specCaption.textContent = gameState.scanner.activeTargetId
        ? `LOCKED: ${gameState.scanner.activeTargetId.toUpperCase()}`
        : 'HARMONIC SPECTROGRAPH [SPACE]';
    }
    renderSpectrograph(gameState);

    // Discovery Log
    const totalBodies = gameState.atlas.systems.reduce((s, sys) => s + sys.bodies.length, 0);
    const chartedBodies = gameState.atlas.systems.reduce(
      (s, sys) => s + sys.bodies.filter((b) => b.scanned).length,
      0
    );
    if (els.logCount) {
      els.logCount.textContent = `${chartedBodies}/${totalBodies} SITES · ${gameState.discoveryLog.length} FINDS`;
    }

    const sig = `${gameState.discoveryLog.length}:${gameState.discoveryLog[0]?.id || ''}`;
    if (els.logList && sig !== lastLogSignature) {
      lastLogSignature = sig;
      if (gameState.discoveryLog.length === 0) {
        els.logList.innerHTML = '<div class="log-empty">Emit Harmonic Scan [SPACE] or approach Vaelora to record your first survey log.</div>';
      } else {
        els.logList.innerHTML = gameState.discoveryLog.slice(0, 5).map((item) => `
          <article class="log-card">
            <div class="log-card-top">
              <span class="log-title">${item.title}</span>
              <span class="log-cr">+${item.credits} CR</span>
            </div>
            <div class="log-meta">DAY ${item.day} · ${item.systemName} · ${item.category}</div>
            <div class="log-body">${item.finding}</div>
            <div class="log-impact">${item.impact}</div>
          </article>
        `).join('');
      }
    }

    // Discovery / Expedition Banner
    if (els.banner) {
      const b = gameState.activeBanner;
      if (b && b.timer > 0) {
        els.banner.className = `expedition-banner tone-${b.tone || 'cyan'}`;
        els.banner.innerHTML = `
          <div class="banner-kicker">${b.kicker}</div>
          <div class="banner-title">${b.title} <span class="banner-sub">${b.subtitle}</span></div>
          <div class="banner-body">${b.body}</div>
          <div class="banner-impact">${b.impact}</div>
        `;
      } else {
        els.banner.className = 'expedition-banner hidden';
      }
    }

    // Button labels & mode-aware key guide
    if (els.keyGuide) {
      els.keyGuide.textContent = mode === 'surface'
        ? 'A/D DRIVE · W JUMP-JETS · HOLD E DRILL'
        : mode === 'chart'
          ? 'CLICK STAR NODE · [J] HYPERJUMP'
          : 'WASD / CLICK FLY · [SPACE] SCAN';
    }
    if (els.btnScan) {
      els.btnScan.textContent = mode === 'surface'
        ? 'LASER DRILL [E]'
        : mode === 'chart'
          ? 'HYPERJUMP [J]'
          : 'PULSE SCAN [SPACE]';
    }
    if (els.btnModeSurface) {
      if (mode === 'surface') {
        els.btnModeSurface.textContent = 'ORBIT [Q]';
        els.btnModeSurface.disabled = false;
      } else if (ship.orbitBody) {
        els.btnModeSurface.textContent = `LAND ROVER [E]`;
        els.btnModeSurface.disabled = false;
      } else {
        els.btnModeSurface.textContent = 'LAND [ORBIT FIRST]';
        els.btnModeSurface.disabled = true;
      }
    }
    if (els.btnChart) {
      els.btnChart.textContent = mode === 'chart' ? 'FLIGHT VIEW [M]' : 'SECTOR CHART [M]';
    }
    if (els.btnAssist) {
      els.btnAssist.textContent = ship.flightAssist ? 'ASSIST ON [F]' : 'DRIFT MODE [F]';
    }
    if (els.btnAudio && gameState.audio) {
      els.btnAudio.textContent = gameState.audio.isMuted() ? 'AUDIO OFF [N]' : 'AUDIO ON [N]';
    }

    renderUpgradeModal(gameState);
  }

  return {
    syncCockpitHud,
  };
}
