// HELIOGRAPH: Deep Sector & Planetary Survey — Main Simulation & Input Loop.
// Coordinates multi-system spaceflight, planetary surface rover expeditions,
// active harmonic interferometry scanning, and sector hyperjump navigation.

import { buildHeliosSectorAtlas } from './sector-atlas.js';
import {
  createExplorerShip,
  stepShipFlightPhysics,
  toggleFlightAssist,
  executeSystemHyperjump,
} from './ship-flight.js';
import {
  enterPlanetarySurface,
  exitSurfaceToOrbit,
  stepSurfaceRover,
} from './surface-rover.js';
import {
  createScannerSystem,
  emitHarmonicPulse,
  stepScannerWaves,
} from './pulse-scanner.js';
import { createSpaceRenderer } from './space-renderer.js';
import { renderPlanetarySurfaceScene, renderSectorJumpChart } from './surface-renderer.js';
import { createCockpitHud } from './cockpit-hud.js';
import { createSynthAudio } from './synth-audio.js';
import { runDeterministicShotScene } from './shot-autopilot.js';

export function createHeliographState(seed = 20261205) {
  const atlas = buildHeliosSectorAtlas(seed);
  const startSystem = atlas.byId['solis-gate'];
  return {
    seed,
    mode: 'space',
    elapsed: 0,
    missionDays: 1.35,
    credits: 180,
    arkHabitability: 12,
    colonyFounded: false,
    warpFlash: 0,
    atlas,
    currentSystem: startSystem,
    selectedChartId: 'cygnus-twin',
    chartHitboxes: [],
    ship: createExplorerShip(),
    scanner: createScannerSystem(),
    surface: null,
    upgrades: {
      driveTier: 0,
      tankTier: 0,
      shieldTier: 0,
      scannerTier: 0,
    },
    relics: {},
    discoveryLog: [],
    activeBanner: null,
    upgradeOpen: false,
    audio: null,
  };
}

export function stepSimulationFrame(gameState, dt, input) {
  gameState.elapsed += dt;
  if (gameState.warpFlash > 0) {
    gameState.warpFlash = Math.max(0, gameState.warpFlash - dt * 1.8);
  }
  if (gameState.activeBanner && gameState.activeBanner.timer > 0) {
    gameState.activeBanner.timer = Math.max(0, gameState.activeBanner.timer - dt);
  }

  if (gameState.mode === 'space') {
    stepShipFlightPhysics(gameState, dt, input);
    stepScannerWaves(gameState, dt);
  } else if (gameState.mode === 'surface') {
    stepSurfaceRover(gameState, dt, input);
  }
}

function bindCockpitControls(canvas, gameState, input) {
  const keyMap = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  window.addEventListener('keydown', (ev) => {
    if (keyMap[ev.code]) {
      input[keyMap[ev.code]] = true;
    }
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (gameState.mode === 'space') emitHarmonicPulse(gameState);
      else if (gameState.mode === 'surface') input.up = true;
    } else if (ev.code === 'KeyE') {
      if (gameState.mode === 'space' && gameState.ship.orbitBody) {
        enterPlanetarySurface(gameState, gameState.ship.orbitBody);
      } else if (gameState.mode === 'surface') {
        input.drill = true;
      }
    } else if (ev.code === 'KeyQ') {
      if (gameState.mode === 'surface') exitSurfaceToOrbit(gameState);
    } else if (ev.code === 'KeyM') {
      gameState.upgradeOpen = false;
      gameState.mode = gameState.mode === 'chart' ? 'space' : 'chart';
    } else if (ev.code === 'KeyJ' && gameState.mode === 'chart' && gameState.selectedChartId) {
      const res = executeSystemHyperjump(gameState, gameState.selectedChartId);
      if (!res.ok) {
        gameState.activeBanner = {
          kicker: 'HYPERJUMP HELD',
          title: 'INSUFFICIENT HYPERLANE VECTOR',
          subtitle: gameState.selectedChartId.toUpperCase(),
          body: res.reason,
          impact: 'Skim a Gas Giant corona or dock at Aegis-0 Anchorage to replenish Deuterium.',
          timer: 4.5,
          tone: 'gold',
        };
      }
    } else if (ev.code === 'KeyF') {
      toggleFlightAssist(gameState.ship);
    } else if (ev.code === 'KeyU') {
      gameState.upgradeOpen = !gameState.upgradeOpen;
    } else if (ev.code === 'Escape') {
      gameState.upgradeOpen = false;
      if (gameState.mode === 'chart') gameState.mode = 'space';
    } else if (ev.code === 'KeyN' && gameState.audio) {
      gameState.audio.toggleMute();
    }
  });

  window.addEventListener('keyup', (ev) => {
    if (keyMap[ev.code]) input[keyMap[ev.code]] = false;
    if (ev.code === 'Space' && gameState.mode === 'surface') input.up = false;
    if (ev.code === 'KeyE') input.drill = false;
  });

  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const sx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((ev.clientY - rect.top) / rect.height) * canvas.height;

    if (gameState.mode === 'chart') {
      for (const node of gameState.chartHitboxes) {
        if (Math.hypot(sx - node.x, sy - node.y) <= node.r + 14) {
          if (gameState.selectedChartId === node.id && node.id !== gameState.currentSystem.id) {
            executeSystemHyperjump(gameState, node.id);
          } else {
            gameState.selectedChartId = node.id;
          }
          return;
        }
      }
      return;
    }

    if (gameState.mode === 'space') {
      const wx = sx - canvas.width * 0.5 + gameState.ship.x * 0.78;
      const wy = sy - canvas.height * 0.5 + gameState.ship.y * 0.78;
      gameState.ship.autopilotTarget = { x: wx, y: wy };
    }
  });

  document.getElementById('btn-action-scan')?.addEventListener('click', () => {
    if (gameState.mode === 'space') emitHarmonicPulse(gameState);
    else if (gameState.mode === 'chart' && gameState.selectedChartId) {
      executeSystemHyperjump(gameState, gameState.selectedChartId);
    }
  });
  document.getElementById('btn-action-land')?.addEventListener('click', () => {
    if (gameState.mode === 'surface') exitSurfaceToOrbit(gameState);
    else if (gameState.ship.orbitBody) enterPlanetarySurface(gameState, gameState.ship.orbitBody);
  });
  document.getElementById('btn-action-chart')?.addEventListener('click', () => {
    gameState.upgradeOpen = false;
    gameState.mode = gameState.mode === 'chart' ? 'space' : 'chart';
  });
  document.getElementById('btn-action-upgrades')?.addEventListener('click', () => {
    gameState.upgradeOpen = !gameState.upgradeOpen;
  });
  document.getElementById('btn-close-upgrades')?.addEventListener('click', () => {
    gameState.upgradeOpen = false;
  });
  document.getElementById('btn-action-assist')?.addEventListener('click', () => {
    toggleFlightAssist(gameState.ship);
  });
  document.getElementById('btn-action-audio')?.addEventListener('click', () => {
    gameState.audio?.toggleMute();
  });
}

export function initHeliographGame() {
  const canvas = document.getElementById('game-canvas');
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number(params.get('seed')) || 20261205;
  const shotParam = params.get('shot');

  function resizeViewport() {
    if (shotParam) {
      canvas.width = 1280;
      canvas.height = 800;
      return;
    }
    canvas.width = Math.max(960, window.innerWidth);
    canvas.height = Math.max(640, window.innerHeight);
  }
  resizeViewport();
  window.addEventListener('resize', resizeViewport);

  const gameState = createHeliographState(seedParam);
  const spaceRenderer = createSpaceRenderer(canvas);
  const hud = createCockpitHud();
  const input = { up: false, down: false, left: false, right: false, drill: false };

  if (!shotParam) {
    gameState.audio = createSynthAudio();
  }
  bindCockpitControls(canvas, gameState, input);

  function renderActiveScene() {
    if (gameState.mode === 'surface') {
      renderPlanetarySurfaceScene(canvas, gameState);
    } else if (gameState.mode === 'chart') {
      renderSectorJumpChart(canvas, gameState);
    } else {
      spaceRenderer.renderStarSystemScene(gameState);
    }
    hud.syncCockpitHud(gameState);
  }

  if (shotParam) {
    runDeterministicShotScene(gameState, shotParam, (dt, simInput) => {
      stepSimulationFrame(gameState, dt, simInput);
    });
    renderActiveScene();
    window.__HELIOGRAPH_READY__ = true;
    return;
  }

  let prevTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
    prevTs = now;
    stepSimulationFrame(gameState, dt, input);
    renderActiveScene();
    requestAnimationFrame(frame);
  }
  renderActiveScene();
  requestAnimationFrame(frame);
}

initHeliographGame();
