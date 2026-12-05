// Newtonian inertial spaceflight, RCS drift dynamics, multi-body gravity trajectory prediction,
// coronal gas-giant fuel scooping, hazard exposure, and inter-system hyperjumps.

import { clamp, wrapAngle } from './rng.js';
import { computeHyperjumpCost, isSanctuaryReady } from './sector-atlas.js';

export const UPGRADE_TRACKS = [
  {
    key: 'driveTier',
    name: 'Fusion Torch Thrusters',
    costs: [0, 260, 520],
    desc: ['Mk I Standard Torch', 'Mk II High-Isp Nozzle (+24% thrust, -14% burn)', 'Mk III Magneto-Plasma Drive (+48% thrust, -26% burn)'],
  },
  {
    key: 'tankTier',
    name: 'Cryo-Deuterium Tanks',
    costs: [0, 240, 480],
    desc: ['100t Reserve Tank', '135t Extended Saddle Tanks', '170t Deep-Reach Cryo Cells'],
  },
  {
    key: 'shieldTier',
    name: 'Ablative Hull Matrix',
    costs: [0, 280, 560],
    desc: ['Standard Composite', 'Reinforced Whipple Plating (-25% hazard dmg)', 'Regenerative Lattice Hull (-45% hazard dmg)'],
  },
  {
    key: 'scannerTier',
    name: 'Interferometry Array',
    costs: [0, 250, 500],
    desc: ['920m Harmonic Dish', '1100m Phased Baseline', '1280m Deep-Core Array'],
  },
];

export function createExplorerShip() {
  return {
    x: -360,
    y: 150,
    vx: 46,
    vy: -28,
    angle: -0.45,
    angVel: 0,
    fuel: 88,
    maxFuel: 100,
    hull: 96,
    maxHull: 100,
    flightAssist: false, // false = pure Newtonian drift (shows slip vector!), true = damped assist
    thrusting: 0,
    retro: 0,
    rcsTurn: 0,
    scoopActive: null,
    hazardActive: null,
    autopilotTarget: null,
    plumeParticles: [],
    rcsPuffs: [],
    slipAngle: 0,
    speed: 0,
    fuelBurnRate: 0,
  };
}

export function syncShipUpgradeCaps(gameState) {
  const { ship, upgrades } = gameState;
  const newMaxFuel = 100 + upgrades.tankTier * 35;
  if (newMaxFuel > ship.maxFuel) {
    ship.fuel += newMaxFuel - ship.maxFuel;
  }
  ship.maxFuel = newMaxFuel;
  ship.fuel = clamp(ship.fuel, 0, ship.maxFuel);
}

export function purchaseShipUpgrade(gameState, trackKey) {
  const track = UPGRADE_TRACKS.find((t) => t.key === trackKey);
  if (!track) return false;
  const cur = gameState.upgrades[trackKey] || 0;
  if (cur >= 2) return false;
  const cost = track.costs[cur + 1];
  if (gameState.credits < cost) return false;
  gameState.credits -= cost;
  gameState.upgrades[trackKey] = cur + 1;
  syncShipUpgradeCaps(gameState);
  if (gameState.audio) gameState.audio.playDiscoveryChord();
  return true;
}

export function toggleFlightAssist(ship) {
  ship.flightAssist = !ship.flightAssist;
  return ship.flightAssist;
}

function computeGravityAt(system, x, y) {
  let gx = 0;
  let gy = 0;
  const starMass = system.starRadius * 285;
  const ds = Math.max(system.starRadius * 1.35, Math.hypot(x, y));
  const fStar = starMass / (ds * ds);
  gx += (-x / ds) * fStar;
  gy += (-y / ds) * fStar;

  for (const body of system.bodies) {
    if (!body.revealed && body.cloaked) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const d = Math.max(body.radius * 1.3, Math.hypot(dx, dy));
    if (d < 460) {
      const fBody = (body.radius * 145) / (d * d);
      gx += (dx / d) * fBody;
      gy += (dy / d) * fBody;
    }
  }
  return { gx, gy };
}

export function predictGravityTrajectory(system, ship, steps = 46, stepDt = 0.16) {
  const pts = [];
  let px = ship.x;
  let py = ship.y;
  let pvx = ship.vx;
  let pvy = ship.vy;
  let minStarDist = Infinity;

  for (let i = 0; i < steps; i += 1) {
    const { gx, gy } = computeGravityAt(system, px, py);
    pvx += gx * stepDt;
    pvy += gy * stepDt;
    if (ship.flightAssist) {
      pvx *= 1 - 0.12 * stepDt;
      pvy *= 1 - 0.12 * stepDt;
    }
    px += pvx * stepDt;
    py += pvy * stepDt;
    const dStar = Math.hypot(px, py);
    if (dStar < minStarDist) minStarDist = dStar;
    pts.push({ x: px, y: py, speed: Math.hypot(pvx, pvy), step: i });
  }
  return { points: pts, minStarDist };
}

export function estimateInSystemLeg(ship, targetX, targetY, upgrades, relics) {
  const dist = Math.hypot(targetX - ship.x, targetY - ship.y);
  const eff = (1 - upgrades.driveTier * 0.13) * (relics.phaseDrive ? 0.85 : 1);
  const fuelNeeded = Math.round(clamp((dist / 135) * eff, 0.6, 48) * 10) / 10;
  const hoursNeeded = Math.round(clamp(dist / 95, 0.4, 18) * 10) / 10;
  return { dist: Math.round(dist), fuelNeeded, hoursNeeded };
}

export function stepShipFlightPhysics(gameState, dt, input) {
  const { ship, currentSystem, upgrades, relics } = gameState;
  const turnSpeed = 3.2;
  let turnCmd = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let thrustCmd = input.up ? 1 : 0;
  let retroCmd = input.down ? 1 : 0;

  if (turnCmd !== 0 || thrustCmd !== 0 || retroCmd !== 0) {
    ship.autopilotTarget = null;
  } else if (ship.autopilotTarget) {
    const dx = ship.autopilotTarget.x - ship.x;
    const dy = ship.autopilotTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 68) {
      ship.autopilotTarget = null;
      ship.vx *= 0.85;
      ship.vy *= 0.85;
    } else {
      const desired = Math.atan2(dy, dx);
      const diff = wrapAngle(desired - ship.angle);
      turnCmd = clamp(diff * 2.4, -1, 1);
      const curSpeed = Math.hypot(ship.vx, ship.vy);
      if (Math.abs(diff) < 0.55 && curSpeed < Math.min(215, dist * 0.62)) {
        thrustCmd = 0.85;
      } else if (dist < 160 && curSpeed > 85) {
        retroCmd = 0.7;
      }
    }
  }

  ship.rcsTurn = turnCmd;
  ship.angle = wrapAngle(ship.angle + turnCmd * turnSpeed * dt);

  // Advance celestial orbits & hazard sweeps
  currentSystem.pulsarAngle = wrapAngle(currentSystem.pulsarAngle + dt * 0.58);
  currentSystem.flarePhase += dt * 0.75;
  for (const body of currentSystem.bodies) {
    body.orbitAngle = wrapAngle(body.orbitAngle + body.orbitSpeed * dt * 0.45);
    body.x = Math.cos(body.orbitAngle) * body.orbitRadius;
    body.y = Math.sin(body.orbitAngle) * body.orbitRadius;
  }

  // Main fusion torch & fuel consumption
  const driveMult = 1 + upgrades.driveTier * 0.24;
  const burnEff = 1 - upgrades.driveTier * 0.13;
  const accel = 168 * driveMult;
  ship.fuelBurnRate = 0;

  if (thrustCmd > 0 && ship.fuel > 0.05) {
    const ax = Math.cos(ship.angle) * accel * thrustCmd;
    const ay = Math.sin(ship.angle) * accel * thrustCmd;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    const burn = 3.1 * burnEff * thrustCmd * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.fuelBurnRate = 3.1 * burnEff * thrustCmd;
    ship.thrusting = thrustCmd;
  } else {
    ship.thrusting = 0;
  }

  if (retroCmd > 0 && ship.fuel > 0.05) {
    ship.vx -= Math.cos(ship.angle) * accel * 0.58 * retroCmd * dt;
    ship.vy -= Math.sin(ship.angle) * accel * 0.58 * retroCmd * dt;
    const burn = 1.6 * burnEff * retroCmd * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.fuelBurnRate += 1.6 * burnEff * retroCmd;
    ship.retro = retroCmd;
  } else {
    ship.retro = 0;
  }

  // Gravitational pull from star & nearby planets
  const { gx, gy } = computeGravityAt(currentSystem, ship.x, ship.y);
  ship.vx += gx * dt;
  ship.vy += gy * dt;

  if (ship.flightAssist) {
    ship.vx *= Math.max(0, 1 - 0.62 * dt);
    ship.vy *= Math.max(0, 1 - 0.62 * dt);
  } else {
    ship.vx *= Math.max(0, 1 - 0.035 * dt);
    ship.vy *= Math.max(0, 1 - 0.035 * dt);
  }

  const maxSpeed = 290 + upgrades.driveTier * 35;
  const curSpd = Math.hypot(ship.vx, ship.vy);
  if (curSpd > maxSpeed) {
    ship.vx = (ship.vx / curSpd) * maxSpeed;
    ship.vy = (ship.vy / curSpd) * maxSpeed;
  }

  ship.x = clamp(ship.x + ship.vx * dt, -1280, 1280);
  ship.y = clamp(ship.y + ship.vy * dt, -1280, 1280);
  ship.speed = Math.hypot(ship.vx, ship.vy);
  ship.slipAngle = ship.speed > 8 ? wrapAngle(Math.atan2(ship.vy, ship.vx) - ship.angle) : 0;

  // Mission clock advances with flight
  gameState.missionDays += dt * 0.022;

  // Spawn plasma plume & RCS drift puffs
  if (ship.thrusting > 0.05) {
    for (let i = 0; i < 2; i += 1) {
      const spread = ((i === 0 ? -1 : 1) * 0.14) + Math.sin(gameState.elapsed * 37 + i) * 0.08;
      const tailAng = ship.angle + Math.PI + spread;
      ship.plumeParticles.push({
        x: ship.x - Math.cos(ship.angle) * 20 + Math.sin(ship.angle) * (i === 0 ? -6 : 6),
        y: ship.y - Math.sin(ship.angle) * 20 - Math.cos(ship.angle) * (i === 0 ? -6 : 6),
        vx: ship.vx * 0.35 + Math.cos(tailAng) * (115 + ship.thrusting * 60),
        vy: ship.vy * 0.35 + Math.sin(tailAng) * (115 + ship.thrusting * 60),
        life: 0.48,
        maxLife: 0.48,
        size: 4.5 + ship.thrusting * 2.5,
      });
    }
  }
  if (Math.abs(ship.rcsTurn) > 0.15 || ship.retro > 0.1) {
    const sideAng = ship.angle + (ship.rcsTurn > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    ship.rcsPuffs.push({
      x: ship.x + Math.cos(ship.angle) * 14,
      y: ship.y + Math.sin(ship.angle) * 14,
      vx: ship.vx * 0.5 + Math.cos(sideAng) * 55,
      vy: ship.vy * 0.5 + Math.sin(sideAng) * 55,
      life: 0.28,
      maxLife: 0.28,
    });
  }

  for (let i = ship.plumeParticles.length - 1; i >= 0; i -= 1) {
    const p = ship.plumeParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.plumeParticles.splice(i, 1);
  }
  for (let i = ship.rcsPuffs.length - 1; i >= 0; i -= 1) {
    const p = ship.rcsPuffs[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.rcsPuffs.splice(i, 1);
  }

  // Check gas-giant coronal fuel skimming & station docking
  ship.scoopActive = null;
  ship.dockedHub = null;
  ship.orbitBody = null;

  for (const body of currentSystem.bodies) {
    if (!body.revealed) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y);
    const alt = d - body.radius;

    if (body.stationHub && alt < 65) {
      ship.dockedHub = body;
      ship.fuel = clamp(ship.fuel + 26 * dt, 0, ship.maxFuel);
      ship.hull = clamp(ship.hull + 14 * dt, 0, ship.maxHull);
    } else if (body.fuelScoopRate && alt > 18 && alt < 105) {
      const scoopMult = relics.ramScoop ? 1.75 : 1.0;
      const gain = body.fuelScoopRate * scoopMult * dt;
      ship.fuel = clamp(ship.fuel + gain, 0, ship.maxFuel);
      ship.scoopActive = { body, rate: Math.round(body.fuelScoopRate * scoopMult * 10) / 10 };
    }

    if (body.landable && alt < 96) {
      ship.orbitBody = body;
    }
    if (alt < 4) {
      const pushAng = Math.atan2(ship.y - body.y, ship.x - body.x);
      ship.x = body.x + Math.cos(pushAng) * (body.radius + 6);
      ship.y = body.y + Math.sin(pushAng) * (body.radius + 6);
      ship.vx *= -0.35;
      ship.vy *= -0.35;
      ship.hull = Math.max(8, ship.hull - 5);
    }
  }

  // Stellar corona & Pulsar beam hazard checks
  ship.hazardActive = null;
  const starDist = Math.hypot(ship.x, ship.y);
  const shieldMult = (1 - upgrades.shieldTier * 0.22) * (relics.cryoShield ? 0.3 : 1.0);

  if (starDist < currentSystem.starRadius + 78) {
    ship.hazardActive = 'STELLAR CORONA HEAT';
    ship.hull = Math.max(1, ship.hull - 14 * shieldMult * dt);
    if (relics.ramScoop) {
      ship.fuel = clamp(ship.fuel + 9.5 * dt, 0, ship.maxFuel);
    }
  } else if (currentSystem.hazardKind === 'pulsar') {
    const shipAng = Math.atan2(ship.y, ship.x);
    const diffA = Math.abs(wrapAngle(shipAng - currentSystem.pulsarAngle));
    const diffB = Math.abs(wrapAngle(shipAng - (currentSystem.pulsarAngle + Math.PI)));
    if ((diffA < 0.19 || diffB < 0.19) && starDist > currentSystem.starRadius + 30) {
      ship.hazardActive = relics.cryoShield ? 'PULSAR BEAM (SHIELDED)' : 'MAGNETAR RADIATION BEAM';
      ship.hull = Math.max(1, ship.hull - 15 * shieldMult * dt);
    }
  } else if (currentSystem.hazardKind === 'flare') {
    const surge = Math.sin(currentSystem.flarePhase);
    if (surge > 0.78 && starDist < 680) {
      ship.hazardActive = relics.cryoShield ? 'SOLAR FLARE (MITIGATED)' : 'CORONAL FLARE SURGE';
      ship.hull = Math.max(1, ship.hull - 8.5 * shieldMult * dt);
    }
  }

  // Emergency reserve trickle if stranded at 0 fuel so player is never soft-locked
  if (ship.fuel <= 0.05 && ship.speed < 25) {
    ship.fuel = clamp(ship.fuel + 1.8 * dt, 0, ship.maxFuel);
  }
}

export function executeSystemHyperjump(gameState, targetSystemId) {
  const { atlas, currentSystem, ship, relics } = gameState;
  const target = atlas.byId[targetSystemId];
  if (!target) return { ok: false, reason: 'UNKNOWN SYSTEM' };
  if (target.id === 'elysium-sanctuary' && !target.unlocked && !isSanctuaryReady(gameState)) {
    return { ok: false, reason: 'REQUIRES ARK-CIPHER OR 70% HABITABILITY INDEX' };
  }
  target.unlocked = true;
  const cost = computeHyperjumpCost(atlas, currentSystem.id, targetSystemId, relics);
  if (!cost.reachable) {
    return { ok: false, reason: 'NO DIRECT HYPERLANE FROM CURRENT SECTOR' };
  }
  if (ship.fuel < cost.fuelCost) {
    return { ok: false, reason: `NEED ${cost.fuelCost}t FUEL (SKIM GAS GIANT OR DOCK)` };
  }

  ship.fuel = Math.max(0, ship.fuel - cost.fuelCost);
  gameState.missionDays += cost.transitDays;
  gameState.currentSystem = target;
  target.visited = true;

  ship.x = -410;
  ship.y = 190;
  ship.vx = 52;
  ship.vy = -26;
  ship.angle = -0.38;
  ship.autopilotTarget = null;
  ship.plumeParticles = [];
  ship.rcsPuffs = [];
  gameState.mode = 'space';
  gameState.scanner.pulses = [];
  gameState.scanner.echoes = [];
  gameState.warpFlash = 1.0;

  if (gameState.audio) gameState.audio.playWarpJump();
  return { ok: true, cost };
}
