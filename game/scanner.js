// Active radial pulse scanner, signal lock-on telemetry, orbital survey progression,
// and persistent Discovery Log for HELIOGRAPH: Deep Sector Survey.

import { UPGRADE_CATALOG } from './ship.js';

/** Create scanner & discovery tracking state. */
export function createScannerState() {
  return {
    pulses: [], // Active expanding radial waves { x, y, radius, maxRadius, alpha, hits: Set }
    cooldown: 0,
    activeTarget: null, // Body currently inside orbital survey radius
    lockedSignals: [], // Recently pinged signals { body, ttl, bearing, dist }
    discoveryLog: [], // Ordered list of logged scientific findings
    activeDiscoveryCard: null, // Currently displayed discovery popup { body, creditsEarned, bonusText, upgradeHint, timer }
    recentAlerts: [], // Short telemetry toast queue
    totalDataEarned: 0,
  };
}

/** Trigger an expanding radial sonar pulse from the ship's current position. */
export function triggerPulseScan(scanner, ship, audio) {
  if (scanner.cooldown > 0) return false;
  scanner.cooldown = 1.65;
  scanner.pulses.push({
    x: ship.x,
    y: ship.y,
    radius: 26,
    maxRadius: ship.specs.scanRange,
    alpha: 1.0,
    hits: new Set(),
  });
  if (audio) audio.playScannerPing();
  return true;
}

/** Return the cheapest upgrade the player can currently afford, or null. */
export function getReadyUpgradeHint(ship) {
  for (const item of UPGRADE_CATALOG) {
    const level = ship.upgrades[item.id];
    if (level < item.maxLevel) {
      const cost = item.costs[level];
      if (ship.credits >= cost) {
        return `${item.name} Mk ${level + 1} READY (${cost} CR)`;
      }
    }
  }
  return null;
}

/** Record a completed orbital survey into the Discovery Log and award credits/bonuses. */
export function completeBodySurvey(scanner, ship, body, audio, showCard = true) {
  if (body.surveyed) return;
  body.discovered = true;
  body.surveyed = true;
  body.surveyProgress = 1;

  ship.credits += body.credits;
  scanner.totalDataEarned += body.credits;

  let bonusText = '';
  if (body.o2Bonus) {
    ship.o2 = Math.min(ship.maxO2, ship.o2 + body.o2Bonus);
    bonusText = `+${body.o2Bonus}% O2 RESERVE REPLENISHED`;
  } else if (body.fuelScoop) {
    bonusText = 'CORONA FUEL SKIMMING CALIBRATED';
  } else if (body.ring === 'outer') {
    bonusText = 'FRONTIER TELEMETRY AMPLIFIED';
  }

  const entry = {
    id: body.id,
    name: body.name,
    classification: body.classification,
    ring: body.ring.toUpperCase(),
    credits: body.credits,
    finding: body.finding,
    bonusText,
    order: scanner.discoveryLog.length + 1,
  };
  scanner.discoveryLog.unshift(entry);

  const upgradeHint = getReadyUpgradeHint(ship);
  if (showCard) {
    scanner.activeDiscoveryCard = {
      body,
      entry,
      upgradeHint,
      timer: 7.5,
    };
  }
  if (audio) audio.playDiscoveryChime();
}

/** Update expanding scan pulses, detect cloaked signals, and progress orbital surveys. */
export function updateScanner(scanner, ship, bodies, dt, audio) {
  if (scanner.cooldown > 0) {
    scanner.cooldown = Math.max(0, scanner.cooldown - dt);
  }

  // Advance expanding sonar waves and ping bodies as the wave front crosses them.
  for (let i = scanner.pulses.length - 1; i >= 0; i--) {
    const pulse = scanner.pulses[i];
    const prevR = pulse.radius;
    pulse.radius += 560 * dt;
    pulse.alpha = Math.max(0, 1 - pulse.radius / pulse.maxRadius);

    for (const body of bodies) {
      if (body.isHomeBase || pulse.hits.has(body.id)) continue;
      const dist = Math.hypot(body.x - pulse.x, body.y - pulse.y);
      if (dist >= prevR - body.radius && dist <= pulse.radius + body.radius) {
        pulse.hits.add(body.id);
        body.pingAlpha = 1.0;

        const wasCloaked = body.cloaked && !body.discovered;
        if (wasCloaked) {
          body.discovered = true;
          scanner.recentAlerts.unshift({
            text: `CLOAKED SIGNAL LOCKED: ${body.name.toUpperCase()}`,
            ttl: 4.5,
          });
        }

        const existing = scanner.lockedSignals.find((s) => s.body.id === body.id);
        const bearing = Math.atan2(body.y - ship.y, body.x - ship.x);
        if (existing) {
          existing.ttl = 6.0;
          existing.dist = dist;
          existing.bearing = bearing;
        } else {
          scanner.lockedSignals.push({
            body,
            ttl: 6.0,
            dist,
            bearing,
            newlyRevealed: wasCloaked,
          });
        }
        if (audio) audio.playSignalEcho(wasCloaked);
      }
    }

    if (pulse.radius >= pulse.maxRadius) {
      scanner.pulses.splice(i, 1);
    }
  }

  // Decay ping highlights & signal lock arcs
  for (const body of bodies) {
    if (body.pingAlpha > 0) body.pingAlpha = Math.max(0, body.pingAlpha - dt * 0.55);
  }
  for (let i = scanner.lockedSignals.length - 1; i >= 0; i--) {
    const sig = scanner.lockedSignals[i];
    sig.ttl -= dt;
    sig.dist = Math.hypot(sig.body.x - ship.x, sig.body.y - ship.y);
    sig.bearing = Math.atan2(sig.body.y - ship.y, sig.body.x - ship.x);
    if (sig.ttl <= 0) scanner.lockedSignals.splice(i, 1);
  }

  // Proximity orbital survey progression
  scanner.activeTarget = null;
  let closestUnsurveyed = null;
  let closestDist = Infinity;

  for (const body of bodies) {
    if (body.isHomeBase || body.surveyed) continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
    if (dist <= body.surveyRadius && dist < closestDist) {
      closestDist = dist;
      closestUnsurveyed = body;
    }
  }

  if (closestUnsurveyed) {
    closestUnsurveyed.discovered = true;
    scanner.activeTarget = closestUnsurveyed;
    const step = (dt * ship.specs.surveyRate) / closestUnsurveyed.surveyTime;
    closestUnsurveyed.surveyProgress = Math.min(1, closestUnsurveyed.surveyProgress + step);
    if (closestUnsurveyed.surveyProgress >= 1) {
      completeBodySurvey(scanner, ship, closestUnsurveyed, audio, true);
    }
  }

  // Discovery card countdown
  if (scanner.activeDiscoveryCard && scanner.activeDiscoveryCard.timer > 0) {
    scanner.activeDiscoveryCard.timer -= dt;
    if (scanner.activeDiscoveryCard.timer <= 0) {
      scanner.activeDiscoveryCard = null;
    }
  }

  // Trim alert feed
  for (let i = scanner.recentAlerts.length - 1; i >= 0; i--) {
    scanner.recentAlerts[i].ttl -= dt;
    if (scanner.recentAlerts[i].ttl <= 0) scanner.recentAlerts.splice(i, 1);
  }
  if (scanner.recentAlerts.length > 3) scanner.recentAlerts.length = 3;
}
