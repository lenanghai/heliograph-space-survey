// Active Harmonic Interferometry Scanner and 28-band Absorption Spectrograph.
// Emits expanding phase rings that trigger answering echo pings and spectral decoding on bodies.

import { clamp } from './rng.js';

export const SPECTRAL_BANDS = ['H2O', 'Fe/Ir', 'Ψ-WAVE', 'CH4/O2', 'RELIC'];

export function createScannerSystem() {
  return {
    pulses: [],
    echoes: [],
    cooldown: 0,
    maxRange: 920,
    activeTargetId: null,
    lockProgress: 0,
    liveSpectrum: new Array(28).fill(0.08),
    targetElements: [0.2, 0.2, 0.2, 0.2, 0.2],
    lastAnswerText: 'PASSIVE INTERFEROMETRY · PRESS [SPACE] TO PING SECTOR',
  };
}

export function emitHarmonicPulse(gameState) {
  const { scanner, ship, audio } = gameState;
  if (scanner.cooldown > 0.05) return false;
  const rangeBonus = gameState.upgrades.scannerTier * 180 + (gameState.relics.phaseDrive ? 140 : 0);
  const maxRadius = scanner.maxRange + rangeBonus;
  scanner.pulses.push({
    x: ship.x,
    y: ship.y,
    radius: 26,
    maxRadius,
    speed: 640,
    alpha: 1,
    hitIds: new Set(),
  });
  scanner.cooldown = 1.35;
  scanner.lastAnswerText = 'HARMONIC WAVEFRONT EXPANDING — AWAITING ECHO RETURNS...';
  if (audio) audio.playScanPulse();
  return true;
}

export function decodeSpectralSignature(body, phaseTime = 0) {
  const base = body?.spectrum || [0.35, 0.45, 0.3, 0.4, 0.25];
  const bars = [];
  for (let i = 0; i < 28; i += 1) {
    const t = i / 27;
    const idx = Math.min(4, Math.floor(t * 5));
    const nextIdx = Math.min(4, idx + 1);
    const local = t * 5 - idx;
    const peak = base[idx] * (1 - local) + base[nextIdx] * local;
    const harmonic = 0.09 * Math.sin(phaseTime * 4.6 + i * 0.85) + 0.05 * Math.cos(phaseTime * 2.3 - i * 1.4);
    bars.push(clamp(peak * 0.86 + harmonic + 0.08, 0.06, 0.99));
  }
  return bars;
}

export function completeOrbitalScan(gameState, body) {
  if (body.scanned) return null;
  body.scanned = true;
  body.revealed = true;
  const creditGain = Math.round(body.credits * 0.55);
  gameState.credits += creditGain;
  const habGain = body.landable ? Math.max(3, Math.round((body.habitabilityGain || 6) * 0.35)) : 0;
  gameState.arkHabitability = clamp(gameState.arkHabitability + habGain, 0, 100);

  const nextMoveHint = body.fuelScoopRate
    ? `Skim ${body.name} upper corona (${Math.round(body.radius + 26)}-${Math.round(body.radius + 95)}m) for +${body.fuelScoopRate}t/s Fuel.`
    : body.relicUnlock
      ? `PRECURSOR VAULT DETECTED — Land Rover [E] to recover relic module!`
      : body.landable
        ? `3 surface expedition sites mapped — approach orbit & press [E] to deploy Rover.`
        : body.lore;

  const entry = {
    id: `orb-${body.id}`,
    systemName: gameState.currentSystem.name,
    title: `${body.name} (Orbital Scan)`,
    category: body.classLabel,
    credits: creditGain,
    finding: body.lore,
    impact: nextMoveHint,
    day: Math.floor(gameState.missionDays),
  };
  gameState.discoveryLog.unshift(entry);
  if (gameState.audio) gameState.audio.playDiscoveryChord();
  return entry;
}

export function stepScannerWaves(gameState, dt) {
  const { scanner, ship, currentSystem } = gameState;
  scanner.cooldown = Math.max(0, scanner.cooldown - dt);

  for (let i = scanner.pulses.length - 1; i >= 0; i -= 1) {
    const p = scanner.pulses[i];
    p.radius += p.speed * dt;
    p.alpha = clamp(1 - p.radius / p.maxRadius, 0, 1);

    for (const body of currentSystem.bodies) {
      if (p.hitIds.has(body.id)) continue;
      const d = Math.hypot(body.x - p.x, body.y - p.y);
      if (p.radius >= d - body.radius * 0.5) {
        p.hitIds.add(body.id);
        const wasCloaked = !body.revealed;
        body.revealed = true;
        body.echoTimer = 2.6;
        scanner.echoes.push({
          x: body.x,
          y: body.y,
          targetShip: true,
          radius: body.radius + 8,
          maxRadius: Math.min(320, body.radius + 185),
          alpha: 1,
          color: body.relicUnlock ? '#ffd166' : body.fuelScoopRate ? '#4cc9f0' : '#56f2b3',
          label: wasCloaked ? `CLOAKED SIGNAL UNMASKED: ${body.name}` : `${body.name} ECHO LOCKED`,
        });
        scanner.lastAnswerText = wasCloaked
          ? `SIGNAL ANSWERED: ${body.name} UNMASKED (${Math.round(d)}m)`
          : `ECHO RETURN: ${body.name} · ${body.classLabel}`;
        if (gameState.audio) gameState.audio.playEchoPing(body.relicUnlock ? 740 : 520);
      }
    }

    if (p.radius >= p.maxRadius) {
      scanner.pulses.splice(i, 1);
    }
  }

  for (let i = scanner.echoes.length - 1; i >= 0; i -= 1) {
    const e = scanner.echoes[i];
    e.radius += 155 * dt;
    e.alpha = clamp(1 - e.radius / e.maxRadius, 0, 1);
    if (e.alpha <= 0.02) scanner.echoes.splice(i, 1);
  }

  let nearest = null;
  let nearestDist = Infinity;
  const passiveLockDist = 310 + gameState.upgrades.scannerTier * 55;
  for (const body of currentSystem.bodies) {
    if (body.echoTimer > 0) body.echoTimer = Math.max(0, body.echoTimer - dt);
    if (!body.revealed) continue;
    const dist = Math.hypot(body.x - ship.x, body.y - ship.y) - body.radius;
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = body;
    }
  }

  if (nearest && nearestDist <= passiveLockDist) {
    scanner.activeTargetId = nearest.id;
    scanner.targetElements = nearest.spectrum || [0.5, 0.5, 0.5, 0.5, 0.5];
    scanner.liveSpectrum = decodeSpectralSignature(nearest, gameState.elapsed);
    if (!nearest.scanned) {
      scanner.lockProgress = clamp(scanner.lockProgress + dt * 0.68, 0, 1);
      if (scanner.lockProgress >= 1) {
        const entry = completeOrbitalScan(gameState, nearest);
        scanner.lockProgress = 0;
        if (entry) {
          gameState.activeBanner = {
            kicker: `ORBITAL SPECTROGRAPH COMPLETE · +${entry.credits} CR`,
            title: nearest.name,
            subtitle: nearest.classLabel,
            body: entry.finding,
            impact: entry.impact,
            timer: 6.5,
            tone: nearest.relicUnlock ? 'gold' : 'cyan',
          };
        }
      }
    } else {
      scanner.lockProgress = 1;
    }
  } else {
    scanner.activeTargetId = null;
    scanner.lockProgress = Math.max(0, scanner.lockProgress - dt * 0.9);
    scanner.liveSpectrum = decodeSpectralSignature(null, gameState.elapsed);
  }
}
