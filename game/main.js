// Main game loop, keyboard/mouse input bindings, waypoint plotting, and deterministic
// live-render showcase presets (#shot=flight|scan|discovery|map) for HELIOGRAPH.

import { createSectorBackdrop, createSectorBodies } from './galaxy.js';
import {
  applyUpgradeSpecs,
  createShipState,
  purchaseShipUpgrade,
  spawnThrusterParticles,
  updateShipPhysics,
} from './ship.js';
import { completeBodySurvey, createScannerState, triggerPulseScan, updateScanner } from './scanner.js';
import { createRenderer } from './renderer.js';
import { createHudController } from './hud.js';
import { createAudioEngine } from './audio.js';

const canvas = document.getElementById('sector-canvas');
const audio = createAudioEngine();

let state = null;
let renderer = null;
let hud = null;
let viewportWidth = window.innerWidth;
let viewportHeight = window.innerHeight;
let simTime = 0;

const input = {
  thrust: false,
  brake: false,
  left: false,
  right: false,
};

function createFreshGameState() {
  const bodies = createSectorBodies();
  const backdrop = createSectorBackdrop();
  const ship = createShipState();
  const scanner = createScannerState();
  return {
    bodies,
    backdrop,
    ship,
    scanner,
    camera: { x: ship.x, y: ship.y, zoom: 1.0 },
    mapMode: false,
    upgradesOpen: false,
    audioMuted: audio.isMuted(),
    lastMapTransform: null,
    hoveredBody: null,
    showcaseFreeze: false,
  };
}

/** Configure authentic live engine states when opened with #shot=... for screenshot capture. */
function applyShowcasePreset(shotName) {
  const { ship, bodies, scanner, camera } = state;
  const byId = (id) => bodies.find((b) => b.id === id);

  if (shotName === 'flight') {
    // Cover shot: panoramic mid-flight vista framing Helios-0 Relay, Ringed Vaelora, and Aurelia-IV Gas Giant!
    completeBodySurvey(scanner, ship, byId('pyrrha-minor'), null, false);
    completeBodySurvey(scanner, ship, byId('kestrel-9'), null, false);
    ship.x = 262;
    ship.y = -98;
    ship.vx = 148;
    ship.vy = -58;
    ship.angle = -0.34;
    ship.fuel = 76;
    ship.hull = 96;
    ship.o2 = 82;
    ship.thrusting = true;
    ship.trail = Array.from({ length: 26 }, (_, i) => ({
      x: 42 + i * 8.6,
      y: -14 - i * 3.4,
    }));
    for (let i = 0; i < 46; i++) {
      spawnThrusterParticles(ship, 0.016, true);
      for (const p of ship.particles) {
        p.x += p.vx * 0.008;
        p.y += p.vy * 0.008;
        p.life -= 0.006;
      }
    }
    camera.x = 655;
    camera.y = 22;
    camera.zoom = 0.69;
    state.showcaseFreeze = true;
  } else if (shotName === 'scan') {
    // Active expanding pulse scanner framing Kestrel-9 Derelict, Volcanic Pyrrha Minor, and Helios-0 Relay!
    completeBodySurvey(scanner, ship, byId('vaelora'), null, false);
    ship.x = -340;
    ship.y = -72;
    ship.vx = -38;
    ship.vy = -72;
    ship.angle = -1.78;
    ship.fuel = 68;
    ship.hull = 92;
    ship.o2 = 74;
    ship.thrusting = true;
    const kestrel = byId('kestrel-9');
    const pyrrha = byId('pyrrha-minor');
    kestrel.discovered = true;
    kestrel.pingAlpha = 0.92;
    pyrrha.pingAlpha = 0.82;
    scanner.pulses.push({
      x: ship.x,
      y: ship.y,
      radius: 415,
      maxRadius: 560,
      alpha: 0.78,
      hits: new Set(['kestrel-9', 'pyrrha-minor']),
    });
    scanner.lockedSignals.push(
      { body: kestrel, ttl: 5.4, dist: Math.hypot(kestrel.x - ship.x, kestrel.y - ship.y), bearing: -1.65, newlyRevealed: true },
      { body: pyrrha, ttl: 4.8, dist: Math.hypot(pyrrha.x - ship.x, pyrrha.y - ship.y), bearing: 1.98, newlyRevealed: false },
    );
    scanner.recentAlerts.push({ text: 'CLOAKED SIGNAL LOCKED: KESTREL-9 DERELICT', ttl: 4.5 });
    for (let i = 0; i < 28; i++) {
      spawnThrusterParticles(ship, 0.016, true);
      for (const p of ship.particles) {
        p.x += p.vx * 0.007;
        p.y += p.vy * 0.007;
      }
    }
    camera.x = -345;
    camera.y = -90;
    camera.zoom = 0.64;
    state.showcaseFreeze = true;
  } else if (shotName === 'discovery') {
    // Discovery landed at Vespera Prism in the Outer Frontier with upgrade ready!
    completeBodySurvey(scanner, ship, byId('vaelora'), null, false);
    completeBodySurvey(scanner, ship, byId('pyrrha-minor'), null, false);
    completeBodySurvey(scanner, ship, byId('kestrel-9'), null, false);
    completeBodySurvey(scanner, ship, byId('aurelia-iv'), null, false);
    ship.upgrades.drive = 2;
    ship.upgrades.tank = 2;
    applyUpgradeSpecs(ship);
    ship.credits = 260;
    const vespera = byId('vespera-prism');
    completeBodySurvey(scanner, ship, vespera, null, true);
    vespera.pingAlpha = 0.95;
    ship.x = vespera.x - 148;
    ship.y = vespera.y + 18;
    ship.vx = 34;
    ship.vy = -58;
    ship.angle = -0.35;
    ship.fuel = 94;
    ship.hull = 88;
    ship.o2 = 76;
    ship.thrusting = true;
    for (let i = 0; i < 20; i++) {
      spawnThrusterParticles(ship, 0.016, true);
      for (const p of ship.particles) {
        p.x += p.vx * 0.006;
        p.y += p.vy * 0.006;
      }
    }
    scanner.pulses.push({
      x: vespera.x,
      y: vespera.y,
      radius: 170,
      maxRadius: 340,
      alpha: 0.72,
      hits: new Set(),
    });
    camera.x = vespera.x - 24;
    camera.y = vespera.y + 88;
    camera.zoom = 0.96;
    state.showcaseFreeze = true;
  } else if (shotName === 'map') {
    // Deep-Sector Star Chart view with circular Fuel Range Ring & clean non-crossing 3-hop expedition route!
    completeBodySurvey(scanner, ship, byId('vaelora'), null, false);
    completeBodySurvey(scanner, ship, byId('pyrrha-minor'), null, false);
    completeBodySurvey(scanner, ship, byId('kestrel-9'), null, false);
    ship.upgrades.drive = 2;
    ship.upgrades.scanner = 2;
    applyUpgradeSpecs(ship);
    ship.x = 540;
    ship.y = -255;
    ship.angle = 0.78;
    ship.fuel = 84;
    ship.hull = 94;
    ship.o2 = 78;
    ship.waypoints = [
      { x: byId('aurelia-iv').x, y: byId('aurelia-iv').y },
      { x: byId('solace-shoal').x, y: byId('solace-shoal').y },
      { x: byId('vespera-prism').x, y: byId('vespera-prism').y },
    ];
    state.mapMode = true;
    state.showcaseFreeze = true;
  }
}

function handleCanvasClick(event) {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const sx = event.clientX - rect.left;
  const sy = event.clientY - rect.top;

  let wx = 0;
  let wy = 0;
  if (state.mapMode && state.lastMapTransform) {
    const { centerX, centerY, mapScale } = state.lastMapTransform;
    wx = (sx - centerX) / mapScale;
    wy = (sy - centerY) / mapScale;
  } else {
    const zoom = state.camera.zoom || 1;
    wx = state.camera.x + (sx - viewportWidth / 2) / zoom;
    wy = state.camera.y + (sy - viewportHeight / 2) / zoom;
  }

  // Snap waypoint cleanly to nearby planet if clicked near it
  let snapped = { x: wx, y: wy };
  for (const body of state.bodies) {
    if (body.cloaked && !body.discovered) continue;
    if (Math.hypot(body.x - wx, body.y - wy) < Math.max(90, body.radius * 1.4)) {
      snapped = { x: body.x, y: body.y };
      break;
    }
  }

  if (state.mapMode) {
    if (state.ship.waypoints.length >= 4) state.ship.waypoints.shift();
    state.ship.waypoints.push(snapped);
  } else {
    state.ship.waypoints = [snapped];
  }
  state.ship.autopilot = true;
}

function bindEvents() {
  window.addEventListener('resize', () => {
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    renderer.resize(viewportWidth, viewportHeight);
  });

  canvas.addEventListener('pointerdown', handleCanvasClick);
  canvas.addEventListener('pointermove', (event) => {
    if (!state.mapMode || !state.lastMapTransform) {
      state.hoveredBody = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    const { centerX, centerY, mapScale } = state.lastMapTransform;
    const wx = (sx - centerX) / mapScale;
    const wy = (sy - centerY) / mapScale;
    let found = null;
    for (const body of state.bodies) {
      if (body.cloaked && !body.discovered) continue;
      if (Math.hypot(body.x - wx, body.y - wy) < Math.max(110, body.radius * 1.5)) {
        found = body;
        break;
      }
    }
    state.hoveredBody = found;
  });

  window.addEventListener('keydown', (e) => {
    audio.unlock();
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') input.thrust = true;
    if (code === 'KeyS' || code === 'ArrowDown') input.brake = true;
    if (code === 'KeyA' || code === 'ArrowLeft') input.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') input.right = true;
    if (code === 'Space') {
      e.preventDefault();
      state.showcaseFreeze = false;
      triggerPulseScan(state.scanner, state.ship, audio);
    }
    if (code === 'KeyM') {
      state.mapMode = !state.mapMode;
    }
    if (code === 'KeyU') {
      state.upgradesOpen = !state.upgradesOpen;
    }
    if (code === 'KeyN') {
      state.audioMuted = audio.toggleMute();
    }
    if (code === 'KeyC') {
      state.ship.waypoints = [];
      state.ship.autopilot = false;
    }
    if (code === 'KeyR' && !state.ship.alive) {
      resetGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') input.thrust = false;
    if (code === 'KeyS' || code === 'ArrowDown') input.brake = false;
    if (code === 'KeyA' || code === 'ArrowLeft') input.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') input.right = false;
  });
}

function resetGame() {
  state = createFreshGameState();
  renderer = createRenderer(canvas, state.bodies);
  renderer.resize(viewportWidth, viewportHeight);
  const hashMatch = /shot=([a-z]+)/i.exec(window.location.hash || '');
  if (hashMatch) {
    applyShowcasePreset(hashMatch[1].toLowerCase());
  }
  hud.update(state);
}

function init() {
  hud = createHudController({
    onToggleMap: () => {
      state.mapMode = !state.mapMode;
    },
    onToggleUpgrades: () => {
      state.upgradesOpen = !state.upgradesOpen;
    },
    onScan: () => {
      audio.unlock();
      state.showcaseFreeze = false;
      triggerPulseScan(state.scanner, state.ship, audio);
    },
    onToggleAudio: () => {
      state.audioMuted = audio.toggleMute();
    },
    onBuyUpgrade: (upgradeId) => {
      const bought = purchaseShipUpgrade(state.ship, upgradeId);
      if (bought) {
        audio.playUpgradeSound();
        state.scanner.recentAlerts.unshift({
          text: `INSTALLED ${bought.item.name.toUpperCase()} MK ${bought.newLevel}`,
          ttl: 4.0,
        });
      }
    },
    onRestart: () => {
      window.location.hash = '';
      resetGame();
    },
  });

  resetGame();
  bindEvents();

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    simTime += dt;

    if (!state.showcaseFreeze && !state.upgradesOpen) {
      updateShipPhysics(state.ship, input, state.bodies, dt);
      updateScanner(state.scanner, state.ship, state.bodies, dt, audio);
      audio.updateContinuous(state.ship.thrusting, Boolean(state.ship.scoopingFrom));

      // Smooth velocity-lead camera tracking
      const targetCamX = state.ship.x + state.ship.vx * 0.42;
      const targetCamY = state.ship.y + state.ship.vy * 0.42;
      state.camera.x += (targetCamX - state.camera.x) * Math.min(1, dt * 4.5);
      state.camera.y += (targetCamY - state.camera.y) * Math.min(1, dt * 4.5);
    }

    renderer.render(state, viewportWidth, viewportHeight, state.showcaseFreeze ? 4.2 : simTime);
    hud.update(state);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

init();
