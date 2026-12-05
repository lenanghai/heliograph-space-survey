// Bespoke 2D Canvas Deep-Space Renderer: volumetric nebulae, stars & pulsar beams,
// cached procedural planets with split rings, CSV-09 Heliograph ship silhouette,
// visible thrust/RCS drift vectors, curved gravity trajectories, and answering scan waves.

import { createDeterministicRng, fbmNoise1D, clamp } from './rng.js';
import { predictGravityTrajectory, estimateInSystemLeg } from './ship-flight.js';

function buildCelestialSprite(body) {
  const pad = Math.ceil(body.radius * 0.55) + 18;
  const size = (body.radius + pad) * 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = body.radius;
  const rng = createDeterministicRng(body.seed);
  const [c0, c1, c2] = body.palette;

  if (body.kind === 'station') {
    g.save();
    g.translate(cx, cy);
    const halo = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
    halo.addColorStop(0, 'rgba(76, 243, 223, 0.35)');
    halo.addColorStop(1, 'rgba(76, 243, 223, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = c0;
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    g.stroke();

    for (let i = 0; i < 4; i += 1) {
      g.save();
      g.rotate((i * Math.PI) / 2 + Math.PI / 4);
      g.fillStyle = '#143b52';
      g.strokeStyle = c2;
      g.lineWidth = 1.4;
      g.fillRect(r * 0.48, -4.5, r * 0.68, 9);
      g.strokeRect(r * 0.48, -4.5, r * 0.68, 9);
      g.restore();
    }

    g.fillStyle = '#0c2436';
    g.beginPath();
    g.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = c0;
    g.stroke();

    g.fillStyle = c2;
    g.beginPath();
    g.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    g.fill();
    g.restore();
    return off;
  }

  if (body.kind === 'derelict' || body.kind === 'megastructure') {
    g.save();
    g.translate(cx, cy);
    const glow = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.5);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.34)');
    glow.addColorStop(0.6, 'rgba(114, 239, 221, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    g.fill();

    if (body.kind === 'megastructure') {
      g.strokeStyle = c0;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, r * 0.92, -1.15, 1.35);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, r * 0.92, 1.85, 4.45);
      g.stroke();

      g.strokeStyle = c1;
      g.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
        g.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
        g.stroke();
      }
      g.fillStyle = '#18142c';
      g.beginPath();
      g.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = c2;
      g.lineWidth = 2.2;
      g.stroke();
      g.fillStyle = c0;
      g.beginPath();
      g.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      g.fill();
    } else {
      g.rotate(-0.35);
      g.fillStyle = '#1e293b';
      g.strokeStyle = c0;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-r * 0.85, -r * 0.28);
      g.lineTo(r * 0.35, -r * 0.45);
      g.lineTo(r * 0.88, 0);
      g.lineTo(r * 0.25, r * 0.42);
      g.lineTo(-r * 0.72, r * 0.34);
      g.closePath();
      g.fill();
      g.stroke();

      g.strokeStyle = c1;
      g.beginPath();
      g.moveTo(-r * 0.2, -r * 0.68);
      g.lineTo(r * 0.1, r * 0.68);
      g.stroke();

      g.fillStyle = c2;
      g.beginPath();
      g.arc(r * 0.25, -r * 0.05, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    return off;
  }

  // Atmospheric outer limb scatter
  const atmo = g.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.78, cx, cy, r * 1.32);
  atmo.addColorStop(0, c1);
  atmo.addColorStop(0.55, `${c1}44`);
  atmo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = atmo;
  g.beginPath();
  g.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
  g.fill();

  // Clipped spherical planet surface
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();

  const baseGrad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  baseGrad.addColorStop(0, c1);
  baseGrad.addColorStop(0.65, c0);
  baseGrad.addColorStop(1, '#08101d');
  g.fillStyle = baseGrad;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);

  if (body.kind === 'gas_giant') {
    const bands = 13;
    for (let i = 0; i < bands; i += 1) {
      const y0 = cy - r + (i / bands) * r * 2;
      const bh = (r * 2) / bands + 2;
      g.fillStyle = i % 2 === 0 ? `${c2}36` : `${c0}70`;
      g.beginPath();
      g.moveTo(cx - r, y0);
      for (let sx = -r; sx <= r; sx += 10) {
        const wave = Math.sin(sx * 0.06 + i * 1.3) * 3.5;
        g.lineTo(cx + sx, y0 + wave);
      }
      g.lineTo(cx + r, y0 + bh);
      g.lineTo(cx - r, y0 + bh);
      g.closePath();
      g.fill();
    }
    // Great anticyclonic storm eye
    g.fillStyle = `${c2}aa`;
    g.beginPath();
    g.ellipse(cx - r * 0.24, cy + r * 0.16, r * 0.24, r * 0.13, -0.12, 0, Math.PI * 2);
    g.fill();
  } else if (body.kind === 'volcanic' || body.kind === 'crystal_world') {
    for (let i = 0; i < 9; i += 1) {
      const px = cx + rng.range(-r * 0.72, r * 0.72);
      const py = cy + rng.range(-r * 0.72, r * 0.72);
      const cr = rng.range(r * 0.12, r * 0.28);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.beginPath();
      g.arc(px, py, cr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = c2;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(px - cr * 0.8, py);
      g.lineTo(px + cr * 0.9, py + cr * 0.45);
      g.stroke();
    }
  } else {
    // Continents / archipelagos + swirling cloud decks + polar ice caps
    for (let i = 0; i < 8; i += 1) {
      const lx = cx + rng.range(-r * 0.68, r * 0.68);
      const ly = cy + rng.range(-r * 0.62, r * 0.62);
      const rx = rng.range(r * 0.22, r * 0.48);
      const ry = rng.range(r * 0.14, r * 0.32);
      g.fillStyle = body.kind === 'gaia' || body.kind === 'terran' ? `${c2}88` : `${c1}99`;
      g.beginPath();
      g.ellipse(lx, ly, rx, ry, rng.range(-0.6, 0.6), 0, Math.PI * 2);
      g.fill();
    }
    // Polar caps
    g.fillStyle = 'rgba(235, 250, 255, 0.55)';
    g.beginPath();
    g.ellipse(cx, cy - r * 0.88, r * 0.65, r * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    // Cloud streaks
    g.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    g.lineWidth = 3;
    for (let c = 0; c < 5; c += 1) {
      const cyLine = cy - r * 0.55 + c * r * 0.28;
      g.beginPath();
      for (let sx = -r * 0.8; sx <= r * 0.7; sx += 12) {
        const wy = cyLine + fbmNoise1D(sx * 0.04 + c * 5, body.seed) * 9;
        if (sx === -r * 0.8) g.moveTo(cx + sx, wy);
        else g.lineTo(cx + sx, wy);
      }
      g.stroke();
    }
  }

  // Spherical day-night terminator shadow
  const shade = g.createRadialGradient(cx - r * 0.38, cy - r * 0.36, r * 0.2, cx + r * 0.28, cy + r * 0.28, r * 1.25);
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  shade.addColorStop(0.55, 'rgba(0, 0, 0, 0.08)');
  shade.addColorStop(1, 'rgba(2, 6, 16, 0.82)');
  g.fillStyle = shade;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);

  g.restore();

  // Crisp lit crescent rim
  g.strokeStyle = `${c2}88`;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(cx, cy, r, -2.55, -0.35);
  g.stroke();

  return off;
}

function drawPlanetaryRingHalf(ctx, body, sx, sy, frontHalf) {
  if (!body.hasRings) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(body.ringTilt || -0.26);
  const start = frontHalf ? 0 : Math.PI;
  const end = frontHalf ? Math.PI : Math.PI * 2;

  const radii = [
    { rx: body.radius * 1.88, ry: body.radius * 0.54, w: 6.5, alpha: 0.72 },
    { rx: body.radius * 1.56, ry: body.radius * 0.44, w: 3.5, alpha: 0.42 },
  ];
  for (const band of radii) {
    ctx.strokeStyle = body.ringColor || 'rgba(160, 232, 245, 0.5)';
    ctx.globalAlpha = band.alpha;
    ctx.lineWidth = band.w;
    ctx.beginPath();
    ctx.ellipse(0, 0, band.rx, band.ry, 0, start, end);
    ctx.stroke();
  }
  ctx.restore();
}

export function createSpaceRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const spriteCache = new Map();
  const starLayers = [];
  const starRng = createDeterministicRng(9021042);

  for (let layer = 0; layer < 3; layer += 1) {
    const stars = [];
    const count = layer === 0 ? 150 : layer === 1 ? 95 : 48;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: starRng.range(0, 2200),
        y: starRng.range(0, 1500),
        size: layer === 2 ? starRng.range(1.6, 2.8) : starRng.range(0.7, 1.6),
        alpha: starRng.range(0.32, 0.94),
        tint: starRng.pick(['#ffffff', '#cceeff', '#ffe5b4', '#d8cbff']),
        sparkle: layer === 2 && starRng.chance(0.45),
      });
    }
    starLayers.push({ depth: 0.12 + layer * 0.16, stars });
  }

  function getSprite(body) {
    const key = `${body.systemId}:${body.id}`;
    if (!spriteCache.has(key)) {
      spriteCache.set(key, buildCelestialSprite(body));
    }
    return spriteCache.get(key);
  }

  function drawVolumetricNebula(system, camX, camY, w, h) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#040814');
    bg.addColorStop(0.5, '#071122');
    bg.addColorStop(1, '#040a16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (const cloud of system.dustClouds) {
      const sx = w * 0.5 + (cloud.x - camX * 0.45);
      const sy = h * 0.5 + (cloud.y - camY * 0.45);
      if (sx < -cloud.radius || sx > w + cloud.radius || sy < -cloud.radius || sy > h + cloud.radius) continue;
      const rgb = cloud.colorIndex === 0 ? system.nebulaPrimary : system.nebulaSecondary;
      const grad = ctx.createRadialGradient(sx, sy, cloud.radius * 0.08, sx, sy, cloud.radius);
      grad.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${cloud.alpha})`);
      grad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${cloud.alpha * 0.42})`);
      grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, cloud.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax starfield + drift streaks
    for (const layer of starLayers) {
      for (const st of layer.stars) {
        const sx = ((st.x - camX * layer.depth) % w + w) % w;
        const sy = ((st.y - camY * layer.depth) % h + h) % h;
        ctx.fillStyle = st.tint;
        ctx.globalAlpha = st.alpha;
        ctx.fillRect(sx, sy, st.size, st.size);
        if (st.sparkle) {
          ctx.strokeStyle = st.tint;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx - 4.5, sy + 1);
          ctx.lineTo(sx + 6.5, sy + 1);
          ctx.moveTo(sx + 1, sy - 4.5);
          ctx.lineTo(sx + 1, sy + 6.5);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStarWithCorona(system, toScreen, elapsed) {
    const center = toScreen(0, 0);
    const r = system.starRadius;

    // Pulsar sweeping relativistic radiation cones
    if (system.hazardKind === 'pulsar') {
      for (let b = 0; b < 2; b += 1) {
        const ang = system.pulsarAngle + b * Math.PI;
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.rotate(ang);
        const beamGrad = ctx.createLinearGradient(0, 0, 1250, 0);
        beamGrad.addColorStop(0, 'rgba(224, 170, 255, 0.58)');
        beamGrad.addColorStop(0.35, 'rgba(114, 239, 221, 0.24)');
        beamGrad.addColorStop(1, 'rgba(157, 78, 221, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(1250, -165);
        ctx.lineTo(1250, 165);
        ctx.lineTo(0, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Corona outer glow
    const corona = ctx.createRadialGradient(center.x, center.y, r * 0.4, center.x, center.y, r * 3.1);
    corona.addColorStop(0, system.starColor);
    corona.addColorStop(0.34, `${system.coronaColor}aa`);
    corona.addColorStop(0.7, `${system.coronaColor}24`);
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Solar prominence loops
    ctx.strokeStyle = `${system.coronaColor}aa`;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + elapsed * 0.18;
      const px = center.x + Math.cos(a) * (r * 0.96);
      const py = center.y + Math.sin(a) * (r * 0.96);
      ctx.beginPath();
      ctx.arc(px, py, r * 0.24, a - 1.1, a + 1.1);
      ctx.stroke();
    }

    // Photosphere core
    const core = ctx.createRadialGradient(center.x - r * 0.2, center.y - r * 0.2, r * 0.1, center.x, center.y, r);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.55, system.starColor);
    core.addColorStop(1, system.coronaColor);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Binary companion star if binary
    if (system.binary) {
      const compAng = elapsed * 0.35 + 0.9;
      const bx = center.x + Math.cos(compAng) * (r * 1.85);
      const by = center.y + Math.sin(compAng) * (r * 1.85);
      const cr = r * 0.46;
      const cGlow = ctx.createRadialGradient(bx, by, cr * 0.2, bx, by, cr * 2.4);
      cGlow.addColorStop(0, '#ffffff');
      cGlow.addColorStop(0.4, system.secondaryStarColor || '#ffaa44');
      cGlow.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = cGlow;
      ctx.beginPath();
      ctx.arc(bx, by, cr * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hazard danger perimeter ring
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255, 138, 76, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(center.x, center.y, r + 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawExplorerShipAndDrift(gameState, toScreen) {
    const { ship, currentSystem } = gameState;
    const traj = predictGravityTrajectory(currentSystem, ship, 42, 0.15);

    // Curved gravitational trajectory ribbon
    if (traj.points.length > 2) {
      ctx.save();
      ctx.lineWidth = 2.2;
      for (let i = 1; i < traj.points.length; i += 1) {
        const a = toScreen(traj.points[i - 1].x, traj.points[i - 1].y);
        const b = toScreen(traj.points[i].x, traj.points[i].y);
        const fade = (1 - i / traj.points.length) * 0.72;
        ctx.strokeStyle = `rgba(86, 242, 226, ${fade})`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        if (i % 7 === 0) {
          ctx.fillStyle = `rgba(255, 209, 102, ${fade + 0.12})`;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Autopilot plotted route line
    if (ship.autopilotTarget) {
      const sPos = toScreen(ship.x, ship.y);
      const tPos = toScreen(ship.autopilotTarget.x, ship.autopilotTarget.y);
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sPos.x, sPos.y);
      ctx.lineTo(tPos.x, tPos.y);
      ctx.stroke();
      ctx.restore();
    }

    // Fusion exhaust particles & RCS attitude puffs
    for (const p of ship.plumeParticles) {
      const sp = toScreen(p.x, p.y);
      const t = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = t > 0.55 ? `rgba(140, 248, 255, ${t * 0.85})` : `rgba(255, 174, 66, ${t * 0.7})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, p.size * t + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const rcs of ship.rcsPuffs) {
      const sp = toScreen(rcs.x, rcs.y);
      const t = clamp(rcs.life / rcs.maxLife, 0, 1);
      ctx.fillStyle = `rgba(210, 248, 255, ${t * 0.8})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.2 * t + 1, 0, Math.PI * 2);
      ctx.fill();
    }

    const pos = toScreen(ship.x, ship.y);

    // Visible inertial velocity vector ("thrust and drift you can see")
    if (ship.speed > 10) {
      const velAng = Math.atan2(ship.vy, ship.vx);
      const vecLen = clamp(34 + ship.speed * 0.24, 36, 92);
      const vxEnd = pos.x + Math.cos(velAng) * vecLen;
      const vyEnd = pos.y + Math.sin(velAng) * vecLen;

      if (Math.abs(ship.slipAngle) > 0.14) {
        ctx.save();
        ctx.fillStyle = 'rgba(76, 201, 240, 0.13)';
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.arc(pos.x, pos.y, 44, ship.angle, velAng, ship.slipAngle < 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.strokeStyle = '#4cf3df';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(vxEnd, vyEnd);
      ctx.stroke();
      ctx.fillStyle = '#4cf3df';
      ctx.beginPath();
      ctx.arc(vxEnd, vyEnd, 3.6, 0, Math.PI * 2);
      ctx.fill();

      if (Math.abs(ship.slipAngle) > 0.16) {
        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = '#72efdd';
        ctx.textAlign = 'left';
        ctx.fillText('DRIFT VEC', vxEnd + 6, vyEnd + 3);
      }
    }

    // Iconic CSV-09 HELIOGRAPH asymmetric twin-boom survey corvette silhouette
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(ship.angle);
    ctx.scale(1.16, 1.16);

    if (ship.thrusting > 0.05) {
      const flameLen = 22 + ship.thrusting * 18 + Math.sin(gameState.elapsed * 42) * 4;
      for (const ny of [-9, 9]) {
        const fg = ctx.createLinearGradient(-16, ny, -16 - flameLen, ny);
        fg.addColorStop(0, '#ffffff');
        fg.addColorStop(0.35, '#4cf3df');
        fg.addColorStop(1, 'rgba(255, 166, 43, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-14, ny - 3.5);
        ctx.lineTo(-14 - flameLen, ny);
        ctx.lineTo(-14, ny + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Twin outboard fusion nacelles
    ctx.fillStyle = '#1b354d';
    ctx.strokeStyle = '#7bdff2';
    ctx.lineWidth = 1.5;
    for (const ny of [-10, 10]) {
      ctx.beginPath();
      ctx.roundRect(-16, ny - 3.2, 22, 6.4, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Struts & solar radiator wings
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(-2, 10);
    ctx.stroke();

    // Central octagonal explorer fuselage
    ctx.fillStyle = '#e2f1f8';
    ctx.strokeStyle = '#0b1c2c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(7, -8.5);
    ctx.lineTo(-11, -7);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-11, 7);
    ctx.lineTo(7, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Forward magnetometer lance & port interferometry dish
    ctx.strokeStyle = '#4cf3df';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(29, 0);
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-5, -4, 8, 8);
    ctx.fillStyle = '#092234';
    ctx.beginPath();
    ctx.arc(8, 0, 3.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawScannerInterferometry(gameState, toScreen, placedBoxes) {
    const { scanner, ship, currentSystem } = gameState;
    const shipScr = toScreen(ship.x, ship.y);

    for (const p of scanner.pulses) {
      const c = toScreen(p.x, p.y);
      ctx.save();
      ctx.strokeStyle = `rgba(76, 243, 223, ${p.alpha * 0.85})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(c.x, c.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 209, 102, ${p.alpha * 0.42})`;
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(8, p.radius - 22), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Answering echo rings from bodies + signal return vectors
    for (const e of scanner.echoes) {
      const c = toScreen(e.x, e.y);
      ctx.save();
      ctx.strokeStyle = e.color;
      ctx.globalAlpha = e.alpha * 0.9;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, e.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(shipScr.x, shipScr.y);
      ctx.stroke();
      ctx.restore();
    }

    // Active passive/orbital lock reticle on closest body
    if (scanner.activeTargetId) {
      const target = currentSystem.bodies.find((b) => b.id === scanner.activeTargetId);
      if (target) {
        const tc = toScreen(target.x, target.y);
        ctx.save();
        ctx.strokeStyle = target.scanned ? '#56f2b3' : '#ffd166';
        ctx.lineWidth = 2.2;
        const rr = target.radius + 16;
        ctx.beginPath();
        ctx.arc(tc.x, tc.y, rr, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.15, scanner.lockProgress));
        ctx.stroke();
        ctx.restore();
      }
    }
    void placedBoxes;
  }

  function drawCornerRadar(gameState, w, h) {
    const rx = 92;
    const ry = h - 102;
    const rad = 64;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 15, 29, 0.86)';
    ctx.strokeStyle = 'rgba(76, 243, 223, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(76, 243, 223, 0.14)';
    ctx.beginPath();
    ctx.arc(rx, ry, rad * 0.5, 0, Math.PI * 2);
    ctx.moveTo(rx - rad, ry);
    ctx.lineTo(rx + rad, ry);
    ctx.moveTo(rx, ry - rad);
    ctx.lineTo(rx, ry + rad);
    ctx.stroke();

    const scale = rad / 1180;
    // Star dot
    ctx.fillStyle = gameState.currentSystem.starColor;
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();

    for (const b of gameState.currentSystem.bodies) {
      if (!b.revealed) continue;
      const bx = rx + b.x * scale;
      const by = ry + b.y * scale;
      ctx.fillStyle = b.relicUnlock ? '#ffd166' : b.scanned ? '#56f2b3' : '#4cc9f0';
      ctx.beginPath();
      ctx.arc(bx, by, b.stationHub ? 3.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const sx = clamp(rx + gameState.ship.x * scale, rx - rad + 5, rx + rad - 5);
    const sy = clamp(ry + gameState.ship.y * scale, ry - rad + 5, ry + rad - 5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8bd8e8';
    ctx.textAlign = 'center';
    ctx.fillText('LOCAL RADAR', rx, ry + rad + 13);
    ctx.restore();
  }

  function resolveLabelY(x, desiredY, boxW, boxH, placed, w, h) {
    // Keep clear of top-left resource HUD, top-right log HUD, and bottom controls strip
    let y = clamp(desiredY, 64, h - 92);
    for (let iter = 0; iter < 6; iter += 1) {
      let hit = false;
      for (const b of placed) {
        if (Math.abs(x - b.x) < (boxW + b.w) * 0.52 && Math.abs(y - b.y) < (boxH + b.h) * 0.56) {
          y = y >= b.y ? b.y + (boxH + b.h) * 0.58 : b.y - (boxH + b.h) * 0.58;
          y = clamp(y, 64, h - 92);
          hit = true;
        }
      }
      if (!hit) break;
    }
    placed.push({ x, y, w: boxW, h: boxH });
    return y;
  }

  function renderStarSystemScene(gameState) {
    const w = canvas.width;
    const h = canvas.height;
    const { currentSystem, ship } = gameState;

    const camX = ship.x * 0.78;
    const camY = ship.y * 0.78;
    const toScreen = (wx, wy) => ({
      x: w * 0.5 + (wx - camX),
      y: h * 0.5 + (wy - camY),
    });

    drawVolumetricNebula(currentSystem, camX, camY, w, h);

    // Subtle orbital tracks & asteroid ring
    const starScr = toScreen(0, 0);
    ctx.save();
    for (const b of currentSystem.bodies) {
      if (!b.revealed) continue;
      ctx.strokeStyle = b.colonyTarget ? 'rgba(123, 241, 168, 0.22)' : 'rgba(125, 200, 232, 0.11)';
      ctx.setLineDash([4, 8]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(starScr.x, starScr.y, b.orbitRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(182, 204, 226, 0.35)';
    for (const ast of currentSystem.beltAsteroids) {
      const a = ast.angle + gameState.elapsed * ast.speed;
      const ax = starScr.x + Math.cos(a) * ast.dist;
      const ay = starScr.y + Math.sin(a) * ast.dist;
      if (ax > -10 && ax < w + 10 && ay > -10 && ay < h + 10) {
        ctx.fillRect(ax, ay, ast.size, ast.size * 0.75);
      }
    }
    ctx.restore();

    drawStarWithCorona(currentSystem, toScreen, gameState.elapsed);

    // Reserve HUD exclusion zones so planet labels NEVER collide with UI panels or active banner
    const placedBoxes = [
      { x: 165, y: 155, w: 310, h: 280 },
      { x: w * 0.5, y: 32, w: 660, h: 52 },
      { x: w - 185, y: 185, w: 350, h: 330 },
      { x: w * 0.5, y: h - 38, w: 720, h: 74 },
      { x: 92, y: h - 102, w: 165, h: 165 },
    ];
    if (gameState.activeBanner && gameState.activeBanner.timer > 0) {
      placedBoxes.push({ x: w * 0.5, y: h - 132, w: 560, h: 132 });
    }

    // Draw bodies, split rings, fuel-scoop coronas, and collision-free labels
    for (const body of currentSystem.bodies) {
      const sc = toScreen(body.x, body.y);
      if (!body.revealed) {
        if (sc.x > 40 && sc.x < w - 40 && sc.y > 40 && sc.y < h - 60) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.36)';
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, 18 + Math.sin(gameState.elapsed * 3) * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(255, 209, 102, 0.72)';
          ctx.textAlign = 'center';
          ctx.fillText('? UNMASK WITH [SPACE] SCAN', sc.x, sc.y + 32);
          ctx.restore();
        }
        continue;
      }

      if (sc.x < -160 || sc.x > w + 160 || sc.y < -160 || sc.y > h + 160) {
        // Edge directional waypoint chevron for off-screen planets worth reaching
        const ang = Math.atan2(sc.y - h * 0.5, sc.x - w * 0.5);
        const ex = clamp(w * 0.5 + Math.cos(ang) * (w * 0.44), 36, w - 36);
        const ey = clamp(h * 0.5 + Math.sin(ang) * (h * 0.41), 54, h - 78);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = body.relicUnlock ? '#ffd166' : body.scanned ? '#56f2b3' : '#4cf3df';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-6, -5);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }

      // Fuel-scoop golden corona band on gas giants
      if (body.fuelScoopRate) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.34)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, body.radius + 26, 0, Math.PI * 2);
        ctx.arc(sc.x, sc.y, body.radius + 94, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawPlanetaryRingHalf(ctx, body, sc.x, sc.y, false);
      const sprite = getSprite(body);
      ctx.drawImage(sprite, sc.x - sprite.width / 2, sc.y - sprite.height / 2);
      drawPlanetaryRingHalf(ctx, body, sc.x, sc.y, true);

      // Clean diegetic planet tag with route fuel & time decision info
      const leg = estimateInSystemLeg(ship, body.x, body.y, gameState.upgrades, gameState.relics);
      const sitesLeft = body.surfaceSites ? body.surfaceSites.filter((s) => !s.collected).length : 0;
      const subTag = body.stationHub
        ? 'DOCK: REFUEL + REPAIR'
        : body.fuelScoopRate
          ? `FUEL SCOOP +${body.fuelScoopRate}t/s · ${leg.fuelNeeded}t`
          : body.landable
            ? `${sitesLeft > 0 ? `${sitesLeft} ROVER SITES [E]` : 'SURVEYED'} · -${leg.fuelNeeded}t / +${leg.hoursNeeded}h`
            : `${body.credits} CR`;

      const rawY = sc.y < h * 0.36 && sc.y > 145 ? sc.y - body.radius - 26 : sc.y + body.radius + 24;
      const minX = rawY < 410 ? 382 : 210;
      const maxX = rawY < 465 ? w - 412 : w - 125;
      const labelX = clamp(sc.x, minX, maxX);
      const labelY = resolveLabelY(labelX, rawY, 196, 36, placedBoxes, w, h);

      ctx.save();
      ctx.fillStyle = 'rgba(5, 13, 26, 0.84)';
      ctx.strokeStyle = body.orbitBody === body || gameState.ship.orbitBody?.id === body.id
        ? '#ffd166'
        : body.scanned
          ? 'rgba(86, 242, 179, 0.55)'
          : 'rgba(76, 243, 223, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(labelX - 96, labelY - 14, 192, 32, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = body.relicUnlock ? '#ffd166' : '#e8f7ff';
      ctx.fillText(body.name, labelX, labelY - 1);

      ctx.font = '600 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = body.fuelScoopRate ? '#ffd166' : body.scanned ? '#6ef7c4' : '#8fd8eb';
      ctx.fillText(subTag, labelX, labelY + 12);
      ctx.restore();
    }

    drawScannerInterferometry(gameState, toScreen, placedBoxes);
    drawExplorerShipAndDrift(gameState, toScreen);
    drawCornerRadar(gameState, w, h);

    if (gameState.warpFlash > 0.01) {
      ctx.fillStyle = `rgba(180, 245, 255, ${gameState.warpFlash * 0.55})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  return {
    renderStarSystemScene,
  };
}
