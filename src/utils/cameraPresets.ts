import type { SeatData } from './seating';

export type CameraPresetId =
  | 'overview'
  | 'front-stage'
  | 'back-balcony'
  | 'left-flank'
  | 'right-flank'
  | 'zoom-seat'
  | 'seat-pov';

export type ReclineMode = 'upright' | 'lounge' | 'full';
export type ScreenDisplayMode = 'motion' | 'poster' | 'trailer';
export type ViewQualityBadge =
  | 'Prime Center'
  | 'Sweet Spot'
  | 'Front Immersion'
  | 'Wide Angle';

export interface ReclineConfig {
  id: ReclineMode;
  label: string;
  angleLabel: string;
  eyeOffsetY: number;
  zOffset: number;
  screenAimY: number;
  backrestTiltRad: number;
  ottomanLiftRad: number;
}

export const RECLINE_CONFIGS: Record<ReclineMode, ReclineConfig> = {
  upright: {
    id: 'upright',
    label: 'Upright',
    angleLabel: '98°',
    eyeOffsetY: 1.18,
    zOffset: -0.06,
    screenAimY: 5.35,
    backrestTiltRad: 0.14,
    ottomanLiftRad: -0.92,
  },
  lounge: {
    id: 'lounge',
    label: 'Lounge',
    angleLabel: '115°',
    eyeOffsetY: 1.10,
    zOffset: 0.05,
    screenAimY: 5.85,
    backrestTiltRad: 0.34,
    ottomanLiftRad: -0.28,
  },
  full: {
    id: 'full',
    label: 'Full Recliner',
    angleLabel: '135°',
    eyeOffsetY: 1.01,
    zOffset: 0.16,
    screenAimY: 6.45,
    backrestTiltRad: 0.60,
    ottomanLiftRad: 0.02,
  },
};

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface SeatViewingStats {
  distanceMeters: number;
  offCenterDeg: number;
  qualityBadge: ViewQualityBadge;
  qualityPercent: number;
  acousticZone: string;
  comfortHeadline: string;
}

export const SCREEN_CENTER_Z = -12.6;
export const SCREEN_CENTER_Y = 5.75;

export const CAMERA_BOUNDS = {
  camMinX: -8.6,
  camMaxX: 8.6,
  camMinY: 0.9,
  camMaxY: 10.4,
  camMinZ: -10.2,
  camMaxZ: 14.2,
  targetMinX: -7.5,
  targetMaxX: 7.5,
  targetMinY: 0.5,
  targetMaxY: 7.8,
  targetMinZ: -12.8,
  targetMaxZ: 9.2,
} as const;

export const CAMERA_PRESETS: Record<
  Exclude<CameraPresetId, 'zoom-seat' | 'seat-pov'>,
  CameraPose
> = {
  overview: {
    position: [0, 8.8, 13.2],
    target: [0, 2.8, -2.0],
  },
  'front-stage': {
    position: [0, 4.2, -9.4],
    target: [0, 2.4, 3.6],
  },
  'back-balcony': {
    position: [0, 9.4, 13.9],
    target: [0, 3.5, -6.0],
  },
  'left-flank': {
    position: [-8.2, 5.3, 1.8],
    target: [0.8, 2.3, 1.2],
  },
  'right-flank': {
    position: [8.2, 5.3, 1.8],
    target: [-0.8, 2.3, 1.2],
  },
};

function clampNumber(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface SphericalOrbitOptions {
  deltaAzimuth?: number;
  deltaPolar?: number;
  zoomScale?: number;
  minDistance?: number;
  maxDistance?: number;
  minPolar?: number;
  maxPolar?: number;
}

/**
 * Computes a close-up 3/4 inspection camera pose for any selected seat,
 * stepping inboard toward the center aisle so edge seats never clip side walls
 * while respecting OrbitControls minDistance >= 2.5m.
 */
export function computeSeatInspectionPose(seat: SeatData): CameraPose {
  const targetX = clampNumber(seat.position[0], CAMERA_BOUNDS.targetMinX, CAMERA_BOUNDS.targetMaxX);
  const targetY = clampNumber(seat.floorY + 0.52, CAMERA_BOUNDS.targetMinY, CAMERA_BOUNDS.targetMaxY);
  const targetZ = clampNumber(seat.position[2], CAMERA_BOUNDS.targetMinZ, CAMERA_BOUNDS.targetMaxZ);

  const inboardOffsetX = seat.position[0] >= 0 ? -1.68 : 1.68;
  const zOffset = seat.position[2] < -5.5 ? 2.15 : -2.05;
  const camX = clampNumber(
    seat.position[0] + inboardOffsetX,
    CAMERA_BOUNDS.camMinX,
    CAMERA_BOUNDS.camMaxX,
  );
  const camY = clampNumber(
    seat.floorY + 1.52,
    CAMERA_BOUNDS.camMinY,
    CAMERA_BOUNDS.camMaxY,
  );
  const camZ = clampNumber(
    seat.position[2] + zOffset,
    CAMERA_BOUNDS.camMinZ,
    CAMERA_BOUNDS.camMaxZ,
  );

  return {
    position: [camX, camY, camZ],
    target: [targetX, targetY, targetZ],
  };
}

/**
 * Returns the minimum safe camera Y height at any auditorium Z coordinate so the
 * camera never clips below the stage, stepped stadium risers, or rear balcony deck.
 */
export function getMinSafeCameraY(z: number): number {
  if (z <= -6.0) return CAMERA_BOUNDS.camMinY;
  if (z >= 8.5) return 4.75;
  const t = (z + 6.0) / 14.5;
  return CAMERA_BOUNDS.camMinY + t * (4.75 - CAMERA_BOUNDS.camMinY);
}

/**
 * Rotates, tilts, and/or dollies a camera position in spherical coordinates around `target`
 * with unrestricted 360-degree azimuth rotation and wide vertical tilt [0.08, Math.PI * 0.49],
 * while clamping against auditorium walls, ceiling, and sloped stadium floor.
 */
export function orbitCameraSpherical(
  position: readonly [number, number, number],
  target: readonly [number, number, number],
  options: SphericalOrbitOptions = {},
): [number, number, number] {
  const {
    deltaAzimuth = 0,
    deltaPolar = 0,
    zoomScale = 1,
    minDistance = 2.5,
    maxDistance = 32,
    minPolar = 0.08,
    maxPolar = Math.PI * 0.49,
  } = options;

  const [tx, ty, tz] = target;
  const dx = position[0] - tx;
  const dy = position[1] - ty;
  const dz = position[2] - tz;

  const currentRadius = Math.max(Math.hypot(dx, dy, dz), minDistance);
  const currentPhi = Math.acos(clampNumber(dy / currentRadius, -1, 1));
  const currentTheta = Math.atan2(dx, dz);

  const nextTheta = currentTheta + deltaAzimuth;
  const nextPhi = clampNumber(currentPhi + deltaPolar, minPolar, maxPolar);

  const sinPhi = Math.sin(nextPhi);
  const ux = sinPhi * Math.sin(nextTheta);
  const uy = Math.cos(nextPhi);
  const uz = sinPhi * Math.cos(nextTheta);

  let maxRayRadius = maxDistance;

  if (tx >= CAMERA_BOUNDS.camMinX && tx <= CAMERA_BOUNDS.camMaxX) {
    if (ux > 1e-6) maxRayRadius = Math.min(maxRayRadius, (CAMERA_BOUNDS.camMaxX - tx) / ux);
    else if (ux < -1e-6) maxRayRadius = Math.min(maxRayRadius, (CAMERA_BOUNDS.camMinX - tx) / ux);
  }
  if (ty >= CAMERA_BOUNDS.camMinY && ty <= CAMERA_BOUNDS.camMaxY) {
    if (uy > 1e-6) maxRayRadius = Math.min(maxRayRadius, (CAMERA_BOUNDS.camMaxY - ty) / uy);
    else if (uy < -1e-6) maxRayRadius = Math.min(maxRayRadius, (CAMERA_BOUNDS.camMinY - ty) / uy);
  }
  if (tz >= CAMERA_BOUNDS.camMinZ && tz <= CAMERA_BOUNDS.camMaxZ) {
    if (uz > 1e-6) maxRayRadius = Math.min(maxRayRadius, (CAMERA_BOUNDS.camMaxZ - tz) / uz);
    else if (uz < -1e-6) maxRayRadius = Math.min(maxRayRadius, (CAMERA_BOUNDS.camMinZ - tz) / uz);
  }

  const desiredRadius = clampNumber(currentRadius * zoomScale, minDistance, maxDistance);
  const clampedRadius = clampNumber(
    desiredRadius,
    Math.min(minDistance, Math.max(0.5, maxRayRadius)),
    Math.max(minDistance, Math.min(maxDistance, maxRayRadius)),
  );

  const nextX = clampNumber(tx + ux * clampedRadius, CAMERA_BOUNDS.camMinX, CAMERA_BOUNDS.camMaxX);
  const nextZ = clampNumber(tz + uz * clampedRadius, CAMERA_BOUNDS.camMinZ, CAMERA_BOUNDS.camMaxZ);
  const nextY = clampNumber(ty + uy * clampedRadius, getMinSafeCameraY(nextZ), CAMERA_BOUNDS.camMaxY);

  return [nextX, nextY, nextZ];
}

/**
 * Computes the individual Seat POV camera pose ("See From This Seat") at the seat's exact
 * eye height and recline posture, with a short-radius forward pivot (1.8m along the sightline
 * ray toward the giant screen) so gentle look-around drag turns naturally in place.
 */
export function computeSeatPovPose(
  seat: SeatData,
  reclineMode: ReclineMode = 'lounge',
): CameraPose {
  const cfg = RECLINE_CONFIGS[reclineMode];
  const camX = clampNumber(seat.position[0], CAMERA_BOUNDS.camMinX, CAMERA_BOUNDS.camMaxX);
  const camY = clampNumber(
    seat.floorY + cfg.eyeOffsetY,
    Math.max(CAMERA_BOUNDS.camMinY, seat.floorY + 0.72),
    CAMERA_BOUNDS.camMaxY,
  );
  const camZ = clampNumber(
    seat.position[2] + cfg.zOffset,
    CAMERA_BOUNDS.camMinZ,
    CAMERA_BOUNDS.camMaxZ,
  );

  const dx = 0 - camX;
  const dy = cfg.screenAimY - camY;
  const dz = SCREEN_CENTER_Z - camZ;
  const dist = Math.max(Math.hypot(dx, dy, dz), 0.1);

  // Place OrbitControls pivot 1.8m along the sightline so centered view aims at screen center
  // and head-turn dragging pivots naturally around the seated viewer without swinging down the row.
  const pivotDistance = 1.8;
  const targetX = clampNumber(
    camX + (dx / dist) * pivotDistance,
    CAMERA_BOUNDS.targetMinX,
    CAMERA_BOUNDS.targetMaxX,
  );
  const targetY = clampNumber(
    camY + (dy / dist) * pivotDistance,
    CAMERA_BOUNDS.targetMinY,
    CAMERA_BOUNDS.targetMaxY,
  );
  const targetZ = clampNumber(
    camZ + (dz / dist) * pivotDistance,
    CAMERA_BOUNDS.targetMinZ,
    CAMERA_BOUNDS.targetMaxZ,
  );

  return {
    position: [camX, camY, camZ],
    target: [targetX, targetY, targetZ],
  };
}

/**
 * Computes screen viewing distance (m), off-center horizontal angle (degrees),
 * and an auditorium sightline quality classification for the active POV seat.
 */
export function computeSeatViewingStats(seat: SeatData): SeatViewingStats {
  const dz = Math.max(0.1, seat.position[2] - SCREEN_CENTER_Z);
  const dx = seat.position[0];
  const distanceMeters = Number(Math.hypot(dx, dz).toFixed(1));
  const offCenterDeg = Math.round(Math.abs(Math.atan2(dx, dz)) * (180 / Math.PI));

  // Score combines center-axis alignment and ergonomic viewing distance (peak rows F-L)
  const anglePenalty = Math.min(28, offCenterDeg * 0.72);
  const rowPenalty = seat.rowIndex < 5 ? (5 - seat.rowIndex) * 3.2 : 0;
  const qualityPercent = Math.round(clampNumber(99 - anglePenalty - rowPenalty, 64, 99));

  let qualityBadge: ViewQualityBadge = 'Sweet Spot';
  if (seat.rowIndex <= 1) {
    qualityBadge = offCenterDeg <= 18 ? 'Front Immersion' : 'Wide Angle';
  } else if (offCenterDeg <= 9 && seat.rowIndex >= 4) {
    qualityBadge = 'Prime Center';
  } else if (offCenterDeg <= 17) {
    qualityBadge = 'Sweet Spot';
  } else {
    qualityBadge = 'Wide Angle';
  }

  let acousticZone = 'Surround Field Zone';
  if (offCenterDeg <= 9 && seat.rowIndex >= 4 && seat.rowIndex <= 10) {
    acousticZone = 'Center Acoustic Zone';
  } else if (seat.rowIndex >= 10 && offCenterDeg <= 14) {
    acousticZone = 'VIP Recliner Acoustic Zone';
  } else if (seat.rowIndex <= 2) {
    acousticZone = 'Front Bass Immersion Zone';
  }

  const comfortHeadline =
    qualityBadge === 'Prime Center'
      ? `${qualityPercent}% Eye-Level Sweet Spot • ${acousticZone}`
      : `${qualityPercent}% ${qualityBadge} • ${acousticZone}`;

  return {
    distanceMeters,
    offCenterDeg,
    qualityBadge,
    qualityPercent,
    acousticZone,
    comfortHeadline,
  };
}

/**
 * Recommends the best contiguous available group of seats (2, 3, or 4) inside the
 * same row and block (never splitting across an aisle), ranked by center-axis
 * alignment, ergonomic row sweet-spot (F-J peak, then K-L recliners), and viewing score.
 */
export function findBestAvailableSeats(
  seats: SeatData[],
  groupSize: 2 | 3 | 4,
): SeatData[] {
  const byRowBlock = new Map<string, SeatData[]>();
  for (const seat of seats) {
    const key = `${seat.row}-${seat.block}`;
    const list = byRowBlock.get(key) ?? [];
    list.push(seat);
    byRowBlock.set(key, list);
  }

  let bestGroup: SeatData[] = [];
  let bestScore = -Infinity;

  for (const group of byRowBlock.values()) {
    group.sort((a, b) => a.number - b.number);
    for (let i = 0; i <= group.length - groupSize; i++) {
      const slice = group.slice(i, i + groupSize);
      let valid = true;
      for (let j = 0; j < slice.length; j++) {
        if (slice[j].isBooked) {
          valid = false;
          break;
        }
        if (j > 0 && slice[j].number !== slice[j - 1].number + 1) {
          valid = false;
          break;
        }
      }
      if (!valid) continue;

      const avgX = slice.reduce((s, seat) => s + seat.position[0], 0) / groupSize;
      const avgQuality =
        slice.reduce((s, seat) => s + computeSeatViewingStats(seat).qualityPercent, 0) /
        groupSize;
      const rowIdx = slice[0].rowIndex;
      // Strongest preference for center prime rows (F-I), slight boost for K/L loungers
      const rowBonus =
        rowIdx >= 5 && rowIdx <= 8
          ? 14
          : rowIdx === 9
            ? 10
            : rowIdx >= 10
              ? 8
              : rowIdx >= 3
                ? 4
                : -8;
      const blockBonus = slice[0].block === 'center' ? 12 : -10;
      const score = avgQuality + rowBonus + blockBonus - Math.abs(avgX) * 2.8;

      if (score > bestScore) {
        bestScore = score;
        bestGroup = slice;
      }
    }
  }

  return bestGroup;
}

