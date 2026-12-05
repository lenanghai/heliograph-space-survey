// Playable RV-4 SUNDOG 6-wheel Planetary Surface Rover expedition system.
// Generates deterministic FBM crater/ridge terrain, thermal vents, and laser core-drilling sites.

import { fbmNoise1D, clamp } from './rng.js';
import { unlockRelicCapability } from './sector-atlas.js';

export const SURFACE_SPAN = 1680;

export function sampleTerrainHeight(body, worldX) {
  const nx = worldX / 175;
  const macro = fbmNoise1D(nx, body.seed % 9973, 4);
  const ridge = Math.abs(fbmNoise1D(nx * 2.1 + 11.4, (body.seed >> 3) % 8191, 3) - 0.5) * 2;
  const baseLine = 575;
  const amp = body.kind === 'volcanic' ? 92 : body.kind === 'crystal_world' ? 86 : 68;
  return baseLine - (macro * 0.72 + ridge * 0.28) * amp;
}

export function sampleTerrainSlope(body, worldX) {
  const h1 = sampleTerrainHeight(body, worldX - 8);
  const h2 = sampleTerrainHeight(body, worldX + 8);
  return Math.atan2(h2 - h1, 16);
}

export function enterPlanetarySurface(gameState, body) {
  if (!body || !body.landable) return false;
  body.revealed = true;
  body.scanned = true;
  body.landedCount += 1;
  const startX = 150;
  const startY = sampleTerrainHeight(body, startX) - 18;

  gameState.surface = {
    body,
    system: gameState.currentSystem,
    landerX: 108,
    camX: 0,
    rover: {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      tilt: sampleTerrainSlope(body, startX),
      wheelPhase: 0,
      grounded: true,
      jetting: false,
      drillActive: false,
      drillTarget: null,
      drillProgress: 0,
      dust: [],
      tracks: [],
    },
  };
  gameState.mode = 'surface';
  if (gameState.audio) gameState.audio.playEchoPing(420);
  return true;
}

export function exitSurfaceToOrbit(gameState) {
  if (gameState.mode !== 'surface' || !gameState.surface) return;
  const body = gameState.surface.body;
  gameState.ship.x = body.x - (body.radius + 54);
  gameState.ship.y = body.y + 24;
  gameState.ship.vx = 14;
  gameState.ship.vy = -28;
  gameState.mode = 'space';
}

export function collectSurfaceSample(gameState, body, site) {
  if (site.collected) return null;
  site.collected = true;
  const drillMult = gameState.relics.coreDrill ? 1.5 : 1.0;
  const fuelGain = Math.round(site.fuelGain * drillMult * 10) / 10;
  const hullGain = Math.round(site.hullGain * drillMult);
  const creditGain = Math.round(site.credits * drillMult);
  const habGain = site.habitabilityGain || 0;

  gameState.ship.fuel = clamp(gameState.ship.fuel + fuelGain, 0, gameState.ship.maxFuel);
  gameState.ship.hull = clamp(gameState.ship.hull + hullGain, 0, gameState.ship.maxHull);
  gameState.credits += creditGain;
  gameState.arkHabitability = clamp(gameState.arkHabitability + habGain, 0, 100);
  gameState.missionDays += 0.35;

  let unlockedRelic = null;
  if (site.relicUnlock) {
    unlockedRelic = unlockRelicCapability(gameState, site.relicUnlock);
  } else {
    unlockRelicCapability(gameState, '__check__');
  }
  if (gameState.arkHabitability >= 70) {
    const sanctuary = gameState.atlas.byId['elysium-sanctuary'];
    if (sanctuary) sanctuary.unlocked = true;
  }

  if (site.colonySite) {
    gameState.colonyFounded = true;
  }

  const impactText = unlockedRelic
    ? `NEXT MOVE CHANGED: ${unlockedRelic.name} -> ${unlockedRelic.effectText}`
    : site.colonySite
      ? 'NEW HELIOS COLONY CHARTER COMPLETE — Sector Sanctuary established!'
      : `+${fuelGain}t Fuel synthesized${habGain > 0 ? ` · +${habGain}% Ark Habitability` : ''}`;

  const logEntry = {
    id: site.id,
    systemName: gameState.currentSystem.name,
    title: `${body.name} · ${site.label}`,
    category: unlockedRelic ? `RELIC TECH · ${unlockedRelic.code}` : 'ROVER CORE SAMPLE',
    credits: creditGain,
    finding: site.summary,
    impact: impactText,
    day: Math.floor(gameState.missionDays),
  };
  gameState.discoveryLog.unshift(logEntry);

  gameState.activeBanner = {
    kicker: unlockedRelic
      ? `PRECURSOR RELIC RECOVERED · +${creditGain} CR`
      : site.colonySite
        ? `ARK SANCTUARY FOUNDED · +${creditGain} CR`
        : `SURFACE CORE EXTRACTED · +${creditGain} CR`,
    title: unlockedRelic ? unlockedRelic.name : `${body.name}: ${site.label}`,
    subtitle: body.classLabel,
    body: site.summary,
    impact: impactText,
    timer: 7.5,
    tone: unlockedRelic || site.colonySite ? 'gold' : 'emerald',
  };

  if (gameState.audio) gameState.audio.playDiscoveryChord();
  return logEntry;
}

export function stepSurfaceRover(gameState, dt, input) {
  const surf = gameState.surface;
  if (!surf) return;
  const { body, rover } = surf;

  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = moveDir * 148;
  rover.vx += (targetVx - rover.vx) * Math.min(1, dt * 6.5);
  rover.x = clamp(rover.x + rover.vx * dt, 70, SURFACE_SPAN - 70);
  rover.wheelPhase += rover.vx * dt * 0.16;

  const groundY = sampleTerrainHeight(body, rover.x) - 16;
  if (input.up && rover.grounded) {
    rover.vy = -175;
    rover.grounded = false;
    rover.jetting = true;
  } else if (input.up && rover.vy < 40) {
    rover.vy -= 95 * dt;
    rover.jetting = true;
  } else {
    rover.jetting = false;
  }

  rover.vy += 320 * dt;
  rover.y += rover.vy * dt;
  if (rover.y >= groundY) {
    rover.y = groundY;
    rover.vy = 0;
    rover.grounded = true;
  }

  const targetTilt = sampleTerrainSlope(body, rover.x);
  rover.tilt += (targetTilt - rover.tilt) * Math.min(1, dt * 9);
  surf.camX = clamp(rover.x - 560, 0, SURFACE_SPAN - 1280);

  if (Math.abs(rover.vx) > 18 && rover.grounded) {
    if (rover.tracks.length === 0 || Math.abs(rover.tracks[rover.tracks.length - 1].x - rover.x) > 14) {
      rover.tracks.push({ x: rover.x, y: sampleTerrainHeight(body, rover.x) + 2 });
      if (rover.tracks.length > 65) rover.tracks.shift();
    }
    rover.dust.push({
      x: rover.x - Math.sign(rover.vx) * 20,
      y: rover.y + 13,
      vx: -rover.vx * 0.28 + (Math.sin(gameState.elapsed * 29) * 18),
      vy: -24 - Math.abs(Math.cos(gameState.elapsed * 19)) * 22,
      life: 0.45,
      maxLife: 0.45,
    });
  }
  for (let i = rover.dust.length - 1; i >= 0; i -= 1) {
    const p = rover.dust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) rover.dust.splice(i, 1);
  }

  // Locate nearest uncollected surface site for Spectro-Laser Core Drill
  let nearestSite = null;
  let nearestDx = Infinity;
  for (const site of body.surfaceSites) {
    if (site.collected) continue;
    const dx = Math.abs(site.x - rover.x);
    if (dx < nearestDx) {
      nearestDx = dx;
      nearestSite = site;
    }
  }

  const drillReach = gameState.relics.coreDrill ? 135 : 98;
  if (nearestSite && nearestDx <= drillReach) {
    rover.drillTarget = nearestSite;
    const autoOrHeld = input.drill || Math.abs(rover.vx) < 18;
    if (autoOrHeld) {
      rover.drillActive = true;
      const speed = gameState.relics.coreDrill ? 1.15 : 0.78;
      rover.drillProgress = clamp(rover.drillProgress + dt * speed, 0, 1);
      if (rover.drillProgress >= 1) {
        collectSurfaceSample(gameState, body, nearestSite);
        rover.drillProgress = 0;
        rover.drillActive = false;
      }
    } else {
      rover.drillActive = false;
      rover.drillProgress = Math.max(0, rover.drillProgress - dt * 0.4);
    }
  } else {
    rover.drillTarget = null;
    rover.drillActive = false;
    rover.drillProgress = Math.max(0, rover.drillProgress - dt * 0.6);
  }

  gameState.missionDays += dt * 0.012;
}
