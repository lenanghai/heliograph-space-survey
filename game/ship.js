// Newtonian ship flight model, resource budgets (Fuel, Hull, O2 Reserve, Data Credits),
// gas-giant fuel scooping, environmental hazards, upgrades, and predicted trajectory arc.

export const UPGRADE_CATALOG = Object.freeze([
  {
    id: 'drive',
    name: 'Ion Injector',
    shortName: 'ION DRIVE',
    maxLevel: 3,
    costs: [0, 220, 420],
    descriptions: [
      'Mk I baseline ion thruster',
      '+28% thrust & -22% fuel burn',
      '+55% thrust & -38% fuel burn',
    ],
  },
  {
    id: 'scanner',
    name: 'Deep-Pulse Array',
    shortName: 'SCAN ARRAY',
    maxLevel: 3,
    costs: [0, 240, 440],
    descriptions: [
      'Mk I 520m radial pulse array',
      '780m pulse & +45% survey speed',
      '1080m pulse & +90% survey speed',
    ],
  },
  {
    id: 'tank',
    name: 'Cryo-Fuel Tank',
    shortName: 'CRYO TANK',
    maxLevel: 3,
    costs: [0, 260, 460],
    descriptions: [
      '100 Fuel / 100 O2 capacity',
      '145 Fuel / 135 O2 capacity',
      '200 Fuel / 175 O2 capacity',
    ],
  },
  {
    id: 'shield',
    name: 'Corona Scoop & Hull',
    shortName: 'SCOOP & HULL',
    maxLevel: 3,
    costs: [0, 250, 450],
    descriptions: [
      'Standard hull & gas scoop',
      '+65% fuel scoop & -40% hazard dmg',
      '+130% fuel scoop & -65% hazard dmg',
    ],
  },
]);

/** Create initial ship state docked near Helios-0 Relay. */
export function createShipState() {
  const ship = {
    x: 118,
    y: -52,
    vx: 38,
    vy: -18,
    angle: -0.42,
    angVel: 0,
    fuel: 100,
    maxFuel: 100,
    hull: 100,
    maxHull: 100,
    o2: 100,
    maxO2: 100,
    credits: 0,
    thrusting: false,
    braking: false,
    turning: 0, // -1 left, 0 none, 1 right
    dockedAt: null,
    scoopingFrom: null,
    hazardWarning: null,
    upgrades: {
      drive: 1,
      scanner: 1,
      tank: 1,
      shield: 1,
    },
    particles: [],
    trail: [],
    waypoints: [],
    autopilot: false,
    alive: true,
    failureReason: null,
  };
  applyUpgradeSpecs(ship);
  return ship;
}

/** Recalculate derived physical specs whenever an upgrade is installed. */
export function applyUpgradeSpecs(ship) {
  const { drive, scanner, tank, shield } = ship.upgrades;
  ship.specs = {
    thrustAccel: 175 * (drive === 1 ? 1 : drive === 2 ? 1.28 : 1.55),
    fuelBurnRate: 7.4 * (drive === 1 ? 1 : drive === 2 ? 0.78 : 0.62),
    turnSpeed: 3.1 + (drive - 1) * 0.35,
    maxSpeed: 280 + (drive - 1) * 48,
    scanRange: scanner === 1 ? 540 : scanner === 2 ? 800 : 1120,
    surveyRate: scanner === 1 ? 1.0 : scanner === 2 ? 1.45 : 1.92,
    scoopRate: shield === 1 ? 13.5 : shield === 2 ? 22.0 : 31.0,
    hazardResist: shield === 1 ? 1.0 : shield === 2 ? 0.6 : 0.35,
  };

  const prevMaxFuel = ship.maxFuel;
  const prevMaxO2 = ship.maxO2;
  ship.maxFuel = tank === 1 ? 100 : tank === 2 ? 145 : 200;
  ship.maxO2 = tank === 1 ? 100 : tank === 2 ? 135 : 175;
  if (ship.maxFuel > prevMaxFuel) ship.fuel = Math.min(ship.maxFuel, ship.fuel + (ship.maxFuel - prevMaxFuel));
  if (ship.maxO2 > prevMaxO2) ship.o2 = Math.min(ship.maxO2, ship.o2 + (ship.maxO2 - prevMaxO2));
}

/** Compute effective one-way flight reach (world units) from current Fuel & Drive efficiency. */
export function estimateFuelRange(ship) {
  const efficiency = ship.specs.thrustAccel / Math.max(1, ship.specs.fuelBurnRate);
  return Math.max(95, ship.fuel * efficiency * 0.58);
}

/** Compute estimated fuel cost for a route leg of given distance. */
export function estimateLegFuelCost(ship, distance) {
  const efficiency = ship.specs.thrustAccel / Math.max(1, ship.specs.fuelBurnRate);
  return Math.max(1, Math.round(distance / (efficiency * 0.58)));
}

/** Purchase next upgrade tier if affordable; returns upgrade metadata or null. */
export function purchaseShipUpgrade(ship, upgradeId) {
  const item = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!item) return null;
  const current = ship.upgrades[upgradeId];
  if (current >= item.maxLevel) return null;
  const cost = item.costs[current];
  if (ship.credits < cost) return null;

  ship.credits -= cost;
  ship.upgrades[upgradeId] = current + 1;
  applyUpgradeSpecs(ship);
  if (upgradeId === 'shield') {
    ship.hull = Math.min(ship.maxHull, ship.hull + 30);
  }
  return { item, newLevel: ship.upgrades[upgradeId], cost };
}

/** Emit ion plume and RCS exhaust particles for tangible thrust & drift feedback. */
export function spawnThrusterParticles(ship, dt, forceBurst = false) {
  const emitRate = forceBurst ? 18 : ship.thrusting ? 95 : ship.braking ? 38 : 0;
  const count = forceBurst ? 14 : Math.floor(emitRate * dt + Math.random());

  for (let i = 0; i < count; i++) {
    if (ship.thrusting || forceBurst) {
      const spread = (Math.random() - 0.5) * 0.34;
      const backAngle = ship.angle + Math.PI + spread;
      const speed = 135 + Math.random() * 145;
      const nozzleOffset = (Math.random() > 0.5 ? 1 : -1) * 5.5;
      const px = ship.x - Math.cos(ship.angle) * 19 + Math.cos(ship.angle + Math.PI / 2) * nozzleOffset;
      const py = ship.y - Math.sin(ship.angle) * 19 + Math.sin(ship.angle + Math.PI / 2) * nozzleOffset;
      ship.particles.push({
        x: px,
        y: py,
        vx: ship.vx * 0.35 + Math.cos(backAngle) * speed,
        vy: ship.vy * 0.35 + Math.sin(backAngle) * speed,
        life: 0.24 + Math.random() * 0.32,
        maxLife: 0.56,
        size: 1.8 + Math.random() * 3.0,
        kind: Math.random() > 0.22 ? 'ion' : 'core',
      });
    } else if (ship.braking) {
      const fwdAngle = ship.angle + (Math.random() - 0.5) * 0.55;
      const speed = 75 + Math.random() * 60;
      ship.particles.push({
        x: ship.x + Math.cos(ship.angle) * 16,
        y: ship.y + Math.sin(ship.angle) * 16,
        vx: ship.vx * 0.4 + Math.cos(fwdAngle) * speed,
        vy: ship.vy * 0.4 + Math.sin(fwdAngle) * speed,
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44,
        size: 1.4 + Math.random() * 2.0,
        kind: 'rcs',
      });
    }
  }

  if (ship.turning !== 0 && Math.random() < 0.65) {
    const sideAngle = ship.angle + (ship.turning > 0 ? -Math.PI / 2 : Math.PI / 2);
    ship.particles.push({
      x: ship.x + Math.cos(ship.angle) * 11,
      y: ship.y + Math.sin(ship.angle) * 11,
      vx: ship.vx * 0.4 + Math.cos(sideAngle) * 65,
      vy: ship.vy * 0.4 + Math.sin(sideAngle) * 65,
      life: 0.18,
      maxLife: 0.18,
      size: 1.6,
      kind: 'rcs',
    });
  }
}

/** Step Newtonian physics, waypoint autopilot, fuel/O2/hull systems, and gravity wells. */
export function updateShipPhysics(ship, input, bodies, dt) {
  if (!ship.alive) return;

  // Manual controls cancel autopilot cleanly.
  if (input.thrust || input.brake || input.left || input.right) {
    ship.autopilot = false;
  }

  let thrustCmd = input.thrust;
  let brakeCmd = input.brake;
  let turnCmd = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  // Waypoint steering guidance when player clicks a target in space or sector map.
  if (ship.autopilot && ship.waypoints.length > 0 && ship.fuel > 0.2) {
    const wp = ship.waypoints[0];
    const dx = wp.x - ship.x;
    const dy = wp.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 115) {
      ship.waypoints.shift();
      if (ship.waypoints.length === 0) {
        ship.autopilot = false;
      }
    } else {
      const desiredAngle = Math.atan2(dy, dx);
      let diff = desiredAngle - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) > 0.08) {
        turnCmd = diff > 0 ? 1 : -1;
      }
      const speed = Math.hypot(ship.vx, ship.vy);
      if (Math.abs(diff) < 0.42 && speed < Math.min(ship.specs.maxSpeed * 0.72, dist * 0.75)) {
        thrustCmd = true;
      } else if (dist < 220 && speed > 75) {
        brakeCmd = true;
      }
    }
  }

  ship.turning = turnCmd;
  if (turnCmd !== 0) {
    ship.angVel += turnCmd * ship.specs.turnSpeed * 5.2 * dt;
  }
  ship.angVel *= Math.pow(0.06, dt);
  ship.angle += ship.angVel * dt;

  // Main ion thruster & retro inertial damper
  ship.thrusting = Boolean(thrustCmd && ship.fuel > 0.05);
  ship.braking = Boolean(brakeCmd && ship.fuel > 0.05);

  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * ship.specs.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * ship.specs.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - ship.specs.fuelBurnRate * dt);
  }

  if (ship.braking) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 2) {
      const decel = Math.min(speed, ship.specs.thrustAccel * 0.85 * dt);
      ship.vx -= (ship.vx / speed) * decel;
      ship.vy -= (ship.vy / speed) * decel;
      ship.fuel = Math.max(0, ship.fuel - ship.specs.fuelBurnRate * 0.45 * dt);
    }
  }

  // Subtle gravitational pull from planets & gas giants makes trajectories bend authentically.
  ship.dockedAt = null;
  ship.scoopingFrom = null;
  ship.hazardWarning = null;

  for (const body of bodies) {
    const dx = body.x - ship.x;
    const dy = body.y - ship.y;
    const dist = Math.hypot(dx, dy);

    if (body.gravity > 0 && dist < 560 && dist > body.radius + 14) {
      const pull = (body.gravity / (dist * dist + 1400)) * 22;
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
    }

    // Soft collision rebound against planetary core
    const minDist = body.radius + 16;
    if (dist < minDist && dist > 0.01) {
      const nx = (ship.x - body.x) / dist;
      const ny = (ship.y - body.y) / dist;
      ship.x = body.x + nx * minDist;
      ship.y = body.y + ny * minDist;
      const impact = -(ship.vx * nx + ship.vy * ny);
      if (impact > 20) {
        ship.hull = Math.max(0, ship.hull - impact * 0.09 * ship.specs.hazardResist);
      }
      ship.vx = ship.vx * 0.45 + nx * 36;
      ship.vy = ship.vy * 0.45 + ny * 36;
    }

    // Helios-0 Relay docking replenishment
    if (body.isHomeBase && dist <= body.dockRadius) {
      ship.dockedAt = body;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 26 * dt);
      ship.o2 = Math.min(ship.maxO2, ship.o2 + 34 * dt);
      ship.hull = Math.min(ship.maxHull, ship.hull + 22 * dt);
    }

    // Gas-Giant Corona Fuel Scooping
    if (body.fuelScoop && dist <= body.scoopOuter && dist >= body.scoopInner) {
      ship.scoopingFrom = body;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + ship.specs.scoopRate * dt);
    }

    // Environmental hazards (Volcanic thermal plume, Gas-giant crush depth, Magnetar flare, Asteroid belt)
    if (body.hazardRadius && dist < body.hazardRadius) {
      ship.hazardWarning = { body, type: body.hazardType };
      ship.hull = Math.max(0, ship.hull - body.hazardRate * ship.specs.hazardResist * dt);
    }
  }

  // Clamp velocity & integrate position (very slight space drag for intuitive controllability)
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > ship.specs.maxSpeed) {
    ship.vx = (ship.vx / speed) * ship.specs.maxSpeed;
    ship.vy = (ship.vy / speed) * ship.specs.maxSpeed;
  }
  ship.vx *= Math.pow(0.985, dt);
  ship.vy *= Math.pow(0.985, dt);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft boundary tether at edge of Sector 07-K
  const radial = Math.hypot(ship.x, ship.y);
  if (radial > 2580) {
    const nx = ship.x / radial;
    const ny = ship.y / radial;
    ship.vx -= nx * 120 * dt;
    ship.vy -= ny * 120 * dt;
  }

  // O2 life-support timer ticks steadily away from Helios-0 Relay — makes every detour matter!
  if (!ship.dockedAt) {
    const zoneFactor = radial > 1620 ? 1.18 : radial > 860 ? 1.0 : 0.85;
    ship.o2 = Math.max(0, ship.o2 - 0.82 * zoneFactor * dt);
  }

  // Check mission failure states
  if (ship.hull <= 0) {
    ship.alive = false;
    ship.failureReason = 'HULL BREACH IN HOSTILE ENVIRONMENT';
  } else if (ship.o2 <= 0) {
    ship.alive = false;
    ship.failureReason = 'O2 LIFE-SUPPORT RESERVE DEPLETED';
  }

  // Update ion plume particles & ship wake trail
  spawnThrusterParticles(ship, dt);
  for (let i = ship.particles.length - 1; i >= 0; i--) {
    const p = ship.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.particles.splice(i, 1);
  }

  const lastTrail = ship.trail[ship.trail.length - 1];
  if (!lastTrail || Math.hypot(ship.x - lastTrail.x, ship.y - lastTrail.y) > 10) {
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 48) ship.trail.shift();
  }
}

/** Predict future inertial + gravitational flight path for the dotted trajectory arc. */
export function predictTrajectoryArc(ship, bodies, steps = 42, stepDt = 0.085) {
  const points = [];
  let px = ship.x;
  let py = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;

  for (let i = 0; i < steps; i++) {
    for (const body of bodies) {
      if (body.gravity <= 0) continue;
      const dx = body.x - px;
      const dy = body.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist < 560 && dist > body.radius + 10) {
        const pull = (body.gravity / (dist * dist + 1400)) * 22;
        vx += (dx / dist) * pull * stepDt;
        vy += (dy / dist) * pull * stepDt;
      }
    }
    vx *= Math.pow(0.985, stepDt);
    vy *= Math.pow(0.985, stepDt);
    px += vx * stepDt;
    py += vy * stepDt;
    points.push({ x: px, y: py });
  }
  return points;
}
