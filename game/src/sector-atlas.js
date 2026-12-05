// Procedural 7-system Helios Reach star cluster, hyperlane route planner,
// relic technology unlocks, and multi-tier planetary expedition definitions.

import { createDeterministicRng, hashSystemSeed, clamp } from './rng.js';

export const RELIC_CATALOG = {
  ramScoop: {
    id: 'ramScoop',
    code: 'MAG-SCOOP',
    name: 'Magnetic Corona Scoop',
    effectText: '+75% gas-giant & solar-wind fuel harvest; enables zero-dock deep hops',
    shortTag: '+75% FUEL SCOOP',
  },
  cryoShield: {
    id: 'cryoShield',
    code: 'CRYO-SHIELD',
    name: 'Cryo-Lattice Thermal Shield',
    effectText: '-70% hull damage from Binary Flares & Pulsar Radiation sweeps',
    shortTag: '-70% FLARE/RAD DMG',
  },
  phaseDrive: {
    id: 'phaseDrive',
    code: 'PHASE-SAIL',
    name: 'Precursor Harmonic Phase Sail',
    effectText: '-35% hyperjump fuel & -30% transit days; reveals deep-rim jump lanes',
    shortTag: '-35% JUMP FUEL',
  },
  coreDrill: {
    id: 'coreDrill',
    code: 'GRAV-DRILL',
    name: 'Gravimetric Resonance Drill',
    effectText: '+50% surface sample yield & instant subsurface vein lock on rover',
    shortTag: '+50% ROVER YIELD',
  },
  sanctuaryKey: {
    id: 'sanctuaryKey',
    code: 'ARK-CIPHER',
    name: 'Elysium Sanctuary Astro-Cipher',
    effectText: 'Unlocks the hidden hyperlane to Class-M colony world Elysium Prime',
    shortTag: 'SANCTUARY UNLOCKED',
  },
};

const SYSTEM_BLUEPRINTS = [
  {
    id: 'solis-gate',
    name: 'SOLIS GATE',
    tier: 1,
    starClass: 'G2V Amber Star',
    hazardLabel: 'CALM CORONA',
    hazardKind: 'calm',
    chartX: 0.16,
    chartY: 0.54,
    starColor: '#ffbe55',
    coronaColor: '#ff7b29',
    nebulaPrimary: [24, 92, 138],
    nebulaSecondary: [212, 132, 48],
    starRadius: 88,
    binary: false,
    links: ['cygnus-twin', 'verdant-shoal'],
    bodies: [
      {
        id: 'aegis-hub',
        name: 'AEGIS-0 ANCHORAGE',
        kind: 'station',
        classLabel: 'FRONTIER REFUEL & REPAIR HUB',
        orbitRadius: 310,
        orbitAngle: -2.45,
        orbitSpeed: 0.012,
        radius: 26,
        palette: ['#4cf3df', '#165a72', '#ffd166'],
        landable: false,
        stationHub: true,
        credits: 120,
        spectrum: [0.35, 0.72, 0.45, 0.25, 0.88],
        lore: 'Automated frontier drydock; restores fuel reserves and hull plating at mission time cost.',
      },
      {
        id: 'vaelora',
        name: 'VAELORA',
        kind: 'ocean_ringed',
        classLabel: 'RINGED PELAGIC OCEAN WORLD',
        orbitRadius: 560,
        orbitAngle: -0.48,
        orbitSpeed: 0.008,
        radius: 56,
        hasRings: true,
        ringColor: 'rgba(130, 236, 228, 0.55)',
        ringTilt: -0.32,
        palette: ['#136f8a', '#2ec4b6', '#cbf3f0'],
        skyTop: '#071b2e',
        skyHorizon: '#1d6f84',
        groundPrimary: '#17485c',
        groundAccent: '#48f5e2',
        landable: true,
        habitabilityGain: 18,
        credits: 240,
        spectrum: [0.95, 0.82, 0.64, 0.78, 0.22],
        lore: 'Bioluminescent kelp shoals beneath silicate-ice rings; prime pelagic biosignature.',
      },
      {
        id: 'pyrrha',
        name: 'PYRRHA MINOR',
        kind: 'volcanic',
        classLabel: 'SULFURIC CALDERA MOON',
        orbitRadius: 820,
        orbitAngle: 1.92,
        orbitSpeed: 0.006,
        radius: 36,
        palette: ['#4a1e1b', '#d9532f', '#ffb703'],
        skyTop: '#1c0b12',
        skyHorizon: '#782919',
        groundPrimary: '#361a18',
        groundAccent: '#ff7b29',
        landable: true,
        habitabilityGain: 6,
        credits: 210,
        spectrum: [0.18, 0.91, 0.86, 0.20, 0.34],
        lore: 'Tidal magma fissures vent rich deuterium-iridium isotopes ideal for rover fuel synthesis.',
      },
      {
        id: 'cinder-relay',
        name: 'CINDER-7 DERELICT',
        kind: 'derelict',
        classLabel: 'CLOAKED TELEMETRY HULK',
        orbitRadius: 980,
        orbitAngle: -1.35,
        orbitSpeed: 0.004,
        radius: 24,
        cloaked: true,
        palette: ['#8ecae6', '#ffb703', '#fb8500'],
        skyTop: '#080e1c',
        skyHorizon: '#1d3557',
        groundPrimary: '#222b3a',
        groundAccent: '#ffd166',
        landable: true,
        habitabilityGain: 4,
        credits: 260,
        spectrum: [0.22, 0.68, 0.92, 0.14, 0.76],
        lore: 'Drifting vanguard hull; blackbox reveals rich fuel-scoop bands in Cygnus Twin.',
      },
    ],
  },
  {
    id: 'cygnus-twin',
    name: 'CYGNUS TWIN',
    tier: 2,
    starClass: 'B8V + K1V Binary Pair',
    hazardLabel: 'SOLAR FLARE SURGES',
    hazardKind: 'flare',
    chartX: 0.36,
    chartY: 0.26,
    starColor: '#7be0ff',
    secondaryStarColor: '#ffaa44',
    coronaColor: '#3aa8ff',
    nebulaPrimary: [28, 118, 196],
    nebulaSecondary: [242, 152, 56],
    starRadius: 78,
    binary: true,
    links: ['solis-gate', 'verdant-shoal', 'vela-pulsar', 'crimson-maw'],
    bodies: [
      {
        id: 'borealis-iv',
        name: 'BOREALIS-IV',
        kind: 'gas_giant',
        classLabel: 'BANDED DEUTERIUM GAS GIANT',
        orbitRadius: 510,
        orbitAngle: 0.55,
        orbitSpeed: 0.007,
        radius: 74,
        hasRings: true,
        ringColor: 'rgba(138, 208, 255, 0.52)',
        ringTilt: 0.28,
        fuelScoopRate: 15.5,
        palette: ['#1d4e89', '#00b4d8', '#ffd166'],
        landable: false,
        credits: 280,
        spectrum: [0.64, 0.35, 0.24, 0.89, 0.42],
        lore: 'Dense hydrogen-3 upper corona; skim between 95m and 165m altitude to replenish ship fuel.',
      },
      {
        id: 'cryos',
        name: 'CRYOS EUROPA',
        kind: 'ice_moon',
        classLabel: 'CRYO-GEYSER SUBSURFACE MOON',
        orbitRadius: 790,
        orbitAngle: -0.95,
        orbitSpeed: 0.006,
        radius: 38,
        palette: ['#caf0f8', '#48cae4', '#023e8a'],
        skyTop: '#071428',
        skyHorizon: '#1c5d85',
        groundPrimary: '#1d3f5e',
        groundAccent: '#7bf2ff',
        landable: true,
        habitabilityGain: 15,
        credits: 290,
        spectrum: [0.98, 0.44, 0.32, 0.74, 0.48],
        lore: 'Pressurized brine plumes erupt through crystalline ice ridges under twin-sun twilight.',
      },
      {
        id: 'icarus-array',
        name: 'ICARUS COLLECTOR',
        kind: 'megastructure',
        classLabel: 'PRECURSOR SOLAR HARVESTER',
        orbitRadius: 960,
        orbitAngle: 2.35,
        orbitSpeed: 0.004,
        radius: 30,
        cloaked: true,
        relicUnlock: 'ramScoop',
        palette: ['#ffd166', '#4cc9f0', '#f77f00'],
        skyTop: '#0d1528',
        skyHorizon: '#3b4f78',
        groundPrimary: '#242f44',
        groundAccent: '#ffd166',
        landable: true,
        habitabilityGain: 8,
        credits: 360,
        spectrum: [0.30, 0.62, 0.88, 0.40, 0.96],
        lore: 'Intact magnetic funnel coil; salvaging it upgrades ship coronal fuel-scooping by +75%.',
      },
    ],
  },
  {
    id: 'verdant-shoal',
    name: 'VERDANT SHOAL',
    tier: 2,
    starClass: 'K0V Golden Dwarf Nebula',
    hazardLabel: 'IONIZED SPORE DRIFT',
    hazardKind: 'nebula',
    chartX: 0.39,
    chartY: 0.74,
    starColor: '#ffd166',
    coronaColor: '#38d39f',
    nebulaPrimary: [18, 134, 108],
    nebulaSecondary: [82, 183, 136],
    starRadius: 82,
    binary: false,
    links: ['solis-gate', 'cygnus-twin', 'vela-pulsar', 'aether-rift'],
    bodies: [
      {
        id: 'thalassa',
        name: 'THALASSA ARCHIPELAGO',
        kind: 'terran',
        classLabel: 'BIOLUMINESCENT SUPER-EARTH',
        orbitRadius: 520,
        orbitAngle: -0.35,
        orbitSpeed: 0.008,
        radius: 52,
        palette: ['#1b4332', '#40916c', '#74c69d'],
        skyTop: '#07211d',
        skyHorizon: '#237a68',
        groundPrimary: '#1a3c34',
        groundAccent: '#56f2b3',
        landable: true,
        habitabilityGain: 22,
        credits: 320,
        spectrum: [0.92, 0.60, 0.52, 0.95, 0.36],
        lore: 'Warm emerald atolls and oxygen-rich cloud decks; high-grade botanical genetic samples.',
      },
      {
        id: 'solace-giant',
        name: 'VERIDIAN-VI',
        kind: 'gas_giant',
        classLabel: 'EMERALD RINGED HELIUM GIANT',
        orbitRadius: 810,
        orbitAngle: 1.48,
        orbitSpeed: 0.005,
        radius: 68,
        hasRings: true,
        ringColor: 'rgba(104, 240, 192, 0.48)',
        ringTilt: -0.24,
        fuelScoopRate: 14.0,
        palette: ['#145346', '#2ec4b6', '#b7efc5'],
        landable: false,
        credits: 270,
        spectrum: [0.58, 0.30, 0.28, 0.82, 0.38],
        lore: 'Calm upper helium bands serve as a safe refuel waypoint toward the outer magnetar.',
      },
      {
        id: 'wayfarer-vault',
        name: 'WAYFARER MONOLITH',
        kind: 'megastructure',
        classLabel: 'ANCIENT THERMAL VAULT',
        orbitRadius: 990,
        orbitAngle: -2.15,
        orbitSpeed: 0.004,
        radius: 28,
        cloaked: true,
        relicUnlock: 'cryoShield',
        palette: ['#64dfdf', '#80ffdb', '#ffd166'],
        skyTop: '#061a1e',
        skyHorizon: '#16525b',
        groundPrimary: '#193238',
        groundAccent: '#64dfdf',
        landable: true,
        habitabilityGain: 10,
        credits: 380,
        spectrum: [0.42, 0.55, 0.84, 0.50, 0.94],
        lore: 'Crystalline metamaterial lattice; unlocks Cryo-Thermal Shield (-70% flare & pulsar damage).',
      },
    ],
  },
  {
    id: 'vela-pulsar',
    name: 'VELA PULSAR',
    tier: 3,
    starClass: 'PSR Millisecond Magnetar',
    hazardLabel: 'SWEEPING PULSAR BEAMS',
    hazardKind: 'pulsar',
    chartX: 0.62,
    chartY: 0.46,
    starColor: '#e0aaff',
    coronaColor: '#9d4edd',
    nebulaPrimary: [98, 42, 168],
    nebulaSecondary: [46, 196, 214],
    starRadius: 52,
    binary: false,
    links: ['cygnus-twin', 'verdant-shoal', 'crimson-maw', 'aether-rift', 'elysium-sanctuary'],
    bodies: [
      {
        id: 'chronos-ring',
        name: 'CHRONOS DYSON ARC',
        kind: 'megastructure',
        classLabel: 'SHATTERED PRECURSOR MEGA-RING',
        orbitRadius: 540,
        orbitAngle: -0.62,
        orbitSpeed: 0.007,
        radius: 44,
        hasRings: true,
        ringColor: 'rgba(244, 196, 98, 0.62)',
        ringTilt: 0.36,
        relicUnlock: 'phaseDrive',
        palette: ['#ffd166', '#c77dff', '#48cae4'],
        skyTop: '#140826',
        skyHorizon: '#4c1d7a',
        groundPrimary: '#26183b',
        groundAccent: '#e0aaff',
        landable: true,
        habitabilityGain: 12,
        credits: 460,
        spectrum: [0.26, 0.78, 0.94, 0.32, 0.99],
        lore: 'Kilometer-scale waveguide harvesting magnetar torque; grants Harmonic Phase Sail (-35% jump fuel).',
      },
      {
        id: 'obsidian-core',
        name: 'OBSIDIAN DIAMOND',
        kind: 'crystal_world',
        classLabel: 'CARBON-LATTICE PLANETOID',
        orbitRadius: 840,
        orbitAngle: 1.75,
        orbitSpeed: 0.005,
        radius: 40,
        palette: ['#3c096c', '#9d4edd', '#72efdd'],
        skyTop: '#100620',
        skyHorizon: '#3b1564',
        groundPrimary: '#211136',
        groundAccent: '#72efdd',
        landable: true,
        habitabilityGain: 9,
        credits: 390,
        spectrum: [0.16, 0.88, 0.96, 0.28, 0.85],
        lore: 'Compressed diamond ridges refract pulsar flashes across violet quartz canyons.',
      },
    ],
  },
  {
    id: 'crimson-maw',
    name: 'CRIMSON MAW',
    tier: 3,
    starClass: 'M2Iab Red Supergiant',
    hazardLabel: 'CORONAL MASS EJECTIONS',
    hazardKind: 'flare',
    chartX: 0.64,
    chartY: 0.18,
    starColor: '#ff595e',
    coronaColor: '#ff924c',
    nebulaPrimary: [164, 36, 59],
    nebulaSecondary: [232, 118, 44],
    starRadius: 104,
    binary: false,
    links: ['cygnus-twin', 'vela-pulsar', 'elysium-sanctuary'],
    bodies: [
      {
        id: 'gargantua-ix',
        name: 'GARGANTUA-IX',
        kind: 'gas_giant',
        classLabel: 'SUPERHEATED CRIMSON GAS TITAN',
        orbitRadius: 560,
        orbitAngle: 0.82,
        orbitSpeed: 0.006,
        radius: 78,
        hasRings: true,
        ringColor: 'rgba(255, 158, 102, 0.52)',
        ringTilt: -0.29,
        fuelScoopRate: 18.5,
        palette: ['#6a040f', '#dc2f02', '#ffba08'],
        landable: false,
        credits: 350,
        spectrum: [0.52, 0.76, 0.44, 0.80, 0.52],
        lore: 'Rich plasma bands yield extreme fuel-scoop rates for shielded survey ships.',
      },
      {
        id: 'ark3-wreck',
        name: 'ARK-3 COLONY WRECK',
        kind: 'derelict',
        classLabel: 'FIRST-WAVE SEEDSHIP CORE',
        orbitRadius: 880,
        orbitAngle: -1.62,
        orbitSpeed: 0.004,
        radius: 32,
        cloaked: true,
        relicUnlock: 'coreDrill',
        palette: ['#ffba08', '#f48c06', '#90e0ef'],
        skyTop: '#21090d',
        skyHorizon: '#7c1d24',
        groundPrimary: '#361619',
        groundAccent: '#ffba08',
        landable: true,
        habitabilityGain: 14,
        credits: 440,
        spectrum: [0.38, 0.84, 0.90, 0.46, 0.92],
        lore: 'Seedship vault holds Gravimetric Resonance Drill (+50% rover sample & fuel synthesis).',
      },
    ],
  },
  {
    id: 'aether-rift',
    name: 'AETHER RIFT',
    tier: 3,
    starClass: 'White Dwarf Prism Singularity',
    hazardLabel: 'GRAVITY LENS SHEAR',
    hazardKind: 'nebula',
    chartX: 0.66,
    chartY: 0.80,
    starColor: '#caf0f8',
    coronaColor: '#48cae4',
    nebulaPrimary: [26, 117, 159],
    nebulaSecondary: [144, 92, 224],
    starRadius: 58,
    binary: false,
    links: ['verdant-shoal', 'vela-pulsar', 'elysium-sanctuary'],
    bodies: [
      {
        id: 'vespera',
        name: 'VESPERA PRISM',
        kind: 'ice_moon',
        classLabel: 'RINGED GLASS-ICE GIANT',
        orbitRadius: 530,
        orbitAngle: -0.85,
        orbitSpeed: 0.007,
        radius: 58,
        hasRings: true,
        ringColor: 'rgba(162, 238, 255, 0.58)',
        ringTilt: 0.31,
        fuelScoopRate: 13.5,
        palette: ['#0077b6', '#48cae4', '#e0aaff'],
        skyTop: '#07172b',
        skyHorizon: '#235e88',
        groundPrimary: '#1a3652',
        groundAccent: '#90e0ef',
        landable: true,
        habitabilityGain: 16,
        credits: 410,
        spectrum: [0.90, 0.48, 0.66, 0.72, 0.78],
        lore: 'Sub-zero ammonia seas beneath prismatic ice arches; rich cryo-organic matrices.',
      },
      {
        id: 'echo9-spire',
        name: 'ECHO-9 ASTRO-SPIRE',
        kind: 'megastructure',
        classLabel: 'SANCTUARY GATEWAY CIPHER',
        orbitRadius: 860,
        orbitAngle: 1.38,
        orbitSpeed: 0.005,
        radius: 30,
        cloaked: true,
        relicUnlock: 'sanctuaryKey',
        palette: ['#72efdd', '#ffd166', '#c77dff'],
        skyTop: '#0a1126',
        skyHorizon: '#2c3d75',
        groundPrimary: '#1d2645',
        groundAccent: '#72efdd',
        landable: true,
        habitabilityGain: 12,
        credits: 490,
        spectrum: [0.44, 0.64, 0.88, 0.58, 0.99],
        lore: 'Decodes the locked hyperlane vector into Elysium Sanctuary for final Ark colonization.',
      },
    ],
  },
  {
    id: 'elysium-sanctuary',
    name: 'ELYSIUM SANCTUARY',
    tier: 4,
    starClass: 'G1V Twin-Ring Sanctuary Star',
    hazardLabel: 'GARDEN BIOSPHERE',
    hazardKind: 'calm',
    lockedInitially: true,
    chartX: 0.88,
    chartY: 0.48,
    starColor: '#ffe17d',
    coronaColor: '#52b788',
    nebulaPrimary: [26, 128, 116],
    nebulaSecondary: [236, 188, 84],
    starRadius: 86,
    binary: false,
    links: ['vela-pulsar', 'crimson-maw', 'aether-rift'],
    bodies: [
      {
        id: 'elysium-prime',
        name: 'ELYSIUM PRIME',
        kind: 'gaia',
        classLabel: 'CLASS-M HABITABLE ARK WORLD',
        orbitRadius: 560,
        orbitAngle: -0.42,
        orbitSpeed: 0.007,
        radius: 62,
        hasRings: true,
        ringColor: 'rgba(136, 244, 200, 0.54)',
        ringTilt: -0.22,
        colonyTarget: true,
        palette: ['#1b4332', '#2ec4b6', '#ffe6a7'],
        skyTop: '#082630',
        skyHorizon: '#2ba88c',
        groundPrimary: '#1c4438',
        groundAccent: '#7bf1a8',
        landable: true,
        habitabilityGain: 35,
        credits: 750,
        spectrum: [0.99, 0.54, 0.48, 0.99, 0.88],
        lore: 'Breathable N2-O2 atmosphere, magnetosphere, liquid oceans — deploy Rover Genesis Beacon to found New Helios.',
      },
    ],
  },
];

function createSurfaceSitesForBody(body, sysId, seed) {
  if (!body.landable) return [];
  const rng = createDeterministicRng(hashSystemSeed(`${sysId}:${body.id}`, seed));
  const sites = [
    {
      id: `${body.id}-vein`,
      kind: 'isotope_vein',
      label: 'DEUTERIUM VENT',
      x: 260 + rng.range(-25, 25),
      collected: false,
      fuelGain: 22,
      hullGain: 8,
      credits: Math.round(body.credits * 0.35),
      habitabilityGain: 0,
      relicUnlock: null,
      summary: 'Synthesized +22t Deuterium Fuel & +8% Nanite Hull Sealant from pressurized fissure.',
    },
    {
      id: `${body.id}-bio`,
      kind: 'biosample',
      label: body.colonyTarget ? 'GENESIS ARK BEACON SITE' : 'CORE BIOSIGNATURE',
      x: 640 + rng.range(-30, 30),
      collected: false,
      fuelGain: 8,
      hullGain: 0,
      credits: Math.round(body.credits * 0.45),
      habitabilityGain: body.habitabilityGain || 10,
      colonySite: Boolean(body.colonyTarget),
      relicUnlock: null,
      summary: body.colonyTarget
        ? 'COLONY GENESIS BEACON DEPLOYED — Humanity’s Ark habitat anchor is online!'
        : `Cataloged ${body.name} subsurface core; +${body.habitabilityGain || 10}% Ark Habitability Index.`,
    },
    {
      id: `${body.id}-relic`,
      kind: 'precursor_node',
      label: body.relicUnlock ? `${RELIC_CATALOG[body.relicUnlock].code} VAULT` : 'XENO-MONOLITH',
      x: 920 + rng.range(-25, 25),
      collected: false,
      fuelGain: 12,
      hullGain: 6,
      credits: Math.round(body.credits * 0.55),
      habitabilityGain: 5,
      relicUnlock: body.relicUnlock || null,
      summary: body.relicUnlock
        ? `RELIC UNLOCKED: ${RELIC_CATALOG[body.relicUnlock].name} (${RELIC_CATALOG[body.relicUnlock].shortTag})`
        : `Decoded monolith star-tables from ${body.name}; deep-sector telemetry enriched.`,
    },
  ];
  return sites;
}

export function buildHeliosSectorAtlas(seed = 20261205) {
  const systems = SYSTEM_BLUEPRINTS.map((bp, sysIdx) => {
    const sysSeed = hashSystemSeed(bp.id, seed + sysIdx * 31);
    const rng = createDeterministicRng(sysSeed);
    const dustClouds = [];
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const dist = rng.range(140, 920);
      dustClouds.push({
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        radius: rng.range(280, 520),
        colorIndex: i % 2,
        alpha: rng.range(0.16, 0.28),
      });
    }
    const beltAsteroids = [];
    const beltRadius = rng.range(640, 740);
    for (let i = 0; i < 42; i += 1) {
      const a = (i / 42) * Math.PI * 2 + rng.range(-0.06, 0.06);
      beltAsteroids.push({
        angle: a,
        dist: beltRadius + rng.range(-38, 38),
        size: rng.range(2.2, 6.2),
        speed: rng.range(0.002, 0.0045),
      });
    }

    const bodies = bp.bodies.map((b) => {
      const x = Math.cos(b.orbitAngle) * b.orbitRadius;
      const y = Math.sin(b.orbitAngle) * b.orbitRadius;
      return {
        ...b,
        systemId: bp.id,
        seed: hashSystemSeed(`${bp.id}/${b.id}`, seed),
        x,
        y,
        revealed: !b.cloaked,
        scanned: b.stationHub ? true : false,
        landedCount: 0,
        surfaceSites: createSurfaceSitesForBody(b, bp.id, seed),
        echoTimer: 0,
      };
    });

    return {
      ...bp,
      seed: sysSeed,
      visited: sysIdx === 0,
      unlocked: !bp.lockedInitially,
      pulsarAngle: 0.42,
      flarePhase: sysIdx * 1.1,
      dustClouds,
      beltAsteroids,
      bodies,
    };
  });

  return {
    seed,
    systems,
    byId: Object.fromEntries(systems.map((s) => [s.id, s])),
  };
}

export function isSanctuaryReady(gameState) {
  return Boolean(
    gameState.relics.sanctuaryKey ||
      gameState.arkHabitability >= 70 ||
      Object.keys(gameState.relics).length >= 3
  );
}

export function computeHyperjumpCost(atlas, fromId, toId, relics = {}) {
  const a = atlas.byId[fromId];
  const b = atlas.byId[toId];
  if (!a || !b) return { reachable: false, linked: false, fuelCost: 999, transitDays: 9.9, hazardRisk: 'NONE' };
  const linked = a.links.includes(toId) || b.links.includes(fromId);
  const dx = (b.chartX - a.chartX) * 100;
  const dy = (b.chartY - a.chartY) * 100;
  const chartDist = Math.hypot(dx, dy);
  const phaseMult = relics.phaseDrive ? 0.65 : 1.0;
  const unlinkedPenalty = linked ? 1.0 : 1.55;
  const fuelCost = Math.round(clamp(chartDist * 0.92 * phaseMult * unlinkedPenalty, 8, 78) * 10) / 10;
  const transitDays = Math.round(clamp(chartDist * 0.085 * (relics.phaseDrive ? 0.7 : 1.0), 0.8, 6.5) * 10) / 10;
  let hazardRisk = 'LOW';
  if (b.hazardKind === 'pulsar') hazardRisk = relics.cryoShield ? 'MITIGATED' : 'HIGH PULSAR';
  else if (b.hazardKind === 'flare') hazardRisk = relics.cryoShield ? 'SHIELDED' : 'SOLAR FLARE';
  else if (b.bodies.some((body) => body.fuelScoopRate)) hazardRisk = 'FUEL SCOOP';
  return {
    reachable: linked || Boolean(relics.phaseDrive),
    linked,
    fuelCost,
    transitDays,
    hazardRisk,
    hasScoopGiant: b.bodies.some((body) => Boolean(body.fuelScoopRate)),
  };
}

export function planOptimalJumpRoute(atlas, startId, goalId, relics = {}) {
  if (!startId || !goalId || startId === goalId) return [];
  const dist = { [startId]: 0 };
  const prev = {};
  const queue = [startId];
  const visited = new Set();

  while (queue.length > 0) {
    queue.sort((u, v) => (dist[u] ?? 1e9) - (dist[v] ?? 1e9));
    const cur = queue.shift();
    if (cur === goalId) break;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const sys = atlas.byId[cur];
    if (!sys) continue;
    for (const nextId of sys.links) {
      const nextSys = atlas.byId[nextId];
      if (!nextSys || !nextSys.unlocked) continue;
      const leg = computeHyperjumpCost(atlas, cur, nextId, relics);
      const score = (dist[cur] ?? 0) + leg.fuelCost - (leg.hasScoopGiant ? 4.5 : 0);
      if (score < (dist[nextId] ?? 1e9)) {
        dist[nextId] = score;
        prev[nextId] = cur;
        queue.push(nextId);
      }
    }
  }

  if (!prev[goalId]) return [];
  const hops = [];
  let walk = goalId;
  while (walk && walk !== startId) {
    const from = prev[walk];
    const leg = computeHyperjumpCost(atlas, from, walk, relics);
    hops.unshift({ from, to: walk, ...leg });
    walk = from;
  }
  return hops;
}

export function unlockRelicCapability(gameState, relicId) {
  const relic = RELIC_CATALOG[relicId];
  if (!relic || gameState.relics[relicId]) return null;
  gameState.relics[relicId] = true;
  if (relicId === 'sanctuaryKey' || isSanctuaryReady(gameState)) {
    const sanctuary = gameState.atlas.byId['elysium-sanctuary'];
    if (sanctuary) sanctuary.unlocked = true;
  }
  return relic;
}
