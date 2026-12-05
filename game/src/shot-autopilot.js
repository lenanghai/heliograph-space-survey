// Deterministic autopilot scene runner for ?shot=flight|rover|chart|pulsar.
// Steps the real simulation forward with fixed dt and synthetic pilot inputs so
// every screenshot is a genuine, reproducible live frame of gameplay.

import { emitHarmonicPulse, completeOrbitalScan } from './pulse-scanner.js';
import { enterPlanetarySurface } from './surface-rover.js';
import { executeSystemHyperjump, purchaseShipUpgrade } from './ship-flight.js';

const FIXED_DT = 1 / 30;

export function runDeterministicShotScene(gameState, shotName, stepFrame) {
  const neutral = { up: false, down: false, left: false, right: false, drill: false };

  // Common opening: survey Vaelora & Pyrrha in Solis Gate using real scanner + rover rules
  const solis = gameState.atlas.byId['solis-gate'];
  const vaelora = solis.bodies.find((b) => b.id === 'vaelora');
  const pyrrha = solis.bodies.find((b) => b.id === 'pyrrha');

  gameState.ship.x = vaelora.x - 135;
  gameState.ship.y = vaelora.y + 42;
  emitHarmonicPulse(gameState);
  for (let i = 0; i < 48; i += 1) {
    stepFrame(FIXED_DT, { ...neutral, up: i < 22, right: i < 8 });
  }
  completeOrbitalScan(gameState, pyrrha);

  if (shotName === 'rover') {
    // Land on Vaelora, drive the 6-wheel RV-4 Sundog Rover across terrain, collect Vent + Bio, and laser-drill Xeno-Monolith mid-beam!
    enterPlanetarySurface(gameState, vaelora);
    const sites = gameState.surface.body.surfaceSites;
    for (let i = 0; i < 320; i += 1) {
      const roverX = gameState.surface.rover.x;
      const targetX = !sites[0].collected ? sites[0].x - 12 : !sites[1].collected ? sites[1].x - 12 : sites[2].x - 68;
      const goRight = roverX < targetX - 4;
      const jump = i === 62 || i === 63;
      const shouldDrill = !goRight;
      stepFrame(FIXED_DT, { ...neutral, right: goRight, up: jump, drill: shouldDrill });
      if (sites[1].collected && gameState.surface.rover.drillTarget?.id === sites[2].id && gameState.surface.rover.drillProgress >= 0.68) {
        break;
      }
    }
    return;
  }

  // Advance into Cygnus Twin binary star system via real hyperjump
  executeSystemHyperjump(gameState, 'cygnus-twin');
  const cygnus = gameState.currentSystem;
  const borealis = cygnus.bodies.find((b) => b.id === 'borealis-iv');
  const cryos = cygnus.bodies.find((b) => b.id === 'cryos');
  const icarus = cygnus.bodies.find((b) => b.id === 'icarus-array');

  if (shotName === 'flight') {
    // Frame Binary Stars + Ringed Gas Giant Borealis-IV + Cryos Europa + Icarus Collector all inside viewport with answering scan!
    cygnus.flarePhase = 0.2;
    borealis.orbitAngle = -0.22;
    borealis.orbitRadius = 415;
    cryos.orbitAngle = 0.34;
    cryos.orbitRadius = 470;
    icarus.orbitAngle = -0.64;
    icarus.orbitRadius = 410;
    for (const b of cygnus.bodies) {
      b.x = Math.cos(b.orbitAngle) * b.orbitRadius;
      b.y = Math.sin(b.orbitAngle) * b.orbitRadius;
    }
    gameState.ship.x = 108;
    gameState.ship.y = 54;
    gameState.ship.vx = 78;
    gameState.ship.vy = -88;
    gameState.ship.angle = 0.16;
    gameState.ship.autopilotTarget = { x: cryos.x, y: cryos.y };

    emitHarmonicPulse(gameState);
    for (let i = 0; i < 19; i += 1) {
      stepFrame(FIXED_DT, { ...neutral, up: true, left: i < 3 });
    }
    gameState.activeBanner = null;
    return;
  }

  // Recover Icarus Collector's Magnetic Corona Scoop relic via surface expedition
  icarus.revealed = true;
  completeOrbitalScan(gameState, borealis);
  enterPlanetarySurface(gameState, icarus);
  gameState.surface.rover.x = icarus.surfaceSites[2].x - 18;
  for (let i = 0; i < 46; i += 1) {
    stepFrame(FIXED_DT, { ...neutral, drill: true });
  }
  gameState.mode = 'space';
  gameState.ship.fuel = 94.5;
  purchaseShipUpgrade(gameState, 'driveTier');

  if (shotName === 'chart') {
    // Open Sector Jump Chart [M] comparing multi-hop route Fuel vs Transit Days toward Aether Rift / Outer Sanctuary
    gameState.mode = 'chart';
    gameState.selectedChartId = 'aether-rift';
    gameState.activeBanner = null;
    stepFrame(FIXED_DT, neutral);
    return;
  }

  if (shotName === 'pulsar') {
    // Hyperjump into Vela Pulsar (Millisecond Magnetar), dodge pulsar beam, and unlock Harmonic Phase Sail on Chronos Ring!
    executeSystemHyperjump(gameState, 'vela-pulsar');
    const vela = gameState.currentSystem;
    vela.pulsarAngle = -0.68;
    const chronos = vela.bodies.find((b) => b.id === 'chronos-ring');
    const obsidian = vela.bodies.find((b) => b.id === 'obsidian-core');
    chronos.orbitAngle = -0.24;
    chronos.orbitRadius = 355;
    obsidian.orbitAngle = 0.25;
    obsidian.orbitRadius = 435;
    for (const b of vela.bodies) {
      b.x = Math.cos(b.orbitAngle) * b.orbitRadius;
      b.y = Math.sin(b.orbitAngle) * b.orbitRadius;
    }

    enterPlanetarySurface(gameState, chronos);
    gameState.surface.rover.x = chronos.surfaceSites[2].x - 18;
    for (let i = 0; i < 46; i += 1) {
      stepFrame(FIXED_DT, { ...neutral, drill: true });
    }
    gameState.mode = 'space';
    gameState.ship.x = 82;
    gameState.ship.y = 32;
    gameState.ship.vx = 92;
    gameState.ship.vy = -78;
    gameState.ship.angle = 0.14;

    emitHarmonicPulse(gameState);
    for (let i = 0; i < 16; i += 1) {
      stepFrame(FIXED_DT, { ...neutral, up: true });
    }
  }
}
