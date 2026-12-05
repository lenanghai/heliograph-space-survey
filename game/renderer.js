// High-craft procedural HTML5 Canvas 2D renderer for HELIOGRAPH: Deep Sector Survey.
// Draws multi-layer parallax starfields, volumetric multi-lobe nebulae, offscreen-cached
// procedural planets with organic landmasses, Cassini-gap tilted rings, multi-faceted
// crystalline anomalies, custom survey-vessel silhouette with ion plume & trajectory arc,
// active pulse scanner waves, and the Tactical Deep-Sector Star Chart.

import { SECTOR_CONFIG, createSeededRng } from './galaxy.js';
import { estimateFuelRange, estimateLegFuelCost, predictTrajectoryArc } from './ship.js';

/** Build an offscreen procedural planet texture once per body for sharp 60fps rendering. */
function buildPlanetSprite(body) {
  const pad = 34;
  const size = Math.ceil((body.radius + pad) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = body.radius;
  const rng = createSeededRng(body.seed || 101);

  // Outer multi-stop atmospheric scattering halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r + pad);
  halo.addColorStop(0, body.palette.glow);
  halo.addColorStop(0.36, `${body.palette.glow}66`);
  halo.addColorStop(0.7, `${body.palette.glow}1A`);
  halo.addColorStop(1, 'rgba(7, 11, 20, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r + pad, 0, Math.PI * 2);
  ctx.fill();

  // Clip to planetary disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Base lit sphere gradient (sunlit from upper-left)
  const baseGrad = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.36, r * 0.08, cx, cy, r * 1.15);
  baseGrad.addColorStop(0, body.palette.primary);
  baseGrad.addColorStop(0.68, body.palette.secondary);
  baseGrad.addColorStop(1, '#040812');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  if (body.kind === 'ocean') {
    // Organic archipelago landmasses constructed from jagged polygonal contours
    for (let i = 0; i < 7; i++) {
      const lx = cx + (rng() - 0.5) * r * 1.35;
      const ly = cy + (rng() - 0.5) * r * 1.25;
      const baseR = r * (0.14 + rng() * 0.22);
      const pts = 9;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rng() * Math.PI * 2);
      ctx.beginPath();
      for (let p = 0; p < pts; p++) {
        const a = (p / pts) * Math.PI * 2;
        const rad = baseR * (0.58 + rng() * 0.65);
        const px = Math.cos(a) * rad * 1.25;
        const py = Math.sin(a) * rad * 0.72;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? body.palette.land : '#1E9E93';
      ctx.globalAlpha = 0.52 + rng() * 0.28;
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 255, 232, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // Specular sunlit ocean glint
    const glint = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.38, 2, cx - r * 0.38, cy - r * 0.38, r * 0.45);
    glint.addColorStop(0, 'rgba(195, 255, 252, 0.46)');
    glint.addColorStop(1, 'rgba(195, 255, 252, 0)');
    ctx.fillStyle = glint;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // Sweeping wispy atmospheric cloud bands
    ctx.strokeStyle = body.palette.cloud;
    ctx.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      const yOff = (rng() - 0.5) * r * 1.55;
      ctx.globalAlpha = 0.16 + rng() * 0.28;
      ctx.lineWidth = 1.6 + rng() * 4.2;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy + yOff + 4);
      ctx.bezierCurveTo(
        cx - r * 0.25,
        cy + yOff - 10 + rng() * 20,
        cx + r * 0.25,
        cy + yOff - 10 + rng() * 20,
        cx + r * 0.9,
        cy + yOff - 5,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (body.kind === 'gas-giant' || body.kind === 'ice-giant') {
    // Rich turbulent zonal atmospheric bands
    const bandCount = 16;
    for (let i = 0; i < bandCount; i++) {
      const t = i / bandCount;
      const y = cy - r + t * r * 2;
      const h = (r * 2) / bandCount + 3.5;
      ctx.fillStyle = i % 2 === 0 ? body.palette.bandA : body.palette.bandB;
      ctx.globalAlpha = 0.34 + rng() * 0.36;
      ctx.beginPath();
      ctx.moveTo(cx - r - 8, y);
      ctx.bezierCurveTo(cx - r * 0.3, y + (rng() - 0.5) * 16, cx + r * 0.3, y + (rng() - 0.5) * 16, cx + r + 8, y);
      ctx.lineTo(cx + r + 8, y + h);
      ctx.lineTo(cx - r - 8, y + h);
      ctx.closePath();
      ctx.fill();
    }
    // Luminous anticyclonic storm oval
    ctx.globalAlpha = 0.88;
    const sx = cx - r * 0.16;
    const sy = cy + r * 0.16;
    const stormGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 0.27);
    stormGrad.addColorStop(0, body.palette.storm || '#FFF2CC');
    stormGrad.addColorStop(0.52, body.palette.bandA);
    stormGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = stormGrad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.28, r * 0.15, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (body.kind === 'volcanic') {
    // Basalt impact calderas with lit rims
    for (let i = 0; i < 12; i++) {
      const px = cx + (rng() - 0.5) * r * 1.45;
      const py = cy + (rng() - 0.5) * r * 1.45;
      const cr = 4 + rng() * 11;
      ctx.fillStyle = 'rgba(10, 5, 11, 0.62)';
      ctx.beginPath();
      ctx.arc(px, py, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 148, 92, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // Incandescent magma tectonic fissures
    ctx.strokeStyle = body.palette.lava;
    ctx.shadowColor = body.palette.accent;
    ctx.shadowBlur = 9;
    for (let i = 0; i < 8; i++) {
      ctx.lineWidth = 1.5 + rng() * 2.0;
      ctx.beginPath();
      let x = cx + (rng() - 0.5) * r * 1.15;
      let y = cy + (rng() - 0.5) * r * 1.15;
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (rng() - 0.5) * 26;
        y += (rng() - 0.5) * 24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (body.kind === 'comet') {
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 255, 255, 0.52)' : 'rgba(60, 152, 186, 0.45)';
      ctx.beginPath();
      const ax = cx + (rng() - 0.5) * r * 1.1;
      const ay = cy + (rng() - 0.5) * r * 1.1;
      ctx.arc(ax, ay, 5 + rng() * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dramatic terminator night-side crescent shadow
  const shadowGrad = ctx.createRadialGradient(cx - r * 0.44, cy - r * 0.44, r * 0.26, cx + r * 0.18, cy + r * 0.18, r * 1.22);
  shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
  shadowGrad.addColorStop(0.54, 'rgba(6, 10, 20, 0.16)');
  shadowGrad.addColorStop(0.84, 'rgba(4, 7, 16, 0.74)');
  shadowGrad.addColorStop(1, 'rgba(2, 4, 10, 0.94)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Crisp sunlit atmospheric Fresnel rim light
  ctx.strokeStyle = `${body.palette.glow}DD`;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, -Math.PI * 0.96, Math.PI * 0.18);
  ctx.stroke();

  ctx.restore();
  return { canvas, offset: size / 2 };
}

/** Create the main Canvas 2D renderer with offscreen planet sprite cache. */
export function createRenderer(canvas, bodies) {
  const ctx = canvas.getContext('2d');
  const spriteCache = new Map();

  for (const body of bodies) {
    if (['ocean', 'gas-giant', 'ice-giant', 'volcanic', 'comet'].includes(body.kind)) {
      spriteCache.set(body.id, buildPlanetSprite(body));
    }
  }

  function resize(width, height, dpr = window.devicePixelRatio || 1) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Draw tilted translucent planetary rings with an authentic Cassini division gap. */
  function drawTiltedRingPass(body, isFront) {
    if (!body.ringInner || !body.ringOuter) return;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.ringTilt || -0.32);
    ctx.scale(1, 0.34);

    const startA = isFront ? 0 : Math.PI;
    const endA = isFront ? Math.PI : Math.PI * 2;
    const span = body.ringOuter - body.ringInner;

    // Inner translucent silicate band
    ctx.beginPath();
    ctx.arc(0, 0, body.ringInner + span * 0.24, startA, endA);
    ctx.strokeStyle = body.palette.ringA || 'rgba(116, 238, 224, 0.5)';
    ctx.lineWidth = span * 0.38;
    ctx.stroke();

    // Subtle luminous inner edge highlight
    ctx.beginPath();
    ctx.arc(0, 0, body.ringInner + span * 0.44, startA, endA);
    ctx.strokeStyle = 'rgba(218, 255, 250, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Outer amber/gold ice band separated by a clean Cassini gap
    ctx.beginPath();
    ctx.arc(0, 0, body.ringInner + span * 0.78, startA, endA);
    ctx.strokeStyle = body.palette.ringB || 'rgba(245, 189, 102, 0.42)';
    ctx.lineWidth = span * 0.30;
    ctx.stroke();

    // Outer gossamer ice filament
    ctx.beginPath();
    ctx.arc(0, 0, body.ringOuter - 1.5, startA, endA);
    ctx.strokeStyle = 'rgba(220, 252, 255, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  }

  function drawSpecialBody(body, time) {
    ctx.save();
    ctx.translate(body.x, body.y);

    if (body.kind === 'station') {
      // Helios-0 Survey Relay: rotating octagonal orbital observatory + gold solar wings
      const dockPulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      ctx.strokeStyle = `rgba(56, 242, 214, ${0.24 + dockPulse * 0.16})`;
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, body.dockRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 82);
      glow.addColorStop(0, 'rgba(56, 242, 214, 0.42)');
      glow.addColorStop(1, 'rgba(56, 242, 214, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(time * 0.25);
      ctx.strokeStyle = '#38F2D6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#1B3E5E';
        ctx.strokeStyle = '#F7C96B';
        ctx.lineWidth = 1.5;
        ctx.fillRect(32, -5.5, 24, 11);
        ctx.strokeRect(32, -5.5, 24, 11);
      }
      ctx.restore();

      ctx.fillStyle = '#13263E';
      ctx.strokeStyle = '#7AFCEB';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * 18;
        const py = Math.sin(a) * 18;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#6BFFF2';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'derelict') {
      // Kestrel-9 Derelict: fractured survey hulk with broken solar array & blinking beacon
      ctx.rotate(0.45 + Math.sin(time * 0.35) * 0.08);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 64);
      glow.addColorStop(0, 'rgba(78, 242, 228, 0.34)');
      glow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#7692B3';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-40, -14);
      ctx.lineTo(36, 12);
      ctx.moveTo(-26, -24);
      ctx.lineTo(-10, -2);
      ctx.stroke();

      // Shattered solar panel leaves
      ctx.fillStyle = 'rgba(42, 78, 116, 0.82)';
      ctx.strokeStyle = '#8FB4D6';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-38, -22, 16, 9);
      ctx.strokeRect(-38, -22, 16, 9);
      ctx.fillRect(16, 8, 18, 9);
      ctx.strokeRect(16, 8, 18, 9);

      // Broken central hull
      ctx.fillStyle = '#364A64';
      ctx.strokeStyle = '#A6C4E0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-24, -9);
      ctx.lineTo(15, -13);
      ctx.lineTo(26, 0);
      ctx.lineTo(14, 12);
      ctx.lineTo(-20, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const blink = 0.55 + 0.45 * Math.sin(time * 5.2);
      ctx.fillStyle = `rgba(245, 178, 52, ${blink})`;
      ctx.beginPath();
      ctx.arc(10, -2, 6.0, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'crystal') {
      // Vespera Prism: intricate multi-faceted crystalline anomaly with refracted rays
      const pulse = 0.9 + 0.1 * Math.sin(time * 2.8);
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 140 * pulse);
      glow.addColorStop(0, 'rgba(130, 255, 240, 0.58)');
      glow.addColorStop(0.38, 'rgba(157, 107, 255, 0.36)');
      glow.addColorStop(0.75, 'rgba(72, 148, 255, 0.14)');
      glow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 140 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Refracted light beams radiating through the crystal lattice
      ctx.save();
      ctx.rotate(time * 0.12);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rayGrad = ctx.createLinearGradient(0, 0, Math.cos(a) * 112, Math.sin(a) * 112);
        rayGrad.addColorStop(0, 'rgba(145, 255, 244, 0.42)');
        rayGrad.addColorStop(1, 'rgba(157, 107, 255, 0)');
        ctx.strokeStyle = rayGrad;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 112, Math.sin(a) * 112);
        ctx.stroke();
      }
      ctx.restore();

      // Resonant orbital ring
      ctx.strokeStyle = 'rgba(102, 255, 238, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting faceted crystal spires
      for (const f of body.facets || []) {
        const a = f.angle + time * f.speed;
        const fx = Math.cos(a) * f.dist;
        const fy = Math.sin(a) * f.dist;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(a + Math.PI / 2);
        const fg = ctx.createLinearGradient(0, -f.len * 0.7, 0, f.len * 0.7);
        fg.addColorStop(0, '#9AFFF2');
        fg.addColorStop(0.5, '#A26EFF');
        fg.addColorStop(1, '#3A217A');
        ctx.fillStyle = fg;
        ctx.strokeStyle = '#D0FFFA';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -f.len * 0.72);
        ctx.lineTo(f.len * 0.30, 0);
        ctx.lineTo(0, f.len * 0.72);
        ctx.lineTo(-f.len * 0.30, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Multi-faceted central crystal octahedron with internal specular planes
      ctx.save();
      ctx.rotate(time * 0.25);
      const verts = [
        [0, -48],
        [34, -14],
        [24, 38],
        [-24, 38],
        [-34, -14],
      ];
      const facetColors = ['#9CFFF4', '#B384FF', '#6F4CE6', '#40268C', '#6BE8E8'];
      for (let i = 0; i < verts.length; i++) {
        const v1 = verts[i];
        const v2 = verts[(i + 1) % verts.length];
        ctx.fillStyle = facetColors[i];
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(v1[0], v1[1]);
        ctx.lineTo(v2[0], v2[1]);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(218, 255, 252, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Radiant white-cyan prism heart
      ctx.fillStyle = '#E8FFFD';
      ctx.beginPath();
      ctx.arc(0, -4, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (body.kind === 'binary') {
      const orbA = time * 1.1;
      const sep = 30;
      const ax = Math.cos(orbA) * sep;
      const ay = Math.sin(orbA) * sep;
      const bx = -ax;
      const by = -ay;

      const riftGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, 130);
      riftGlow.addColorStop(0, 'rgba(255, 94, 126, 0.38)');
      riftGlow.addColorStop(0.55, 'rgba(55, 232, 255, 0.20)');
      riftGlow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = riftGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 238, 194, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(Math.sin(time * 4) * 24, Math.cos(time * 4) * 24, bx, by);
      ctx.stroke();

      const drawCore = (x, y, col) => {
        const g = ctx.createRadialGradient(x, y, 2, x, y, 25);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.45, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 25, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCore(ax, ay, '#FF5E7E');
      drawCore(bx, by, '#37E8FF');
    } else if (body.kind === 'asteroids') {
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 92);
      glow.addColorStop(0, 'rgba(232, 168, 90, 0.28)');
      glow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.fill();

      for (const s of body.shards || []) {
        const a = s.angle + time * s.speed;
        const sx = Math.cos(a) * s.dist;
        const sy = Math.sin(a) * s.dist;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(s.rot + time * s.speed * 2);
        ctx.fillStyle = '#59524C';
        ctx.strokeStyle = '#D4A572';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let v = 0; v < s.vertices; v++) {
          const va = (v / s.vertices) * Math.PI * 2;
          const vr = s.size * (v % 2 === 0 ? 1 : 0.74);
          if (v === 0) ctx.moveTo(Math.cos(va) * vr, Math.sin(va) * vr);
          else ctx.lineTo(Math.cos(va) * vr, Math.sin(va) * vr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#F5B056';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'monolith') {
      const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 112);
      glow.addColorStop(0, 'rgba(56, 242, 214, 0.40)');
      glow.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 112, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#101829';
      ctx.strokeStyle = '#38F2D6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(24, -14);
      ctx.lineTo(18, 44);
      ctx.lineTo(-18, 44);
      ctx.lineTo(-24, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#73FFF0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(0, 30);
      ctx.moveTo(-10, -8);
      ctx.lineTo(10, -8);
      ctx.arc(0, 8, 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCometTail(body, time) {
    if (body.kind !== 'comet') return;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.tailAngle || -0.6);
    const shimmer = 1 + Math.sin(time * 2.2) * 0.05;
    const grad = ctx.createLinearGradient(0, 0, 265 * shimmer, 0);
    grad.addColorStop(0, 'rgba(130, 244, 255, 0.62)');
    grad.addColorStop(0.45, 'rgba(72, 198, 232, 0.25)');
    grad.addColorStop(1, 'rgba(7, 11, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -body.radius * 0.72);
    ctx.quadraticCurveTo(130, -body.radius * 1.45, 270 * shimmer, -body.radius * 0.35);
    ctx.lineTo(270 * shimmer, body.radius * 0.55);
    ctx.quadraticCurveTo(130, body.radius * 1.35, 0, body.radius * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** Draw the iconic Heliograph Survey Vessel silhouette with dynamic ion plume & RCS jets. */
  function drawSurveyShip(ship, time) {
    if (ship.trail.length > 2) {
      for (let i = 1; i < ship.trail.length; i++) {
        const a = ship.trail[i - 1];
        const b = ship.trail[i];
        const t = i / ship.trail.length;
        ctx.strokeStyle = `rgba(56, 242, 214, ${t * 0.30})`;
        ctx.lineWidth = 1.4 + t * 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    for (const p of ship.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'core') {
        ctx.fillStyle = `rgba(232, 255, 252, ${alpha})`;
      } else if (p.kind === 'ion') {
        ctx.fillStyle = `rgba(48, 242, 224, ${alpha * 0.92})`;
      } else {
        ctx.fillStyle = `rgba(210, 230, 248, ${alpha * 0.68})`;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.55 + alpha * 0.65), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);

    if (ship.thrusting) {
      const flicker = 0.88 + 0.24 * Math.sin(time * 48);
      const plumeLen = (54 + (ship.upgrades.drive - 1) * 14) * flicker;

      const bloom = ctx.createRadialGradient(-22, 0, 2, -28, 0, plumeLen);
      bloom.addColorStop(0, 'rgba(110, 255, 244, 0.92)');
      bloom.addColorStop(0.45, 'rgba(34, 212, 238, 0.42)');
      bloom.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(-28, 0, plumeLen, 0, Math.PI * 2);
      ctx.fill();

      for (const ny of [-6.2, 6.2]) {
        const cone = ctx.createLinearGradient(-16, ny, -16 - plumeLen, ny);
        cone.addColorStop(0, '#FFFFFF');
        cone.addColorStop(0.28, '#66FFEE');
        cone.addColorStop(0.7, 'rgba(36, 198, 238, 0.60)');
        cone.addColorStop(1, 'rgba(36, 190, 235, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(-16, ny - 3.8);
        ctx.lineTo(-16 - plumeLen, ny);
        ctx.lineTo(-16, ny + 3.8);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Swept twin-outrigger survey wings
    ctx.fillStyle = '#243A56';
    ctx.strokeStyle = '#A6CBE8';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.lineTo(-11, -22);
    ctx.lineTo(-20, -18);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(8, 5);
    ctx.lineTo(-11, 22);
    ctx.lineTo(-20, 18);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold telemetry dish accent
    ctx.strokeStyle = '#F7C254';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-11, -19, 4.4, -0.9, 1.1);
    ctx.stroke();

    // Sculpted spearhead hull
    const hullGrad = ctx.createLinearGradient(-18, -10, 25, 10);
    hullGrad.addColorStop(0, '#4B6988');
    hullGrad.addColorStop(0.55, '#CFE3F6');
    hullGrad.addColorStop(1, '#F5FBFF');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#E6F5FF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(25, 0);
    ctx.lineTo(7, -8.8);
    ctx.lineTo(-16, -9.2);
    ctx.lineTo(-19, -4.2);
    ctx.lineTo(-19, 4.2);
    ctx.lineTo(-16, 9.2);
    ctx.lineTo(7, 8.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing teal cockpit visor
    ctx.fillStyle = '#18F4DC';
    ctx.strokeStyle = '#D4FFF9';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(14.5, 0);
    ctx.lineTo(4, -4.6);
    ctx.lineTo(-3, -3.3);
    ctx.lineTo(-3, 3.3);
    ctx.lineTo(4, 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ship.thrusting ? '#B5FFF8' : '#358E9E';
    ctx.fillRect(-20, -8, 3, 4);
    ctx.fillRect(-20, 4, 3, 4);

    ctx.restore();
  }

  /** Draw flight-mode gameplay viewport centered on the survey vessel. */
  function renderFlightView(state, width, height, time) {
    const { ship, bodies, backdrop, scanner, camera } = state;
    const zoom = camera.zoom || 1.0;

    // Deep luminous obsidian cosmos gradient
    const bgGrad = ctx.createRadialGradient(width * 0.54, height * 0.44, 60, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
    bgGrad.addColorStop(0, '#101F38');
    bgGrad.addColorStop(0.55, '#091224');
    bgGrad.addColorStop(1, '#04070F');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Multi-layer parallax starfield with subtle diffraction glints on bright stars
    for (const s of backdrop.stars) {
      let sx = (s.x - camera.x * s.parallax) % (width + 120);
      let sy = (s.y - camera.y * s.parallax) % (height + 120);
      if (sx < -60) sx += width + 120;
      if (sy < -60) sy += height + 120;
      const tw = 0.74 + 0.26 * Math.sin(time * s.twinkleSpeed + s.twinklePhase);
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
      if (s.size > 2.2) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(sx - s.size * 2.3, sy);
        ctx.lineTo(sx + s.size * 2.3, sy);
        ctx.moveTo(sx, sy - s.size * 2.3);
        ctx.lineTo(sx, sy + s.size * 2.3);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Enter world space
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camera.x, -camera.y);

    // Rich multi-lobe volumetric deep-space nebulae
    for (const neb of backdrop.nebulae) {
      ctx.save();
      ctx.translate(neb.x, neb.y);
      ctx.rotate(neb.rot);
      const grad = ctx.createRadialGradient(0, 0, 16, 0, 0, neb.rx);
      grad.addColorStop(0, neb.colorA.replace('0.20', '0.32').replace('0.17', '0.28').replace('0.19', '0.30').replace('0.22', '0.34').replace('0.14', '0.25'));
      grad.addColorStop(0.48, neb.colorB.replace('0.12', '0.20').replace('0.10', '0.18').replace('0.13', '0.21'));
      grad.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = grad;
      ctx.scale(1, neb.ry / neb.rx);
      ctx.beginPath();
      ctx.arc(0, 0, neb.rx, 0, Math.PI * 2);
      ctx.fill();

      // Secondary offset luminous dust wisp for painterly depth
      const wisp = ctx.createRadialGradient(neb.rx * 0.24, -neb.rx * 0.14, 10, neb.rx * 0.24, -neb.rx * 0.14, neb.rx * 0.62);
      wisp.addColorStop(0, neb.colorA);
      wisp.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = wisp;
      ctx.beginPath();
      ctx.arc(neb.rx * 0.24, -neb.rx * 0.14, neb.rx * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Concentric sector survey ring guidelines
    for (const ring of SECTOR_CONFIG.rings) {
      ctx.strokeStyle = `${ring.color}29`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([14, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Subtle circular Fuel Range boundary around ship
    const fuelReach = estimateFuelRange(ship);
    ctx.strokeStyle = 'rgba(56, 242, 214, 0.18)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, fuelReach, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Plotted waypoint route lines in world space
    if (ship.waypoints.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 184, 75, 0.78)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      for (const wp of ship.waypoints) ctx.lineTo(wp.x, wp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const wp of ship.waypoints) {
        ctx.strokeStyle = '#F5B84B';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw celestial bodies
    for (const body of bodies) {
      if (body.cloaked && !body.discovered) {
        const flicker = 0.24 + 0.18 * Math.sin(time * 3.8 + body.seed);
        ctx.strokeStyle = `rgba(78, 242, 228, ${flicker})`;
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(body.x, body.y, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(128, 252, 238, ${flicker + 0.2})`;
        ctx.font = '700 12px "Cascadia Mono", Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('? UNKNOWN SIGNAL', body.x, body.y - 38);
        continue;
      }

      if (body.fuelScoop) {
        ctx.strokeStyle = 'rgba(245, 184, 75, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.scoopOuter, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (body.hazardRadius) {
        ctx.strokeStyle = 'rgba(255, 92, 108, 0.36)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.hazardRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (!body.isHomeBase && !body.surveyed) {
        const active = scanner.activeTarget && scanner.activeTarget.id === body.id;
        ctx.strokeStyle = active ? 'rgba(56, 242, 214, 0.72)' : 'rgba(130, 178, 212, 0.25)';
        ctx.lineWidth = active ? 2.6 : 1.3;
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.surveyRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (body.surveyProgress > 0) {
          ctx.strokeStyle = '#38F2D6';
          ctx.lineWidth = 5.2;
          ctx.beginPath();
          ctx.arc(body.x, body.y, body.surveyRadius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * body.surveyProgress);
          ctx.stroke();
        }
      }

      drawCometTail(body, time);
      drawTiltedRingPass(body, false);

      const sprite = spriteCache.get(body.id);
      if (sprite) {
        ctx.drawImage(sprite.canvas, body.x - sprite.offset, body.y - sprite.offset);
      } else {
        drawSpecialBody(body, time);
      }

      drawTiltedRingPass(body, true);

      // Tiny orbital moonlet circling Vaelora for living astronomical detail
      if (body.id === 'vaelora') {
        const ma = time * 0.45 + 0.8;
        const mx = body.x + Math.cos(ma) * 184;
        const my = body.y + Math.sin(ma) * 86;
        ctx.fillStyle = '#C9E6F5';
        ctx.beginPath();
        ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(5, 9, 18, 0.55)';
        ctx.beginPath();
        ctx.arc(mx + 2.2, my + 2, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (body.pingAlpha > 0.02) {
        ctx.strokeStyle = `rgba(78, 255, 236, ${body.pingAlpha})`;
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.radius + 24 + (1 - body.pingAlpha) * 34, 0, Math.PI * 2);
        ctx.stroke();
      }

      const labelY = body.y + body.radius + (body.ringOuter ? 48 : 30);
      ctx.textAlign = 'center';
      ctx.font = '700 15px "Bahnschrift", "Segoe UI", sans-serif';
      ctx.fillStyle = body.surveyed ? '#70FCE0' : '#F4F9FF';
      ctx.fillText(body.name.toUpperCase(), body.x, labelY);

      ctx.font = '700 11.5px "Cascadia Mono", Consolas, monospace';
      const statusText = body.isHomeBase
        ? 'REFUEL / REPAIR HUB'
        : body.surveyed
          ? `CHARTED · +${body.credits} CR`
          : body.surveyProgress > 0
            ? `SURVEYING ${Math.round(body.surveyProgress * 100)}%`
            : `${body.classification} · ${body.credits} CR`;
      ctx.fillStyle = body.surveyed ? '#38F2D6' : body.fuelScoop ? '#F7C254' : '#9CC0DF';
      ctx.fillText(statusText, body.x, labelY + 16);
    }

    // Fuel scoop plasma tether beam
    if (ship.scoopingFrom) {
      const target = ship.scoopingFrom;
      const grad = ctx.createLinearGradient(target.x, target.y, ship.x, ship.y);
      grad.addColorStop(0, 'rgba(245, 184, 75, 0.14)');
      grad.addColorStop(0.5, 'rgba(245, 198, 92, 0.78)');
      grad.addColorStop(1, 'rgba(84, 252, 232, 0.96)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(target.x, target.y);
      ctx.quadraticCurveTo(
        (target.x + ship.x) * 0.5 + Math.sin(time * 9) * 18,
        (target.y + ship.y) * 0.5 + Math.cos(time * 9) * 18,
        ship.x,
        ship.y,
      );
      ctx.stroke();
    }

    // Dotted predicted Newtonian trajectory arc
    const arcPoints = predictTrajectoryArc(ship, bodies, 46, 0.085);
    for (let i = 2; i < arcPoints.length; i += 2) {
      const pt = arcPoints[i];
      const fade = 1 - i / arcPoints.length;
      ctx.fillStyle = `rgba(98, 252, 236, ${fade * 0.92})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.7 + fade * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expanding active radial scanner pulses
    for (const pulse of scanner.pulses) {
      const bandGrad = ctx.createRadialGradient(
        pulse.x,
        pulse.y,
        Math.max(1, pulse.radius - 46),
        pulse.x,
        pulse.y,
        pulse.radius,
      );
      bandGrad.addColorStop(0, 'rgba(56, 242, 214, 0)');
      bandGrad.addColorStop(0.74, `rgba(56, 242, 214, ${pulse.alpha * 0.18})`);
      bandGrad.addColorStop(1, `rgba(116, 255, 244, ${pulse.alpha * 0.48})`);
      ctx.fillStyle = bandGrad;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(98, 255, 242, ${Math.min(1, pulse.alpha * 1.15)})`;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (pulse.radius > 75) {
        ctx.strokeStyle = `rgba(245, 184, 75, ${pulse.alpha * 0.48})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 10]);
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, pulse.radius - 60, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Signal Lock-On telemetry vectors & clean non-overlapping callout pills
    for (const sig of scanner.lockedSignals) {
      const alpha = Math.min(1, sig.ttl / 2.5);
      const b = sig.body;
      ctx.save();
      ctx.strokeStyle = sig.newlyRevealed
        ? `rgba(245, 184, 75, ${alpha * 0.88})`
        : `rgba(56, 242, 214, ${alpha * 0.78})`;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const rLock = b.radius + 26;
      ctx.lineWidth = 2.8;
      for (let q = 0; q < 4; q++) {
        const a0 = q * (Math.PI / 2) + 0.25 + time * 0.4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rLock, a0, a0 + 0.45);
        ctx.stroke();
      }

      // Position callout cleanly offset to the side of the dashed vector
      const vx = b.x - ship.x;
      const vy = b.y - ship.y;
      const vLen = Math.max(1, Math.hypot(vx, vy));
      const nx = -vy / vLen;
      const ny = vx / vLen;
      const mx = ship.x + vx * 0.46 + nx * 24;
      const my = ship.y + vy * 0.46 + ny * 24;
      const tag = `${b.name.toUpperCase()} · ${Math.round(sig.dist)}m`;
      ctx.font = '700 12.5px "Cascadia Mono", Consolas, monospace';
      const tw = ctx.measureText(tag).width + 18;
      ctx.fillStyle = `rgba(9, 17, 32, ${alpha * 0.92})`;
      ctx.fillRect(mx - tw / 2, my - 12, tw, 22);
      ctx.strokeStyle = sig.newlyRevealed ? `rgba(245, 184, 75, ${alpha})` : `rgba(56, 242, 214, ${alpha})`;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(mx - tw / 2, my - 12, tw, 22);
      ctx.fillStyle = sig.newlyRevealed ? '#FFD980' : '#8AFFF2';
      ctx.textAlign = 'center';
      ctx.fillText(tag, mx, my + 3);
      ctx.restore();
    }

    drawSurveyShip(ship, time);

    ctx.restore();

    drawEdgeIndicators(ctx, state, width, height);
  }

  function drawEdgeIndicators(ctx, state, width, height) {
    const { ship, bodies, camera } = state;
    const zoom = camera.zoom || 1.0;
    const marginX = 76;
    const marginY = 74;

    for (const body of bodies) {
      if (body.cloaked && !body.discovered) continue;
      const sx = width / 2 + (body.x - camera.x) * zoom;
      const sy = height / 2 + (body.y - camera.y) * zoom;
      if (sx > 40 && sx < width - 40 && sy > 40 && sy < height - 40) continue;

      const angle = Math.atan2(body.y - ship.y, body.x - ship.x);
      const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
      if (dist > 1550 && !body.isHomeBase) continue;

      const edgeX = Math.max(marginX, Math.min(width - marginX, width / 2 + Math.cos(angle) * (width * 0.44)));
      const edgeY = Math.max(marginY, Math.min(height - marginY, height / 2 + Math.sin(angle) * (height * 0.42)));

      ctx.save();
      ctx.translate(edgeX, edgeY);
      ctx.rotate(angle);
      ctx.fillStyle = body.isHomeBase ? '#38F2D6' : body.fuelScoop ? '#F5B84B' : body.surveyed ? '#49C9AE' : '#D5EAFF';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -5.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  /** Draw the Tactical Deep-Sector Star Chart view (toggled with M). */
  function renderTacticalMapView(state, width, height, time) {
    const { ship, bodies, backdrop, hoveredBody } = state;
    const centerX = width * 0.47;
    const centerY = height * 0.51;
    const mapScale = Math.min(width * 0.72, height * 0.84) / (SECTOR_CONFIG.maxRadius * 2.02);

    const bg = ctx.createRadialGradient(centerX, centerY, 40, centerX, centerY, Math.max(width, height) * 0.8);
    bg.addColorStop(0, '#0F1F3A');
    bg.addColorStop(0.65, '#070F1E');
    bg.addColorStop(1, '#04070E');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(66, 130, 178, 0.10)';
    ctx.lineWidth = 1;
    const gridStep = 48;
    for (let x = centerX % gridStep; x < width; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = centerY % gridStep; y < height; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    for (let i = 0; i < backdrop.stars.length; i += 2) {
      const s = backdrop.stars[i];
      const sx = centerX + s.x * 0.36;
      const sy = centerY + s.y * 0.36;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = s.alpha * 0.42;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(centerX, centerY);

    ctx.strokeStyle = 'rgba(72, 168, 212, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * SECTOR_CONFIG.maxRadius * mapScale, Math.sin(a) * SECTOR_CONFIG.maxRadius * mapScale);
      ctx.stroke();
    }

    for (const neb of backdrop.nebulae) {
      const nx = neb.x * mapScale;
      const ny = neb.y * mapScale;
      const nr = neb.rx * mapScale;
      const g = ctx.createRadialGradient(nx, ny, 4, nx, ny, nr);
      g.addColorStop(0, neb.colorA);
      g.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Concentric Sector Ring boundaries
    for (const ring of SECTOR_CONFIG.rings) {
      const r = ring.radius * mapScale;
      ctx.strokeStyle = `${ring.color}6A`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 11px "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = `${ring.color}DD`;
      ctx.textAlign = 'center';
      ctx.fillText(ring.label, 0, -r + 14);
    }

    // Ship FUEL RANGE RING with clean non-overlapping arc badge at 10:30 position
    const sx = ship.x * mapScale;
    const sy = ship.y * mapScale;
    const fuelRangePx = estimateFuelRange(ship) * mapScale;

    const rangeFill = ctx.createRadialGradient(sx, sy, 8, sx, sy, fuelRangePx);
    rangeFill.addColorStop(0, 'rgba(56, 242, 214, 0.14)');
    rangeFill.addColorStop(0.85, 'rgba(56, 242, 214, 0.06)');
    rangeFill.addColorStop(1, 'rgba(56, 242, 214, 0.01)');
    ctx.fillStyle = rangeFill;
    ctx.beginPath();
    ctx.arc(sx, sy, fuelRangePx, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#38F2D6';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, fuelRangePx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Fuel Range Ring callout badge positioned cleanly on upper-left arc
    const badgeAngle = -Math.PI * 0.72;
    const rlx = sx + Math.cos(badgeAngle) * (fuelRangePx + 14);
    const rly = sy + Math.sin(badgeAngle) * (fuelRangePx + 14);
    const rangeTag = `FUEL RANGE · ${Math.round(ship.fuel)}/${ship.maxFuel}`;
    ctx.font = '700 11.5px "Cascadia Mono", Consolas, monospace';
    const rw = ctx.measureText(rangeTag).width + 14;
    ctx.fillStyle = 'rgba(8, 18, 34, 0.92)';
    ctx.fillRect(rlx - rw / 2, rly - 10, rw, 19);
    ctx.strokeStyle = '#38F2D6';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rlx - rw / 2, rly - 10, rw, 19);
    ctx.fillStyle = '#6BFFF0';
    ctx.textAlign = 'center';
    ctx.fillText(rangeTag, rlx, rly + 3);

    // Multi-hop Plotted Expedition Route with perpendicular-offset fuel cost pills
    if (ship.waypoints.length > 0) {
      let prevX = ship.x;
      let prevY = ship.y;
      for (let i = 0; i < ship.waypoints.length; i++) {
        const wp = ship.waypoints[i];
        const x1 = prevX * mapScale;
        const y1 = prevY * mapScale;
        const x2 = wp.x * mapScale;
        const y2 = wp.y * mapScale;
        const dist = Math.hypot(wp.x - prevX, wp.y - prevY);
        const legFuel = estimateLegFuelCost(ship, dist);

        ctx.strokeStyle = '#F5B84B';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([9, 5]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Place HOP fuel pill cleanly outward from sector center so consecutive legs never collide
        const midX = (x1 + x2) * 0.5;
        const midY = (y1 + y2) * 0.5;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        let normX = -dy / len;
        let normY = dx / len;
        // Orient normal outward away from origin (0, 0) for clean separation around ring legs
        if (normX * midX + normY * midY < 0) {
          normX = -normX;
          normY = -normY;
        }
        const mx = midX + normX * 22;
        const my = midY + normY * 22;

        const pill = `HOP ${i + 1} · -${legFuel}F`;
        ctx.font = '700 11px "Cascadia Mono", Consolas, monospace';
        const pw = ctx.measureText(pill).width + 14;
        ctx.fillStyle = 'rgba(10, 18, 34, 0.96)';
        ctx.fillRect(mx - pw / 2, my - 10, pw, 19);
        ctx.strokeStyle = '#F5B84B';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(mx - pw / 2, my - 10, pw, 19);
        ctx.fillStyle = '#FFE28A';
        ctx.textAlign = 'center';
        ctx.fillText(pill, mx, my + 3);

        prevX = wp.x;
        prevY = wp.y;
      }
    }

    // Plot every celestial site
    for (const body of bodies) {
      const bx = body.x * mapScale;
      const by = body.y * mapScale;
      const markerR = body.isHomeBase ? 9 : Math.max(6.5, Math.min(15, body.radius * mapScale * 1.15));

      if (body.cloaked && !body.discovered) {
        ctx.strokeStyle = 'rgba(130, 198, 224, 0.52)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 11px "Cascadia Mono", Consolas, monospace';
        ctx.fillStyle = 'rgba(154, 214, 236, 0.78)';
        ctx.textAlign = 'center';
        ctx.fillText('? CLOAKED SIGNAL', bx, by + 22);
        continue;
      }

      if (body.fuelScoop) {
        ctx.strokeStyle = 'rgba(245, 184, 75, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(bx, by, markerR + 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (body.ringInner) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(body.ringTilt || -0.3);
        ctx.strokeStyle = 'rgba(130, 238, 230, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, markerR * 1.9, markerR * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const isHover = hoveredBody && hoveredBody.id === body.id;
      ctx.fillStyle = body.palette.primary;
      ctx.strokeStyle = isHover ? '#FFE285' : body.surveyed ? '#42F5D8' : '#FFFFFF';
      ctx.lineWidth = isHover ? 3.2 : body.surveyed ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.arc(bx, by, markerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '700 12px "Bahnschrift", "Segoe UI", sans-serif';
      ctx.fillStyle = body.surveyed ? '#70FCE0' : '#F4F9FF';
      ctx.fillText(body.name.toUpperCase(), bx, by + markerR + 15);

      ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
      const sub = body.isHomeBase
        ? 'BASE HUB'
        : body.fuelScoop
          ? (body.surveyed ? 'CHARTED · FUEL SCOOP' : `FUEL SCOOP · ${body.credits} CR`)
          : body.o2Bonus
            ? (body.surveyed ? 'CHARTED · +O2' : `+45% O2 · ${body.credits} CR`)
            : body.surveyed
              ? 'CHARTED'
              : `${body.credits} CR`;
      ctx.fillStyle = body.fuelScoop ? '#F7C254' : body.o2Bonus ? '#7CEBFF' : body.surveyed ? '#38F2D6' : '#96BAD8';
      ctx.fillText(sub, bx, by + markerR + 27);
    }

    // Ship marker on chart
    const shipPulse = 0.7 + 0.3 * Math.sin(time * 4.5);
    ctx.strokeStyle = `rgba(56, 242, 214, ${shipPulse})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sx, sy, 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#38F2D6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -6.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    return { centerX, centerY, mapScale };
  }

  function render(state, width, height, time) {
    if (state.mapMode) {
      state.lastMapTransform = renderTacticalMapView(state, width, height, time);
    } else {
      renderFlightView(state, width, height, time);
    }
  }

  return { resize, render };
}
