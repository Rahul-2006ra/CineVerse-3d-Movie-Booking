import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MovieOption } from '../data/movies';

let cachedIsSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  if (typeof document === 'undefined') {
    cachedIsSoftwareGl = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedIsSoftwareGl;
  } catch {
    cachedIsSoftwareGl = false;
    return false;
  }
}

export const IS_SOFTWARE_GL = detectSoftwareWebGL();

function addVertexShade(geometry: THREE.BufferGeometry, brightness: number): THREE.BufferGeometry {
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = brightness;
    colors[i * 3 + 1] = brightness;
    colors[i * 3 + 2] = brightness;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function makePart(
  geo: THREE.BufferGeometry,
  brightness: number,
  options: {
    pos?: [number, number, number];
    rotX?: number;
    rotZ?: number;
  } = {},
): THREE.BufferGeometry {
  if (options.rotX) geo.rotateX(options.rotX);
  if (options.rotZ) geo.rotateZ(options.rotZ);
  if (options.pos) geo.translate(options.pos[0], options.pos[1], options.pos[2]);
  return addVertexShade(geo, brightness);
}

/**
 * Composite multi-part Standard cinema seat facing -Z (screen), bottom-center pivot at y=0.
 */
export function createStandardSeatGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Pedestal footplate
    makePart(new THREE.BoxGeometry(0.32, 0.04, 0.36), 0.55, { pos: [0, 0.02, 0.04] }),
    // Center riser stanchion
    makePart(new THREE.BoxGeometry(0.14, 0.28, 0.22), 0.62, { pos: [0, 0.17, 0.05] }),
    // Plush seat pan
    makePart(new THREE.BoxGeometry(0.50, 0.11, 0.48), 0.96, { pos: [0, 0.35, -0.02] }),
    // Front waterfall cushion lip
    makePart(new THREE.CylinderGeometry(0.055, 0.055, 0.50, 10), 1.0, {
      pos: [0, 0.35, -0.25],
      rotZ: Math.PI / 2,
    }),
    // Contoured backrest (angled backward toward +Z)
    makePart(new THREE.BoxGeometry(0.48, 0.48, 0.10), 0.94, {
      pos: [0, 0.62, 0.20],
      rotX: 0.16,
    }),
    // Headrest bolster
    makePart(new THREE.BoxGeometry(0.40, 0.15, 0.11), 1.05, {
      pos: [0, 0.89, 0.24],
      rotX: 0.10,
    }),
    // Left & right armrests
    makePart(new THREE.BoxGeometry(0.075, 0.06, 0.42), 0.78, { pos: [-0.275, 0.50, -0.01] }),
    makePart(new THREE.BoxGeometry(0.075, 0.06, 0.42), 0.78, { pos: [0.275, 0.50, -0.01] }),
    // Armrest supports
    makePart(new THREE.BoxGeometry(0.055, 0.18, 0.08), 0.64, { pos: [-0.275, 0.40, 0.12] }),
    makePart(new THREE.BoxGeometry(0.055, 0.18, 0.08), 0.64, { pos: [0.275, 0.40, 0.12] }),
    // Cupholders
    makePart(new THREE.CylinderGeometry(0.036, 0.032, 0.05, 10), 0.56, { pos: [-0.275, 0.515, -0.21] }),
    makePart(new THREE.CylinderGeometry(0.036, 0.032, 0.05, 10), 0.56, { pos: [0.275, 0.515, -0.21] }),
  ];

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Composite multi-part wider Lounge Recliner facing -Z (screen), bottom-center pivot at y=0.
 */
export function createReclinerSeatGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Wide motorized base sled
    makePart(new THREE.BoxGeometry(0.74, 0.14, 0.56), 0.55, { pos: [0, 0.07, 0.05] }),
    // Extended angled footrest ottoman
    makePart(new THREE.BoxGeometry(0.68, 0.10, 0.34), 0.90, {
      pos: [0, 0.25, -0.36],
      rotX: -0.28,
    }),
    // Deep luxury seat cushion
    makePart(new THREE.BoxGeometry(0.72, 0.16, 0.54), 1.0, { pos: [0, 0.32, -0.02] }),
    // Reclined winged backrest
    makePart(new THREE.BoxGeometry(0.72, 0.56, 0.14), 0.94, {
      pos: [0, 0.62, 0.24],
      rotX: 0.26,
    }),
    // Side bolsters
    makePart(new THREE.BoxGeometry(0.09, 0.44, 0.14), 0.85, {
      pos: [-0.34, 0.60, 0.18],
      rotX: 0.26,
    }),
    makePart(new THREE.BoxGeometry(0.09, 0.44, 0.14), 0.85, {
      pos: [0.34, 0.60, 0.18],
      rotX: 0.26,
    }),
    // Wide plush pillow headrest
    makePart(new THREE.BoxGeometry(0.56, 0.18, 0.15), 1.06, {
      pos: [0, 0.92, 0.32],
      rotX: 0.14,
    }),
    // Wide console armrests
    makePart(new THREE.BoxGeometry(0.14, 0.24, 0.58), 0.78, { pos: [-0.41, 0.40, 0.02] }),
    makePart(new THREE.BoxGeometry(0.14, 0.24, 0.58), 0.78, { pos: [0.41, 0.40, 0.02] }),
    // Dual glowing-ring cupholders (recessed cylinders)
    makePart(new THREE.CylinderGeometry(0.042, 0.036, 0.05, 12), 0.52, { pos: [-0.41, 0.525, -0.20] }),
    makePart(new THREE.CylinderGeometry(0.042, 0.036, 0.05, 12), 0.52, { pos: [0.41, 0.525, -0.20] }),
  ];

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Curved concave IMAX screen facing +Z (audience), centered at origin.
 */
export function createCurvedScreenGeometry(
  width: number,
  height: number,
  curveDepth: number,
  segmentsX = 36,
  segmentsY = 6,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segmentsX, segmentsY);
  const pos = geo.attributes.position;
  const halfW = width / 2;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const norm = x / halfW; // -1 to 1
    // Parabolic/cylindrical concave curve toward audience (+Z at outer edges)
    const zOffset = curveDepth * (norm * norm);
    pos.setZ(i, zOffset);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function fillMovieBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  movie: MovieOption,
) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  switch (movie.posterCode) {
    case 'doomsday':
      bg.addColorStop(0, '#040914');
      bg.addColorStop(0.5, '#071b1e');
      bg.addColorStop(1, '#040711');
      break;
    case 'dune':
      bg.addColorStop(0, '#0c0604');
      bg.addColorStop(0.5, '#2b1305');
      bg.addColorStop(1, '#09070c');
      break;
    case 'mysaa':
      bg.addColorStop(0, '#110408');
      bg.addColorStop(0.5, '#2a0912');
      bg.addColorStop(1, '#09040a');
      break;
    case 'golmaal':
      bg.addColorStop(0, '#071022');
      bg.addColorStop(0.5, '#13223b');
      bg.addColorStop(1, '#08121f');
      break;
    case 'mahakali':
      bg.addColorStop(0, '#100418');
      bg.addColorStop(0.5, '#270933');
      bg.addColorStop(1, '#0b0410');
      break;
    case 'lovewar':
      bg.addColorStop(0, '#12060d');
      bg.addColorStop(0.5, '#28101c');
      bg.addColorStop(1, '#09070e');
      break;
    case 'ramjanmabhoomi':
      bg.addColorStop(0, '#140903');
      bg.addColorStop(0.5, '#2d1506');
      bg.addColorStop(1, '#0b0604');
      break;
    case 'janaadesh':
      bg.addColorStop(0, '#050817');
      bg.addColorStop(0.5, '#111836');
      bg.addColorStop(1, '#060811');
      break;
    default:
      bg.addColorStop(0, '#050914');
      bg.addColorStop(0.5, `${movie.accentHex}38`);
      bg.addColorStop(1, '#070a14');
      break;
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Draws the static high-contrast poster visual onto a 2D canvas context.
 */
export function drawScreenPosterFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  movie: MovieOption,
) {
  fillMovieBackdrop(ctx, w, h, movie);

  // Subtle starfield / atmospheric particles
  let seed = movie.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 9173);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 160; i++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const r = 0.5 + rand() * 1.6;
    ctx.fillStyle = `rgba(255,255,255,${0.1 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = w * 0.5;
  const cy = h * 0.44;

  if (movie.posterCode === 'doomsday') {
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.72)');
    glow.addColorStop(0.35, 'rgba(6, 182, 212, 0.35)');
    glow.addColorStop(0.7, 'rgba(14, 116, 144, 0.12)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let ring = 0; ring < 5; ring++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ring * 0.35);
      ctx.strokeStyle =
        ring % 2 === 0 ? 'rgba(52, 211, 153, 0.65)' : 'rgba(34, 211, 238, 0.5)';
      ctx.lineWidth = ring === 0 ? 5 : 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 120 + ring * 34, 72 + ring * 20, 0.18 * ring, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = '#071018';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 108);
    ctx.lineTo(cx + 66, cy - 28);
    ctx.lineTo(cx + 44, cy + 90);
    ctx.lineTo(cx, cy + 120);
    ctx.lineTo(cx - 44, cy + 90);
    ctx.lineTo(cx - 66, cy - 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(cx - 36, cy - 20, 22, 7);
    ctx.fillRect(cx + 14, cy - 20, 22, 7);
  } else if (movie.posterCode === 'dune') {
    const sun = ctx.createRadialGradient(cx, cy - 20, 15, cx, cy - 20, 260);
    sun.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
    sun.addColorStop(0.45, 'rgba(234, 88, 12, 0.42)');
    sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0b0604';
    ctx.beginPath();
    ctx.arc(cx, cy - 20, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#120804';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.28, h * 0.62, w * 0.56, h * 0.78);
    ctx.quadraticCurveTo(w * 0.82, h * 0.9, w, h * 0.65);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else if (movie.posterCode === 'mysaa') {
    const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, 250);
    aura.addColorStop(0, 'rgba(244, 63, 94, 0.78)');
    aura.addColorStop(0.5, 'rgba(190, 18, 60, 0.28)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
    ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 190 + i * 28, cy + 115);
      ctx.lineTo(cx + 120 + i * 28, cy - 120);
      ctx.stroke();
    }
    ctx.fillStyle = '#12050a';
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (movie.posterCode === 'golmaal') {
    const pop = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
    pop.addColorStop(0, 'rgba(234, 179, 8, 0.72)');
    pop.addColorStop(0.45, 'rgba(56, 189, 248, 0.35)');
    pop.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pop;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 4;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 76, cy + Math.sin(ang) * 76);
      ctx.lineTo(cx + Math.cos(ang) * 168, cy + Math.sin(ang) * 168);
      ctx.stroke();
    }
    ctx.fillStyle = '#0c182c';
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = '800 68px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('5', cx, cy + 4);
    ctx.textBaseline = 'alphabetic';
  } else if (movie.posterCode === 'mahakali') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 260);
    aura.addColorStop(0, 'rgba(217, 70, 239, 0.82)');
    aura.addColorStop(0.45, 'rgba(245, 158, 11, 0.32)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 110);
    ctx.lineTo(cx, cy + 105);
    ctx.moveTo(cx - 42, cy - 75);
    ctx.quadraticCurveTo(cx - 42, cy - 15, cx, cy - 15);
    ctx.quadraticCurveTo(cx + 42, cy - 15, cx + 42, cy - 75);
    ctx.stroke();
  } else if (movie.posterCode === 'lovewar') {
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
    glow.addColorStop(0, 'rgba(251, 113, 133, 0.72)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.3)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx - 42, cy, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.88)';
    ctx.beginPath();
    ctx.arc(cx + 42, cy, 68, 0, Math.PI * 2);
    ctx.stroke();
  } else if (movie.posterCode === 'ramjanmabhoomi') {
    const sun = ctx.createRadialGradient(cx, cy - 10, 20, cx, cy - 10, 270);
    sun.addColorStop(0, 'rgba(251, 191, 36, 0.9)');
    sun.addColorStop(0.42, 'rgba(249, 115, 22, 0.44)');
    sun.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#1b0b04';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 140, cy + 90);
    ctx.lineTo(cx - 100, cy + 25);
    ctx.lineTo(cx - 45, cy + 25);
    ctx.lineTo(cx, cy - 105);
    ctx.lineTo(cx + 45, cy + 25);
    ctx.lineTo(cx + 100, cy + 25);
    ctx.lineTo(cx + 140, cy + 90);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
    glow.addColorStop(0, 'rgba(99, 102, 241, 0.72)');
    glow.addColorStop(0.45, 'rgba(56, 189, 248, 0.34)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#a5b4fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 92);
    ctx.lineTo(cx, cy + 90);
    ctx.moveTo(cx - 110, cy - 64);
    ctx.lineTo(cx + 110, cy - 42);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - 110, cy - 2, 34, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 110, cy + 20, 34, 0, Math.PI);
    ctx.stroke();
  }

  // Cinematic letterbox vignette
  const vig = ctx.createLinearGradient(0, h * 0.56, 0, h);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,4,9,0.94)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  // Crisp display typography on screen
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.font = '600 17px "Outfit", sans-serif';
  ctx.fillText(movie.tagline, cx, h - 108);

  const upperTitle = movie.subtitle.toUpperCase();
  const titleFontSize = upperTitle.length > 24 ? 38 : upperTitle.length > 16 ? 46 : 54;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${titleFontSize}px "Outfit", sans-serif`;
  ctx.fillText(upperTitle, cx, h - 52);

  ctx.fillStyle = movie.secondaryHex;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `${movie.format.toUpperCase()}  ·  ${movie.genre.toUpperCase()}  ·  DOLBY ATMOS`,
    cx,
    h - 22,
  );
}

/**
 * Draws an animated cinematic motion-scene / trailer frame onto a reusable Canvas 2D context.
 */
export function drawScreenMotionFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  movie: MovieOption,
  elapsedSec: number,
) {
  fillMovieBackdrop(ctx, w, h, movie);

  const cx = w * 0.5;
  const cy = h * 0.44;
  const t = elapsedSec;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.1);

  // Sweeping projector / volumetric atmospheric cones
  for (let i = 0; i < 3; i++) {
    const sweepX = cx + Math.sin(t * (0.55 + i * 0.17) + i * 2.1) * (w * 0.34);
    const beam = ctx.createRadialGradient(sweepX, h * 0.25, 10, sweepX, cy, 360);
    beam.addColorStop(0, `${movie.secondaryHex}40`);
    beam.addColorStop(0.55, `${movie.accentHex}18`);
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h);
  }

  // Drifting starfield / kinetic embers
  for (let i = 0; i < 72; i++) {
    const speed = 18 + (i % 7) * 9;
    const baseX = (i * 137.5) % w;
    const sx = (baseX + t * speed * (i % 2 === 0 ? 1 : 0.6)) % w;
    const sy = ((i * 73.1 + Math.sin(t * 1.1 + i) * 14) % h + h) % h;
    const r = 0.8 + (i % 4) * 0.65;
    ctx.fillStyle =
      i % 5 === 0
        ? movie.secondaryHex
        : `rgba(248, 250, 252, ${0.18 + ((i % 5) * 0.11)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated hero scene per movie
  if (movie.posterCode === 'doomsday') {
    const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, 255 + pulse * 35);
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.78)');
    glow.addColorStop(0.42, 'rgba(6, 182, 212, 0.32)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let ring = 0; ring < 5; ring++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (ring % 2 === 0 ? 0.38 : -0.26) + ring * 0.45);
      ctx.strokeStyle =
        ring % 2 === 0 ? 'rgba(52, 211, 153, 0.72)' : 'rgba(34, 211, 238, 0.58)';
      ctx.lineWidth = ring === 0 ? 5 : 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 128 + ring * 34, 68 + ring * 20, 0.15 * ring, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = '#071018';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 102);
    ctx.lineTo(cx + 64, cy - 26);
    ctx.lineTo(cx + 42, cy + 88);
    ctx.lineTo(cx, cy + 116);
    ctx.lineTo(cx - 42, cy + 88);
    ctx.lineTo(cx - 64, cy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = pulse > 0.3 ? '#a7f3d0' : '#34d399';
    ctx.fillRect(cx - 35, cy - 18, 21, 7);
    ctx.fillRect(cx + 14, cy - 18, 21, 7);
  } else if (movie.posterCode === 'dune') {
    const sunX = cx + Math.sin(t * 0.35) * 44;
    const sun = ctx.createRadialGradient(sunX, cy - 22, 18, sunX, cy - 22, 265 + pulse * 25);
    sun.addColorStop(0, 'rgba(251, 191, 36, 0.88)');
    sun.addColorStop(0.45, 'rgba(234, 88, 12, 0.42)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#0b0604';
    ctx.beginPath();
    ctx.arc(sunX, cy - 22, 84, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Shifting desert ridge layers
    const shift = Math.sin(t * 0.65) * 32;
    ctx.fillStyle = '#140905';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.28 + shift, h * 0.6, w * 0.56, h * 0.77);
    ctx.quadraticCurveTo(w * 0.82 - shift, h * 0.89, w, h * 0.63);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else if (movie.posterCode === 'mysaa') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 240 + pulse * 30);
    aura.addColorStop(0, 'rgba(244, 63, 94, 0.82)');
    aura.addColorStop(0.5, 'rgba(190, 18, 60, 0.28)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
    ctx.lineWidth = 5;
    const travel = ((t * 140) % 220) - 110;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 190 + i * 32 + travel * 0.4, cy + 120);
      ctx.lineTo(cx + 120 + i * 32 + travel * 0.4, cy - 125);
      ctx.stroke();
    }
    ctx.fillStyle = '#12050a';
    ctx.beginPath();
    ctx.arc(cx, cy, 60 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else if (movie.posterCode === 'golmaal') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.45);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)';
    ctx.lineWidth = 5;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 78, Math.sin(ang) * 78);
      ctx.lineTo(Math.cos(ang) * (162 + pulse * 24), Math.sin(ang) * (162 + pulse * 24));
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#0c182c';
    ctx.beginPath();
    ctx.arc(cx, cy, 68 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = '800 66px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('5', cx, cy + 4);
    ctx.textBaseline = 'alphabetic';
  } else if (movie.posterCode === 'mahakali') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.35);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 1.75);
    ctx.stroke();
    ctx.rotate(-t * 0.7);
    ctx.beginPath();
    ctx.arc(0, 0, 84, 0, Math.PI * 1.65);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 108);
    ctx.lineTo(cx, cy + 102);
    ctx.moveTo(cx - 42, cy - 72);
    ctx.quadraticCurveTo(cx - 42, cy - 15, cx, cy - 15);
    ctx.quadraticCurveTo(cx + 42, cy - 15, cx + 42, cy - 72);
    ctx.stroke();
  } else if (movie.posterCode === 'lovewar') {
    const offset = 36 + Math.sin(t * 1.2) * 14;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.86)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx - offset, cy, 66 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
    ctx.beginPath();
    ctx.arc(cx + offset, cy, 66 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (movie.posterCode === 'ramjanmabhoomi') {
    const sun = ctx.createRadialGradient(cx, cy - 12, 20, cx, cy - 12, 250 + pulse * 40);
    sun.addColorStop(0, 'rgba(251, 191, 36, 0.94)');
    sun.addColorStop(0.42, 'rgba(249, 115, 22, 0.45)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy - 10);
    ctx.rotate(t * 0.15);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.lineWidth = 3;
    for (let r = 0; r < 10; r++) {
      const ang = (r / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 70, Math.sin(ang) * 70);
      ctx.lineTo(Math.cos(ang) * 195, Math.sin(ang) * 195);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#1b0b04';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 140, cy + 90);
    ctx.lineTo(cx - 100, cy + 25);
    ctx.lineTo(cx - 45, cy + 25);
    ctx.lineTo(cx, cy - 105);
    ctx.lineTo(cx + 45, cy + 25);
    ctx.lineTo(cx + 100, cy + 25);
    ctx.lineTo(cx + 140, cy + 90);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const tilt = Math.sin(t * 1.1) * 12;
    ctx.strokeStyle = '#a5b4fc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 92);
    ctx.lineTo(cx, cy + 90);
    ctx.moveTo(cx - 110, cy - 52 + tilt);
    ctx.lineTo(cx + 110, cy - 52 - tilt);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - 110, cy + 8 + tilt, 34, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 110, cy + 8 - tilt, 34, 0, Math.PI);
    ctx.stroke();
  }

  // Cinematic letterbox bars & bottom title overlay
  ctx.fillStyle = 'rgba(2, 4, 9, 0.88)';
  ctx.fillRect(0, 0, w, 34);
  const vig = ctx.createLinearGradient(0, h * 0.56, 0, h);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,4,9,0.95)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);

  // Subtle top-right live scene indicator inside projection frame
  ctx.textAlign = 'right';
  ctx.fillStyle = movie.secondaryHex;
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('● LIVE LASER PROJECTION PREVIEW', w - 26, 22);

  // Crisp display typography on screen
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
  ctx.font = '600 17px "Outfit", sans-serif';
  ctx.fillText(movie.tagline, cx, h - 108);

  const upperTitle = movie.subtitle.toUpperCase();
  const titleFontSize = upperTitle.length > 24 ? 38 : upperTitle.length > 16 ? 46 : 54;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${titleFontSize}px "Outfit", sans-serif`;
  ctx.fillText(upperTitle, cx, h - 52);

  ctx.fillStyle = movie.secondaryHex;
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `${movie.format.toUpperCase()}  ·  ${movie.genre.toUpperCase()}  ·  DOLBY ATMOS`,
    cx,
    h - 22,
  );
}

/**
 * Generates a vibrant, high-contrast procedural movie poster texture for the 3D screen.
 */
export function createScreenPosterTexture(
  movie: MovieOption,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  drawScreenPosterFrame(ctx, canvas.width, canvas.height, movie);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

