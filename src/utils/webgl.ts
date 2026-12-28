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
    case 'avatar3':
      bg.addColorStop(0, '#120603');
      bg.addColorStop(0.5, '#2c1106');
      bg.addColorStop(1, '#041728');
      break;
    case 'fantastic4':
      bg.addColorStop(0, '#041122');
      bg.addColorStop(0.5, '#082c4d');
      bg.addColorStop(1, '#05101e');
      break;
    case 'thunderbolts':
      bg.addColorStop(0, '#090b10');
      bg.addColorStop(0.5, '#1e2430');
      bg.addColorStop(1, '#120e09');
      break;
    case 'cap4':
      bg.addColorStop(0, '#0a0918');
      bg.addColorStop(0.5, '#251018');
      bg.addColorStop(1, '#071630');
      break;
    case 'deadpool3':
      bg.addColorStop(0, '#160409');
      bg.addColorStop(0.5, '#2d0b14');
      bg.addColorStop(1, '#1c1506');
      break;
    case 'insideout2':
      bg.addColorStop(0, '#0a1026');
      bg.addColorStop(0.5, '#2b1408');
      bg.addColorStop(1, '#0a1e33');
      break;
    case 'moana2':
      bg.addColorStop(0, '#041322');
      bg.addColorStop(0.5, '#062c3d');
      bg.addColorStop(1, '#041f24');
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
  } else if (movie.posterCode === 'avatar3') {
    const aura = ctx.createRadialGradient(cx, cy - 12, 20, cx, cy - 12, 275);
    aura.addColorStop(0, 'rgba(249, 115, 22, 0.88)');
    aura.addColorStop(0.45, 'rgba(234, 88, 12, 0.4)');
    aura.addColorStop(0.75, 'rgba(56, 189, 248, 0.25)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 110, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 90, Math.PI + 0.3, Math.PI * 2 - 0.3);
    ctx.stroke();

    ctx.fillStyle = '#180804';
    ctx.beginPath();
    ctx.moveTo(cx - 160, cy + 125);
    ctx.lineTo(cx - 48, cy - 14);
    ctx.lineTo(cx, cy - 92);
    ctx.lineTo(cx + 52, cy - 10);
    ctx.lineTo(cx + 160, cy + 125);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (movie.posterCode === 'fantastic4') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 265);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.82)');
    aura.addColorStop(0.5, 'rgba(2, 132, 199, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 185, 58, -0.25, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#07223b';
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 108px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4', cx - 2, cy + 6);
    ctx.textBaseline = 'alphabetic';
  } else if (movie.posterCode === 'thunderbolts') {
    const aura = ctx.createRadialGradient(cx, cy, 14, cx, cy, 260);
    aura.addColorStop(0, 'rgba(245, 158, 11, 0.72)');
    aura.addColorStop(0.45, 'rgba(100, 116, 139, 0.38)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 32, cy + Math.sin(ang) * 32);
      ctx.lineTo(cx + Math.cos(ang) * 116, cy + Math.sin(ang) * 116);
      ctx.stroke();
    }
    ctx.fillStyle = '#0b1019';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (movie.posterCode === 'cap4') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 265);
    aura.addColorStop(0, 'rgba(220, 38, 38, 0.78)');
    aura.addColorStop(0.5, 'rgba(37, 99, 235, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    const rings: Array<[number, string]> = [
      [104, '#dc2626'],
      [82, '#e2e8f0'],
      [60, '#dc2626'],
      [40, '#1d4ed8'],
    ];
    for (const [r, color] of rings) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 26 : 11;
      const sx = cx + Math.cos(ang) * rad;
      const sy = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
  } else if (movie.posterCode === 'deadpool3') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 265);
    aura.addColorStop(0, 'rgba(225, 29, 72, 0.85)');
    aura.addColorStop(0.48, 'rgba(250, 204, 21, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(cx - 140 + s * 32, cy + 100);
      ctx.lineTo(cx + 85 + s * 32, cy - 110);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 94, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, 94, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  } else if (movie.posterCode === 'insideout2') {
    const aura = ctx.createRadialGradient(cx, cy, 14, cx, cy, 265);
    aura.addColorStop(0, 'rgba(249, 115, 22, 0.84)');
    aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    const orbs: Array<[number, number, number, string]> = [
      [cx - 110, cy - 38, 44, '#facc15'],
      [cx + 108, cy - 42, 40, '#38bdf8'],
      [cx + 130, cy + 44, 34, '#ef4444'],
      [cx - 132, cy + 46, 32, '#a855f7'],
      [cx, cy + 62, 30, '#22c55e'],
      [cx, cy - 8, 52, '#f97316'],
    ];
    for (const [ox, oy, r, col] of orbs) {
      const og = ctx.createRadialGradient(ox - 10, oy - 10, 4, ox, oy, r);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, col);
      og.addColorStop(1, `${col}66`);
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (movie.posterCode === 'moana2') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 270);
    aura.addColorStop(0, 'rgba(45, 212, 191, 0.88)');
    aura.addColorStop(0.5, 'rgba(14, 165, 233, 0.38)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy - 66, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy + 12, 82, 0.35, Math.PI * 1.78);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy + 12, 54, -0.4, Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#082f49';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.35, h * 0.62, w * 0.68, h * 0.78);
    ctx.quadraticCurveTo(w * 0.88, h * 0.85, w, h * 0.66);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 260);
    glow.addColorStop(0, `${movie.accentHex}cc`);
    glow.addColorStop(0.45, `${movie.secondaryHex}55`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = movie.secondaryHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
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
  } else if (movie.posterCode === 'avatar3') {
    const aura = ctx.createRadialGradient(cx, cy - 12, 20, cx, cy - 12, 265 + pulse * 30);
    aura.addColorStop(0, 'rgba(249, 115, 22, 0.88)');
    aura.addColorStop(0.45, 'rgba(234, 88, 12, 0.4)');
    aura.addColorStop(0.75, 'rgba(56, 189, 248, 0.25)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.22);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 112 + pulse * 8, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 90, Math.PI + 0.3, Math.PI * 2 - 0.3);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#180804';
    ctx.beginPath();
    ctx.moveTo(cx - 160, cy + 125);
    ctx.lineTo(cx - 48, cy - 14);
    ctx.lineTo(cx, cy - 92 - pulse * 5);
    ctx.lineTo(cx + 52, cy - 10);
    ctx.lineTo(cx + 160, cy + 125);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (movie.posterCode === 'fantastic4') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 265 + pulse * 24);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
    aura.addColorStop(0.5, 'rgba(2, 132, 199, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.22 + Math.sin(t * 0.5) * 0.12);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 190, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#07223b';
    ctx.beginPath();
    ctx.arc(cx, cy, 90 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 108px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4', cx - 2, cy + 6);
    ctx.textBaseline = 'alphabetic';
  } else if (movie.posterCode === 'thunderbolts') {
    const aura = ctx.createRadialGradient(cx, cy, 14, cx, cy, 260 + pulse * 28);
    aura.addColorStop(0, 'rgba(245, 158, 11, 0.78)');
    aura.addColorStop(0.45, 'rgba(100, 116, 139, 0.38)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.32);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 32, Math.sin(ang) * 32);
      ctx.lineTo(Math.cos(ang) * (114 + pulse * 14), Math.sin(ang) * (114 + pulse * 14));
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#0b1019';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (movie.posterCode === 'cap4') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 265 + pulse * 24);
    aura.addColorStop(0, 'rgba(220, 38, 38, 0.82)');
    aura.addColorStop(0.5, 'rgba(37, 99, 235, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    const scale = 1 + pulse * 0.035;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    const rings: Array<[number, string]> = [
      [104, '#dc2626'],
      [82, '#e2e8f0'],
      [60, '#dc2626'],
      [40, '#1d4ed8'],
    ];
    for (const [r, color] of rings) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(t * 0.25);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? 26 : 11;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (movie.posterCode === 'deadpool3') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 265 + pulse * 26);
    aura.addColorStop(0, 'rgba(225, 29, 72, 0.85)');
    aura.addColorStop(0.48, 'rgba(250, 204, 21, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    const travel = Math.sin(t * 1.4) * 28;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(cx - 140 + s * 32 + travel, cy + 100);
      ctx.lineTo(cx + 85 + s * 32 + travel, cy - 110);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.4);
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 94, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, 94, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.restore();
  } else if (movie.posterCode === 'insideout2') {
    const aura = ctx.createRadialGradient(cx, cy, 14, cx, cy, 265 + pulse * 26);
    aura.addColorStop(0, 'rgba(249, 115, 22, 0.84)');
    aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.36)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    const orbs: Array<[number, number, number, string]> = [
      [cx - 110, cy - 38 + Math.sin(t * 1.3) * 14, 44, '#facc15'],
      [cx + 108, cy - 42 + Math.cos(t * 1.1) * 14, 40, '#38bdf8'],
      [cx + 130, cy + 44 + Math.sin(t * 1.6) * 12, 34, '#ef4444'],
      [cx - 132, cy + 46 + Math.cos(t * 1.4) * 12, 32, '#a855f7'],
      [cx, cy + 62 + Math.sin(t * 1.2) * 10, 30, '#22c55e'],
      [cx, cy - 8, 52 + pulse * 4, '#f97316'],
    ];
    for (const [ox, oy, r, col] of orbs) {
      const og = ctx.createRadialGradient(ox - 10, oy - 10, 4, ox, oy, r);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, col);
      og.addColorStop(1, `${col}66`);
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (movie.posterCode === 'moana2') {
    const aura = ctx.createRadialGradient(cx, cy, 18, cx, cy, 270 + pulse * 26);
    aura.addColorStop(0, 'rgba(45, 212, 191, 0.88)');
    aura.addColorStop(0.5, 'rgba(14, 165, 233, 0.38)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy - 66 + Math.sin(t * 0.7) * 8, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy + 12);
    ctx.rotate(t * 0.32);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0.35, Math.PI * 1.78);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 54, -0.4, Math.PI * 1.45);
    ctx.stroke();
    ctx.restore();

    const waveShift = Math.sin(t * 0.85) * 32;
    ctx.fillStyle = '#082f49';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.35 + waveShift, h * 0.62, w * 0.68, h * 0.78);
    ctx.quadraticCurveTo(w * 0.88 - waveShift, h * 0.85, w, h * 0.66);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = movie.secondaryHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 82 + pulse * 8, 0, Math.PI * 2);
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

