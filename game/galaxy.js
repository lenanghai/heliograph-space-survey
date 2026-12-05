// Deterministic Deep Sector generator for HELIOGRAPH: Deep Sector Survey.
// Defines the central Helios-0 Survey Relay, 10 distinct celestial bodies across
// Inner Rim, Mid Expanse, and Outer Frontier rings, plus parallax stars and nebulae.

export const SECTOR_CONFIG = Object.freeze({
  name: 'HELIOGRAPH SECTOR 07-K',
  maxRadius: 2650,
  rings: [
    { id: 'inner', label: 'INNER RIM', radius: 860, color: '#38F2D6' },
    { id: 'mid', label: 'MID EXPANSE', radius: 1620, color: '#F5A623' },
    { id: 'outer', label: 'OUTER FRONTIER', radius: 2420, color: '#FF6B7A' },
  ],
});

/** Mulberry32 deterministic PRNG so every session generates the exact same sector geometry. */
export function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build the deterministic catalog of celestial bodies, anomalies, and fuel-scoop giants. */
export function createSectorBodies() {
  const bodies = [
    {
      id: 'helios-0',
      name: 'Helios-0 Relay',
      classification: 'SURVEY BEACON',
      ring: 'core',
      kind: 'station',
      x: 0,
      y: 0,
      radius: 36,
      gravity: 0,
      palette: { primary: '#49F3DC', secondary: '#1B3654', glow: '#38F2D6', accent: '#F7C96B' },
      isHomeBase: true,
      dockRadius: 128,
      surveyRadius: 0,
      surveyTime: 0,
      credits: 0,
      cloaked: false,
      discovered: true,
      surveyed: true,
      finding: 'Central Heliograph telemetry anchor. Docking replenishes Fuel, O2 Reserve, and Hull plating.',
      tag: 'REFUEL / REPAIR HUB',
    },
    {
      id: 'vaelora',
      name: 'Vaelora',
      classification: 'RINGED OCEAN WORLD',
      ring: 'inner',
      kind: 'ocean',
      x: 540,
      y: -255,
      radius: 76,
      gravity: 4200,
      ringInner: 102,
      ringOuter: 168,
      ringTilt: -0.34,
      palette: {
        primary: '#1E8FB8',
        secondary: '#0D4366',
        land: '#28C7A8',
        cloud: '#D8FBF6',
        glow: '#42E8D8',
        ringA: 'rgba(116, 238, 224, 0.56)',
        ringB: 'rgba(245, 189, 102, 0.42)',
      },
      surveyRadius: 215,
      surveyTime: 3.0,
      credits: 240,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Bioluminescent pelagic currents under silicate-ice rings; tidal harmonics emit steady low-band radio.',
      tag: 'SAFE ORBITAL SURVEY',
    },
    {
      id: 'pyrrha-minor',
      name: 'Pyrrha Minor',
      classification: 'VOLCANIC MINERAL MOON',
      ring: 'inner',
      kind: 'volcanic',
      x: -515,
      y: 285,
      radius: 52,
      gravity: 2600,
      hazardRadius: 112,
      hazardType: 'THERMAL PLUME',
      hazardRate: 7.5,
      palette: {
        primary: '#3C282B',
        secondary: '#1D1318',
        lava: '#FF6B3D',
        accent: '#FFB347',
        glow: '#FF6842',
      },
      surveyRadius: 175,
      surveyTime: 3.1,
      credits: 210,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Superheated basalt calderas rich in iridium veins; venting magma arcs require medium-altitude orbit.',
      tag: 'THERMAL HAZARD',
    },
    {
      id: 'kestrel-9',
      name: 'Kestrel-9 Derelict',
      classification: 'ANCIENT SIGNAL HULK',
      ring: 'inner',
      kind: 'derelict',
      x: -365,
      y: -475,
      radius: 30,
      gravity: 0,
      palette: {
        primary: '#8BA2BD',
        secondary: '#2B3B4F',
        accent: '#F5A623',
        glow: '#4EF2E4',
      },
      surveyRadius: 150,
      surveyTime: 2.8,
      credits: 220,
      cloaked: true,
      discovered: false,
      surveyed: false,
      finding: 'Pre-beacon survey hull drifting on dead gyro; recovered star-drift charts reveal mid-ring pockets.',
      tag: 'CLOAKED SIGNAL',
    },
    {
      id: 'aurelia-iv',
      name: 'Aurelia-IV',
      classification: 'AMBER GAS GIANT',
      ring: 'mid',
      kind: 'gas-giant',
      x: 1165,
      y: 410,
      radius: 106,
      gravity: 8400,
      fuelScoop: true,
      scoopInner: 128,
      scoopOuter: 225,
      hazardRadius: 124,
      hazardType: 'CRUSH DEPTH',
      hazardRate: 12.0,
      palette: {
        primary: '#D98632',
        secondary: '#7B3F1A',
        bandA: '#F5B959',
        bandB: '#A35224',
        storm: '#FFF0C2',
        glow: '#F7A93B',
      },
      surveyRadius: 245,
      surveyTime: 3.4,
      credits: 280,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Hydrogen-rich golden upper corona allows direct fuel skimming between 128m and 225m orbital bands.',
      tag: 'FUEL SCOOP GIANT',
    },
    {
      id: 'orpheus-drift',
      name: 'Orpheus Drift',
      classification: 'CRYO-COMET NUCLEUS',
      ring: 'mid',
      kind: 'comet',
      x: 270,
      y: -1190,
      radius: 42,
      gravity: 1100,
      o2Bonus: 45,
      tailAngle: -0.62,
      palette: {
        primary: '#9EE8F7',
        secondary: '#37728C',
        accent: '#E3FDFF',
        glow: '#6AF2FF',
      },
      surveyRadius: 175,
      surveyTime: 2.9,
      credits: 290,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Sublimating oxygen-ice coma replenishes +45% O2 Reserve on survey completion; isotopic age 4.1 Gyr.',
      tag: '+45% O2 RESERVE',
    },
    {
      id: 'cinder-belt',
      name: 'Cinder Belt',
      classification: 'METALLIC ORE CLUSTER',
      ring: 'mid',
      kind: 'asteroids',
      x: -1245,
      y: -210,
      radius: 58,
      gravity: 1400,
      hazardRadius: 104,
      hazardType: 'MICRO-METEOROIDS',
      hazardRate: 6.5,
      palette: {
        primary: '#8A847D',
        secondary: '#453F3B',
        accent: '#E8A85A',
        glow: '#E69F52',
      },
      surveyRadius: 195,
      surveyTime: 3.3,
      credits: 310,
      cloaked: true,
      discovered: false,
      surveyed: false,
      finding: 'Shattered nickel-iron planetoid core hiding an intact autonomous prospecting telemetry array.',
      tag: 'CLOAKED / DEBRIS',
    },
    {
      id: 'nereid-spire',
      name: 'Nereid Spire',
      classification: 'CRYO-RINGED ICE GIANT',
      ring: 'mid',
      kind: 'ice-giant',
      x: -975,
      y: 965,
      radius: 68,
      gravity: 5100,
      ringInner: 90,
      ringOuter: 136,
      ringTilt: 0.52,
      palette: {
        primary: '#2A739C',
        secondary: '#123354',
        bandA: '#5DD0E8',
        bandB: '#1E547A',
        glow: '#5BE2FF',
        ringA: 'rgba(130, 224, 255, 0.52)',
        ringB: 'rgba(92, 146, 255, 0.34)',
      },
      surveyRadius: 205,
      surveyTime: 3.2,
      credits: 320,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Polar methane aurorae oscillate in a 17-second cadence synced with deep outer-ring radio echoes.',
      tag: 'MID-RING SURVEY',
    },
    {
      id: 'vespera-prism',
      name: 'Vespera Prism',
      classification: 'CRYSTALLINE ANOMALY',
      ring: 'outer',
      kind: 'crystal',
      x: 1840,
      y: -810,
      radius: 56,
      gravity: 2200,
      palette: {
        primary: '#9D6BFF',
        secondary: '#2A1D5C',
        accent: '#52FFE8',
        glow: '#A678FF',
      },
      surveyRadius: 200,
      surveyTime: 3.6,
      credits: 420,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Zero-entropy lattice refracts starlight into coherent telemetry pulses; unlocks deep-frontier optics.',
      tag: 'HIGH-VALUE ANOMALY',
    },
    {
      id: 'thalassa-rift',
      name: 'Thalassa Rift',
      classification: 'BINARY MAGNETAR RELAY',
      ring: 'outer',
      kind: 'binary',
      x: -1810,
      y: -1240,
      radius: 62,
      gravity: 6600,
      hazardRadius: 145,
      hazardType: 'MAGNETAR FLARE',
      hazardRate: 10.5,
      palette: {
        primary: '#FF5E7E',
        secondary: '#37E8FF',
        accent: '#FFF4CC',
        glow: '#FF6B8B',
      },
      surveyRadius: 230,
      surveyTime: 3.8,
      credits: 480,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Twin degenerate cores exchange plasma bridges every 4.2s; gravitational lensing exposes outer void.',
      tag: 'EXTREME HAZARD / 480 CR',
    },
    {
      id: 'solace-shoal',
      name: 'Solace Shoal',
      classification: 'EMERALD GAS-DWARF',
      ring: 'outer',
      kind: 'gas-giant',
      x: 1450,
      y: 1480,
      radius: 90,
      gravity: 6800,
      fuelScoop: true,
      scoopInner: 112,
      scoopOuter: 205,
      hazardRadius: 108,
      hazardType: 'CRUSH DEPTH',
      hazardRate: 11.5,
      palette: {
        primary: '#239E8C',
        secondary: '#104A4A',
        bandA: '#54E0C3',
        bandB: '#1A6E69',
        storm: '#C7FFF4',
        glow: '#3BF0CF',
      },
      surveyRadius: 230,
      surveyTime: 3.5,
      credits: 360,
      cloaked: false,
      discovered: true,
      surveyed: false,
      finding: 'Frontier deuterium-rich cloud deck acts as a deep-sector fuel station for outer-ring expeditions.',
      tag: 'FRONTIER FUEL SCOOP',
    },
    {
      id: 'erebus-monolith',
      name: 'Erebus Monolith',
      classification: 'OBSIDIAN CARTOGRAPHY SPIRE',
      ring: 'outer',
      kind: 'monolith',
      x: -540,
      y: 2110,
      radius: 48,
      gravity: 1600,
      palette: {
        primary: '#243047',
        secondary: '#0C1220',
        accent: '#38F2D6',
        glow: '#4BF5E0',
      },
      surveyRadius: 195,
      surveyTime: 4.0,
      credits: 550,
      cloaked: true,
      discovered: false,
      surveyed: false,
      finding: 'Ancient obsidian obelisk etched with a star map predating human flight; apex prize of Sector 07-K.',
      tag: 'APEX CLOAKED RELIC',
    },
  ];

  // Attach procedural decorative details (satellites, craters, asteroid shards) deterministically.
  const rng = createSeededRng(709142);
  for (const body of bodies) {
    body.seed = Math.floor(rng() * 1e7);
    body.surveyProgress = body.surveyed ? 1 : 0;
    body.pingAlpha = 0;
    body.orbitAngle = Math.atan2(body.y, body.x);
    body.orbitRadius = Math.hypot(body.x, body.y);

    if (body.kind === 'asteroids') {
      body.shards = Array.from({ length: 16 }, (_, idx) => {
        const a = (idx / 16) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const dist = 34 + rng() * 58;
        return {
          angle: a,
          dist,
          speed: (0.12 + rng() * 0.22) * (idx % 2 === 0 ? 1 : -1),
          size: 5 + rng() * 10,
          rot: rng() * Math.PI * 2,
          vertices: 5 + Math.floor(rng() * 3),
        };
      });
    } else if (body.kind === 'crystal') {
      body.facets = Array.from({ length: 8 }, (_, idx) => ({
        angle: (idx / 8) * Math.PI * 2,
        dist: 48 + (idx % 2) * 20,
        len: 14 + rng() * 14,
        speed: 0.25 + (idx % 3) * 0.08,
      }));
    }
  }
  return bodies;
}

/** Generate multi-layer parallax stars and deep nebula clouds for rich atmospheric depth. */
export function createSectorBackdrop(seed = 20261204) {
  const rng = createSeededRng(seed);
  const starColors = ['#E6F4FF', '#B7E5FF', '#FFF3D6', '#9DFCEB', '#FFD3B6', '#C9D8FF'];
  const stars = [];

  // 3 parallax tiers: far (0.12), mid (0.28), near (0.5)
  const tiers = [
    { count: 260, parallax: 0.14, sizeMin: 0.6, sizeMax: 1.4, alphaMin: 0.28, alphaMax: 0.7 },
    { count: 150, parallax: 0.30, sizeMin: 1.0, sizeMax: 2.1, alphaMin: 0.45, alphaMax: 0.9 },
    { count: 70, parallax: 0.52, sizeMin: 1.4, sizeMax: 2.8, alphaMin: 0.55, alphaMax: 1.0 },
  ];

  for (const tier of tiers) {
    for (let i = 0; i < tier.count; i++) {
      stars.push({
        x: (rng() - 0.5) * 3400,
        y: (rng() - 0.5) * 2400,
        parallax: tier.parallax,
        size: tier.sizeMin + rng() * (tier.sizeMax - tier.sizeMin),
        alpha: tier.alphaMin + rng() * (tier.alphaMax - tier.alphaMin),
        twinkleSpeed: 0.7 + rng() * 2.4,
        twinklePhase: rng() * Math.PI * 2,
        color: starColors[Math.floor(rng() * starColors.length)],
      });
    }
  }

  // Hand-composed volumetric nebula pockets positioned to frame major exploration landmarks.
  const nebulae = [
    { x: 520, y: -260, rx: 680, ry: 440, rot: -0.35, colorA: 'rgba(22, 168, 178, 0.20)', colorB: 'rgba(19, 68, 118, 0.12)' },
    { x: 1180, y: 420, rx: 720, ry: 490, rot: 0.25, colorA: 'rgba(224, 132, 42, 0.17)', colorB: 'rgba(116, 46, 28, 0.10)' },
    { x: -490, y: -390, rx: 600, ry: 410, rot: 0.5, colorA: 'rgba(42, 140, 175, 0.17)', colorB: 'rgba(54, 42, 128, 0.12)' },
    { x: -600, y: 360, rx: 560, ry: 380, rot: -0.2, colorA: 'rgba(214, 72, 54, 0.14)', colorB: 'rgba(78, 28, 56, 0.10)' },
    { x: 1810, y: -820, rx: 680, ry: 500, rot: 0.15, colorA: 'rgba(138, 86, 245, 0.22)', colorB: 'rgba(46, 172, 194, 0.13)' },
    { x: -1780, y: -1200, rx: 700, ry: 470, rot: -0.45, colorA: 'rgba(235, 68, 108, 0.19)', colorB: 'rgba(44, 114, 176, 0.12)' },
    { x: -520, y: 2060, rx: 760, ry: 460, rot: 0.2, colorA: 'rgba(34, 188, 168, 0.17)', colorB: 'rgba(22, 46, 94, 0.14)' },
    { x: 1400, y: 1460, rx: 640, ry: 440, rot: -0.3, colorA: 'rgba(36, 184, 152, 0.17)', colorB: 'rgba(18, 66, 92, 0.11)' },
  ];

  return { stars, nebulae };
}

/** Return the sector ring label for a given radial distance from Helios-0. */
export function getSectorZoneName(x, y) {
  const dist = Math.hypot(x, y);
  if (dist < 220) return 'HELIOS-0 RELAY';
  if (dist <= SECTOR_CONFIG.rings[0].radius) return 'INNER RIM';
  if (dist <= SECTOR_CONFIG.rings[1].radius) return 'MID EXPANSE';
  return 'OUTER FRONTIER';
}

/** Return the total count of surveyable targets (excluding home relay). */
export function countSurveyTargets(bodies) {
  return bodies.filter((b) => !b.isHomeBase).length;
}
