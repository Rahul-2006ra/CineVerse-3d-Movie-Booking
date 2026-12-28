/**
 * Pure 3D-to-2D homography projection and YouTube trailer embed helpers.
 * Zero DOM/React/Three.js imports so all math is directly unit-testable via node:test.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface Quad2D {
  tl: Point2D;
  tr: Point2D;
  br: Point2D;
  bl: Point2D;
}

export interface ScreenPlaneBounds {
  /** World-space corners of the active inner display rectangle (facing +Z audience). */
  tl: Point3D;
  tr: Point3D;
  br: Point3D;
  bl: Point3D;
  /** Minimum camera Z required to be in front of the screen plane (facing +Z). */
  minCameraZ: number;
}

/**
 * Matches AuditoriumEnvironment.tsx:
 *   <group position={[0, 5.75, -12.6]}>
 *   screenGeo = createCurvedScreenGeometry(18.2, 8.2, 1.55, 36, 6)
 *
 * Outer left/right edges sit at x = ±9.1, z = -12.6 + 1.55 = -11.05.
 * Slight inward inset places the projected 16:9 video cleanly inside the black masking bezel.
 */
export const CINEMA_SCREEN_WIDTH = 18.2;
export const CINEMA_SCREEN_HEIGHT = 8.2;
export const CINEMA_SCREEN_CENTER_Y = 5.75;
export const CINEMA_SCREEN_CENTER_Z = -12.6;
export const CINEMA_SCREEN_CURVE_DEPTH = 1.55;

/**
 * Plane Z depth chosen near the curved screen chord so the overlay stays flush
 * with both side bezels from frontal and angled seating views.
 */
export const CINEMA_SCREEN_OVERLAY_Z = CINEMA_SCREEN_CENTER_Z + CINEMA_SCREEN_CURVE_DEPTH * 0.92;

export function getCinemaScreenBounds(): ScreenPlaneBounds {
  const halfW = CINEMA_SCREEN_WIDTH * 0.5 - 0.12;
  const halfH = CINEMA_SCREEN_HEIGHT * 0.5 - 0.12;
  const z = CINEMA_SCREEN_OVERLAY_Z;
  return {
    tl: { x: -halfW, y: CINEMA_SCREEN_CENTER_Y + halfH, z },
    tr: { x: halfW, y: CINEMA_SCREEN_CENTER_Y + halfH, z },
    br: { x: halfW, y: CINEMA_SCREEN_CENTER_Y - halfH, z },
    bl: { x: -halfW, y: CINEMA_SCREEN_CENTER_Y - halfH, z },
    minCameraZ: z + 0.35,
  };
}

/**
 * Signed polygon area via shoelace formula (positive in screen Y-down coords for CW quad).
 */
export function computeQuadArea(quad: Quad2D): number {
  const pts = [quad.tl, quad.tr, quad.br, quad.bl];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    sum += a.x * b.y - b.x * a.y;
  }
  return 0.5 * sum;
}

/**
 * Gaussian elimination with partial pivoting for an n×n linear system Ax = b.
 * Returns null if the system is singular or numerically unstable.
 */
function solveLinearSystem(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const a = matrix.map((row, idx) => [...row, rhs[idx]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(a[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(a[row][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = row;
      }
    }
    if (maxAbs < 1e-10) return null;

    if (pivotRow !== col) {
      const tmp = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmp;
    }

    const pivot = a[col][col];
    for (let j = col; j <= n; j++) {
      a[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col];
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        a[row][j] -= factor * a[col][j];
      }
    }
  }

  return a.map((row) => row[n]);
}

export interface HomographyResult {
  visible: boolean;
  matrix3d: string;
  areaPx: number;
}

/**
 * Computes a CSS `matrix3d(...)` homography that maps a rectangle of size (srcW × srcH)
 * with transform-origin `0 0` onto the destination viewport quad (tl, tr, br, bl).
 */
export function solveHomographyMatrix3d(
  srcW: number,
  srcH: number,
  dst: Quad2D,
  options: {
    cameraZ?: number;
    minCameraZ?: number;
    viewportW?: number;
    viewportH?: number;
    minAreaPx?: number;
    allCornersInFront?: boolean;
  } = {},
): HomographyResult {
  if (srcW <= 0 || srcH <= 0) {
    return { visible: false, matrix3d: 'none', areaPx: 0 };
  }

  if (options.allCornersInFront === false) {
    return { visible: false, matrix3d: 'none', areaPx: 0 };
  }

  if (
    typeof options.cameraZ === 'number' &&
    typeof options.minCameraZ === 'number' &&
    options.cameraZ <= options.minCameraZ
  ) {
    return { visible: false, matrix3d: 'none', areaPx: 0 };
  }

  const pts = [dst.tl, dst.tr, dst.br, dst.bl];
  for (const p of pts) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      return { visible: false, matrix3d: 'none', areaPx: 0 };
    }
  }

  const signedArea = computeQuadArea(dst);
  const minArea = options.minAreaPx ?? 600;
  // In screen coordinates (Y down), a front-facing quad (tl -> tr -> br -> bl) has positive area.
  if (signedArea < minArea) {
    return { visible: false, matrix3d: 'none', areaPx: signedArea };
  }

  // Reject quads whose bounding box is completely off-screen when viewport bounds are provided
  if (typeof options.viewportW === 'number' && typeof options.viewportH === 'number') {
    const minX = Math.min(dst.tl.x, dst.tr.x, dst.br.x, dst.bl.x);
    const maxX = Math.max(dst.tl.x, dst.tr.x, dst.br.x, dst.bl.x);
    const minY = Math.min(dst.tl.y, dst.tr.y, dst.br.y, dst.bl.y);
    const maxY = Math.max(dst.tl.y, dst.tr.y, dst.br.y, dst.bl.y);
    if (maxX < -24 || minX > options.viewportW + 24 || maxY < -24 || minY > options.viewportH + 24) {
      return { visible: false, matrix3d: 'none', areaPx: signedArea };
    }
  }

  const srcPts: Point2D[] = [
    { x: 0, y: 0 },
    { x: srcW, y: 0 },
    { x: srcW, y: srcH },
    { x: 0, y: srcH },
  ];

  // Solve 3×3 planar homography H such that [x', y', 1]^T ~ H * [x, y, 1]^T with h33 = 1
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = srcPts[i];
    const { x: u, y: v } = pts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinearSystem(A, b);
  if (!h || h.some((v) => !Number.isFinite(v))) {
    return { visible: false, matrix3d: 'none', areaPx: signedArea };
  }

  // [h0, h1, h2; h3, h4, h5; h6, h7, 1] -> CSS column-major matrix3d (4×4)
  const [h0, h1, h2, h3, h4, h5, h6, h7] = h;
  const f = (n: number) => (Math.abs(n) < 1e-10 ? '0' : n.toFixed(8));

  const matrix3d = `matrix3d(${[
    f(h0), f(h3), '0', f(h6),
    f(h1), f(h4), '0', f(h7),
    '0',   '0',   '1', '0',
    f(h2), f(h5), '0', '1',
  ].join(', ')})`;

  return { visible: true, matrix3d, areaPx: signedArea };
}

/**
 * Validates that a YouTube video ID strictly matches standard 11-character IDs.
 */
export function isValidYouTubeVideoId(videoId: string | null | undefined): videoId is string {
  if (!videoId || typeof videoId !== 'string') return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(videoId.trim());
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId.trim())}`;
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  options: {
    autoplay?: boolean;
    muted?: boolean;
    origin?: string;
    controls?: boolean;
  } = {},
): string {
  const params = new URLSearchParams({
    enablejsapi: '1',
    autoplay: options.autoplay !== false ? '1' : '0',
    mute: options.muted ? '1' : '0',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    iv_load_policy: '3',
    controls: options.controls === false ? '0' : '1',
    fs: '1',
  });
  if (options.origin && /^https?:\/\//i.test(options.origin)) {
    params.set('origin', options.origin);
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId.trim())}?${params.toString()}`;
}

export function describeYouTubeError(code: number | null): string {
  switch (code) {
    case 2:
      return 'This trailer link appears invalid or malformed.';
    case 5:
      return 'The embedded HTML5 player encountered a playback error in this browser.';
    case 100:
      return 'This official trailer is currently unavailable or private.';
    case 101:
    case 150:
    case 153:
      return 'Embedding is restricted by the studio on this domain. Use the official YouTube link below to watch directly.';
    default:
      return 'Unable to play the embedded trailer right now. Open it directly on YouTube.';
  }
}
