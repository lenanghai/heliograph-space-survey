// Bespoke 2D Canvas Renderer for Planetary Surface Rover Expeditions and
// the 7-System Helios Reach Astro-Navigation Hyperjump Chart.

import { fbmNoise1D, clamp } from './rng.js';
import { sampleTerrainHeight } from './surface-rover.js';
import { computeHyperjumpCost, planOptimalJumpRoute, RELIC_CATALOG, isSanctuaryReady } from './sector-atlas.js';

export function renderPlanetarySurfaceScene(canvas, gameState) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const surf = gameState.surface;
  if (!surf) return;
  const { body, system, rover, landerX } = surf;
  const camX = surf.camX || 0;

  // Alien atmospheric sky dome
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, body.skyTop || '#07172b');
  sky.addColorStop(0.62, body.skyHorizon || '#1d5e7a');
  sky.addColorStop(1, body.groundPrimary || '#17384c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Upper exosphere stars
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  for (let i = 0; i < 68; i += 1) {
    const sx = ((i * 197 + body.seed) % w);
    const sy = ((i * 89 + (body.seed >> 2)) % Math.floor(h * 0.44));
    ctx.fillRect(sx, sy, i % 5 === 0 ? 2.2 : 1.3, i % 5 === 0 ? 2.2 : 1.3);
  }

  // System primary sun(s) in sky
  const sunX = w * 0.68;
  const sunY = h * 0.22;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 135);
  sunGlow.addColorStop(0, '#ffffff');
  sunGlow.addColorStop(0.25, system.starColor);
  sunGlow.addColorStop(0.6, `${system.coronaColor}55`);
  sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 135, 0, Math.PI * 2);
  ctx.fill();

  if (system.binary) {
    const bGlow = ctx.createRadialGradient(sunX + 95, sunY + 34, 6, sunX + 95, sunY + 34, 68);
    bGlow.addColorStop(0, '#ffffff');
    bGlow.addColorStop(0.35, system.secondaryStarColor || '#ffaa44');
    bGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(sunX + 95, sunY + 34, 68, 0, Math.PI * 2);
    ctx.fill();
  }

  // Giant ringed sister world hanging in the alien sky ("places in one frame")
  const moonX = w * 0.42;
  const moonY = h * 0.27;
  const moonR = 64;
  ctx.save();
  ctx.translate(moonX, moonY);
  ctx.rotate(-0.28);
  ctx.strokeStyle = 'rgba(150, 238, 245, 0.36)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, moonR * 1.95, moonR * 0.48, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  const pGrad = ctx.createRadialGradient(-22, -20, 10, 0, 0, moonR);
  pGrad.addColorStop(0, body.palette[2] || '#90e0ef');
  pGrad.addColorStop(0.55, body.palette[0] || '#164e63');
  pGrad.addColorStop(1, 'rgba(6, 16, 28, 0.92)');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.arc(0, 0, moonR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(150, 238, 245, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, moonR * 1.95, moonR * 0.48, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  // Two parallax distant mountain ridge silhouettes
  for (let layer = 0; layer < 2; layer += 1) {
    const baseH = layer === 0 ? h * 0.55 : h * 0.62;
    const amp = layer === 0 ? 95 : 64;
    ctx.fillStyle = layer === 0 ? 'rgba(8, 20, 36, 0.46)' : 'rgba(10, 26, 42, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const n = fbmNoise1D((x + layer * 340) / (layer === 0 ? 210 : 150), body.seed + layer * 71, 3);
      ctx.lineTo(x, baseH - n * amp);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  // Traversable foreground planetary regolith & subsurface strata
  const groundGrad = ctx.createLinearGradient(0, h * 0.56, 0, h);
  groundGrad.addColorStop(0, body.groundPrimary || '#183d4e');
  groundGrad.addColorStop(0.35, '#0d2233');
  groundGrad.addColorStop(1, '#050c16');
  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    ctx.lineTo(x, sampleTerrainHeight(body, x + camX));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Glowing mineral rim contour along terrain crest
  ctx.strokeStyle = body.groundAccent || '#4cf3df';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 8) {
    const ty = sampleTerrainHeight(body, x + camX);
    if (x === 0) ctx.moveTo(x, ty);
    else ctx.lineTo(x, ty);
  }
  ctx.stroke();

  // Rover tire tracks in regolith
  if (rover.tracks && rover.tracks.length > 1) {
    ctx.strokeStyle = 'rgba(114, 239, 221, 0.34)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    rover.tracks.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x - camX, pt.y);
      else ctx.lineTo(pt.x - camX, pt.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Subsurface geological contour lines
  ctx.strokeStyle = 'rgba(120, 224, 240, 0.14)';
  ctx.lineWidth = 1.2;
  for (let depth = 28; depth <= 84; depth += 28) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const wx = x + camX;
      const ty = sampleTerrainHeight(body, wx) + depth + Math.sin(wx * 0.02 + depth) * 4;
      if (x === 0) ctx.moveTo(x, ty);
      else ctx.lineTo(x, ty);
    }
    ctx.stroke();
  }

  // Landed CSV-09 Ascent Shuttle on left landing pad
  const padY = sampleTerrainHeight(body, landerX);
  ctx.save();
  ctx.translate(landerX - camX, padY);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.lineTo(-26, 2);
  ctx.moveTo(16, -12);
  ctx.lineTo(26, 2);
  ctx.stroke();

  ctx.fillStyle = '#dceef8';
  ctx.strokeStyle = '#0f2940';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(18, -16);
  ctx.lineTo(14, -8);
  ctx.lineTo(-14, -8);
  ctx.lineTo(-18, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-7, -26, 14, 9);

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#bfefff';
  ctx.textAlign = 'center';
  ctx.fillText('LANDER [Q: ORBIT]', 0, -54);
  ctx.restore();

  // Draw the 3 Surface Expedition Sites (Vents, Biosignatures, Precursor Monoliths)
  for (const site of body.surfaceSites) {
    const screenX = site.x - camX;
    if (screenX < -60 || screenX > w + 60) continue;
    const sy = sampleTerrainHeight(body, site.x);
    ctx.save();
    ctx.translate(screenX, sy);

    if (!site.collected) {
      // Vertical harmonic beacon column
      const colGrad = ctx.createLinearGradient(0, 0, 0, -135);
      const accent = site.relicUnlock || site.colonySite ? '255, 209, 102' : site.kind === 'biosample' ? '86, 242, 179' : '76, 243, 223';
      colGrad.addColorStop(0, `rgba(${accent}, 0.42)`);
      colGrad.addColorStop(1, `rgba(${accent}, 0)`);
      ctx.fillStyle = colGrad;
      ctx.fillRect(-14, -135, 28, 135);
    }

    if (site.kind === 'isotope_vein') {
      ctx.fillStyle = site.collected ? '#334155' : '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(-18, 2);
      ctx.lineTo(-8, -24);
      ctx.lineTo(0, -14);
      ctx.lineTo(9, -28);
      ctx.lineTo(19, 2);
      ctx.closePath();
      ctx.fill();
    } else if (site.kind === 'biosample') {
      ctx.strokeStyle = site.collected ? '#475569' : '#56f2b3';
      ctx.lineWidth = 3;
      for (const ox of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(ox, 0);
        ctx.quadraticCurveTo(ox * 1.4, -20, ox * 0.8, -34);
        ctx.stroke();
        ctx.fillStyle = site.collected ? '#475569' : '#7bf1a8';
        ctx.beginPath();
        ctx.arc(ox * 0.8, -36, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Precursor Relic Monolith
      ctx.fillStyle = site.collected ? '#293548' : '#1b1438';
      ctx.strokeStyle = site.collected ? '#64748b' : '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-15, 2);
      ctx.lineTo(-11, -48);
      ctx.lineTo(0, -62);
      ctx.lineTo(11, -48);
      ctx.lineTo(15, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!site.collected) {
        ctx.fillStyle = '#72efdd';
        ctx.beginPath();
        ctx.arc(0, -32, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floating site callout pill (only when cleanly inside viewport)
    if (screenX > 92 && screenX < w - 92) {
      const tagY = -78;
      ctx.fillStyle = 'rgba(5, 13, 26, 0.88)';
      ctx.strokeStyle = site.collected ? 'rgba(100, 116, 139, 0.5)' : site.relicUnlock || site.colonySite ? '#ffd166' : '#4cf3df';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-84, tagY - 14, 168, 30, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = site.collected ? '#94a3b8' : site.relicUnlock || site.colonySite ? '#ffd166' : '#ecfeff';
      ctx.fillText(site.label, 0, tagY - 1);

      ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = site.collected ? '#64748b' : '#6ef7c4';
      const rewardLabel = site.collected
        ? 'CORE LOGGED'
        : site.relicUnlock
          ? `UNLOCK ${RELIC_CATALOG[site.relicUnlock].code}`
          : site.colonySite
            ? 'DEPLOY ARK BEACON'
            : `+${site.fuelGain}t FUEL · +${site.credits} CR`;
      ctx.fillText(rewardLabel, 0, tagY + 11);
    }
    ctx.restore();
  }

  // Regolith dust puffs
  for (const d of rover.dust) {
    const t = clamp(d.life / d.maxLife, 0, 1);
    ctx.fillStyle = `rgba(180, 232, 245, ${t * 0.45})`;
    ctx.beginPath();
    ctx.arc(d.x - camX, d.y, 4.5 * (1 - t * 0.4) + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spectro-Laser Core Drill Beam when extracting a site!
  if (rover.drillTarget && (rover.drillActive || rover.drillProgress > 0.04)) {
    const tx = rover.drillTarget.x - camX;
    const ty = sampleTerrainHeight(body, rover.drillTarget.x) - 22;
    const rx = rover.x - camX;
    ctx.save();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(rx + 14, rover.y - 26);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rx + 14, rover.y - 26);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    // Spark burst + progress ring at target
    ctx.strokeStyle = '#56f2b3';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(tx, ty, 22, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * rover.drillProgress);
    ctx.stroke();
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText(`DRILLING ${Math.round(rover.drillProgress * 100)}%`, tx, ty + 36);
    ctx.restore();
  }

  // Iconic 6-Wheeled RV-4 SUNDOG Survey Rover Silhouette
  ctx.save();
  ctx.translate(rover.x - camX, rover.y);
  ctx.rotate(rover.tilt);

  // Volumetric headlight cone
  const dir = rover.vx < -8 ? -1 : 1;
  const beam = ctx.createLinearGradient(dir * 18, -6, dir * 165, 18);
  beam.addColorStop(0, 'rgba(195, 250, 255, 0.34)');
  beam.addColorStop(1, 'rgba(195, 250, 255, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(dir * 18, -8);
  ctx.lineTo(dir * 170, -34);
  ctx.lineTo(dir * 170, 28);
  ctx.closePath();
  ctx.fill();

  if (rover.jetting) {
    ctx.fillStyle = '#4cf3df';
    ctx.beginPath();
    ctx.moveTo(-10, 12);
    ctx.lineTo(0, 30);
    ctx.lineTo(10, 12);
    ctx.closePath();
    ctx.fill();
  }

  // Rocker-bogie struts
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, 4);
  ctx.lineTo(-10, -4);
  ctx.lineTo(0, 4);
  ctx.lineTo(11, -4);
  ctx.lineTo(20, 4);
  ctx.stroke();

  // Chassis cabin + gold sample containment bay + articulated sensor mast
  ctx.fillStyle = '#e2f1f8';
  ctx.strokeStyle = '#0f2940';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-22, -15, 44, 15, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-16, -12, 13, 9);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(4, -12, 13, 8);

  // Mast & Spectro-Laser head
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(10, -15);
  ctx.lineTo(14, -28);
  ctx.stroke();
  ctx.fillStyle = '#4cf3df';
  ctx.beginPath();
  ctx.arc(14, -29, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // 3 spoked wheels
  for (const wx of [-18, 0, 18]) {
    ctx.save();
    ctx.translate(wx, 10);
    ctx.rotate(rover.wheelPhase);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#7bdff2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function renderSectorJumpChart(canvas, gameState) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const { atlas, currentSystem, ship, relics, selectedChartId } = gameState;

  // Deep tactical astro-chart backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.7);
  bg.addColorStop(0, '#0a192f');
  bg.addColorStop(1, '#030813');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Map frame inside safe central area (between left & right HUD panels!)
  const mapLeft = 295;
  const mapRight = w - 335;
  const mapTop = 86;
  const mapBottom = h - 108;
  const mapW = mapRight - mapLeft;
  const mapH = mapBottom - mapTop;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 18, 36, 0.78)';
  ctx.strokeStyle = 'rgba(76, 243, 223, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(mapLeft - 24, mapTop - 26, mapW + 48, mapH + 56, 12);
  ctx.fill();
  ctx.stroke();

  // Subtle coordinate grid & frontier depth tier bands
  ctx.strokeStyle = 'rgba(76, 243, 223, 0.07)';
  ctx.lineWidth = 1;
  for (let gx = mapLeft; gx <= mapRight; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, mapTop - 16);
    ctx.lineTo(gx, mapBottom + 16);
    ctx.stroke();
  }
  for (let gy = mapTop; gy <= mapBottom; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(mapLeft - 16, gy);
    ctx.lineTo(mapRight + 16, gy);
    ctx.stroke();
  }

  const nodePos = (sys) => ({
    x: mapLeft + sys.chartX * mapW,
    y: mapTop + sys.chartY * mapH,
  });

  const sanctuaryReady = isSanctuaryReady(gameState);
  if (sanctuaryReady) {
    atlas.byId['elysium-sanctuary'].unlocked = true;
  }

  const targetId = selectedChartId && selectedChartId !== currentSystem.id
    ? selectedChartId
    : currentSystem.links[0] || 'cygnus-twin';
  const plannedHops = planOptimalJumpRoute(atlas, currentSystem.id, targetId, relics);

  // Draw hyperlane links
  const drawnPairs = new Set();
  for (const sys of atlas.systems) {
    const a = nodePos(sys);
    for (const nextId of sys.links) {
      const key = [sys.id, nextId].sort().join('--');
      if (drawnPairs.has(key)) continue;
      drawnPairs.add(key);
      const other = atlas.byId[nextId];
      if (!other) continue;
      const b = nodePos(other);
      const isPlanned = plannedHops.some(
        (hop) => (hop.from === sys.id && hop.to === nextId) || (hop.from === nextId && hop.to === sys.id)
      );
      const lockedLane = (!sys.unlocked || !other.unlocked);

      ctx.save();
      if (isPlanned) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 5]);
      } else if (lockedLane) {
        ctx.strokeStyle = 'rgba(255, 107, 107, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 6]);
      } else {
        ctx.strokeStyle = 'rgba(76, 243, 223, 0.30)';
        ctx.lineWidth = 1.8;
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      if (isPlanned) {
        const hopInfo = plannedHops.find(
          (hop) => (hop.from === sys.id && hop.to === nextId) || (hop.from === nextId && hop.to === sys.id)
        );
        if (hopInfo) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(12, 24, 42, 0.94)';
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(mx - 48, my - 10, 96, 20, 4);
          ctx.fill();
          ctx.stroke();
          ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#ffd166';
          ctx.textAlign = 'center';
          ctx.fillText(`-${hopInfo.fuelCost}t · +${hopInfo.transitDays}d`, mx, my + 3);
        }
      }
      ctx.restore();
    }
  }

  // Draw star system nodes & non-overlapping tactical tags
  gameState.chartHitboxes = [];
  for (const sys of atlas.systems) {
    const p = nodePos(sys);
    const isCurrent = sys.id === currentSystem.id;
    const isSelected = sys.id === targetId;
    const cost = computeHyperjumpCost(atlas, currentSystem.id, sys.id, relics);
    const canAfford = ship.fuel >= cost.fuelCost && cost.reachable && sys.unlocked;

    gameState.chartHitboxes.push({ id: sys.id, x: p.x, y: p.y, r: 28 });

    // Outer aura
    const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 34);
    glow.addColorStop(0, sys.starColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
    ctx.fill();

    if (isCurrent || isSelected) {
      ctx.strokeStyle = isCurrent ? '#4cf3df' : '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = sys.unlocked ? sys.starColor : '#475569';
    ctx.beginPath();
    ctx.arc(p.x, p.y, isCurrent ? 11 : 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Survey completion pips
    const totalSites = sys.bodies.length;
    const doneSites = sys.bodies.filter((b) => b.scanned).length;
    const labelOffsetY = sys.chartY < 0.25 ? 30 : -32;

    ctx.fillStyle = 'rgba(4, 12, 24, 0.9)';
    ctx.strokeStyle = isSelected ? '#ffd166' : isCurrent ? '#4cf3df' : 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(p.x - 74, p.y + labelOffsetY - 13, 148, 30, 5);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = !sys.unlocked ? '#fca5a5' : isSelected ? '#ffd166' : '#f0f9ff';
    ctx.fillText(sys.name, p.x, p.y + labelOffsetY - 1);

    ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = isCurrent ? '#4cf3df' : canAfford ? '#6ef7c4' : '#fbbf24';
    const subText = isCurrent
      ? `HERE · ${doneSites}/${totalSites} CHARTED`
      : !sys.unlocked
        ? 'LOCKED: NEED ARK-CIPHER'
        : `-${cost.fuelCost}t FUEL · +${cost.transitDays}d`;
    ctx.fillText(subText, p.x, p.y + labelOffsetY + 11);
  }

  // Bottom Route Decision Comparison Strip inside chart box
  const selSys = atlas.byId[targetId];
  if (selSys) {
    const direct = computeHyperjumpCost(atlas, currentSystem.id, selSys.id, relics);
    const routeFuel = plannedHops.reduce((s, hItem) => s + hItem.fuelCost, 0);
    const routeDays = plannedHops.reduce((s, hItem) => s + hItem.transitDays, 0);

    const barY = mapBottom - 44;
    ctx.fillStyle = 'rgba(9, 24, 44, 0.94)';
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(mapLeft - 6, barY, mapW + 12, 56, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`SELECTED DESTINATION: ${selSys.name} (${selSys.starClass})`, mapLeft + 10, barY + 20);

    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const summary = direct.reachable
      ? `DIRECT JUMP: -${direct.fuelCost}t FUEL · +${direct.transitDays} DAYS · ${direct.hazardRisk}   |   CLICK NODE AGAIN OR PRESS [J] TO HYPERJUMP`
      : plannedHops.length > 0
        ? `MULTI-HOP ROUTE (${plannedHops.length} JUMPS): -${routeFuel.toFixed(1)}t FUEL · +${routeDays.toFixed(1)} DAYS · SCOOP WAYPOINTS AVAILABLE`
        : 'LOCKED SANCTUARY — RECOVER ARK-CIPHER OR REACH 70% ARK HABITABILITY';
    ctx.fillText(summary, mapLeft + 10, barY + 41);
  }

  ctx.restore();
}
