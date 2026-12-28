import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getCinemaScreenBounds,
  solveHomographyMatrix3d,
} from '../../utils/screenProjection';

export const TRAILER_PLANE_WIDTH = 960;
export const TRAILER_PLANE_HEIGHT = 432; // Matches 18.2 : 8.2 auditorium screen aspect ratio closely (2.22:1)

interface ScreenProjectionBridgeProps {
  enabled: boolean;
  overlayRef: RefObject<HTMLDivElement | null>;
}

const _bounds = getCinemaScreenBounds();
const _vTL = new THREE.Vector3(_bounds.tl.x, _bounds.tl.y, _bounds.tl.z);
const _vTR = new THREE.Vector3(_bounds.tr.x, _bounds.tr.y, _bounds.tr.z);
const _vBR = new THREE.Vector3(_bounds.br.x, _bounds.br.y, _bounds.br.z);
const _vBL = new THREE.Vector3(_bounds.bl.x, _bounds.bl.y, _bounds.bl.z);
const _tmp = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function projectCorner(
  worldPos: THREE.Vector3,
  camera: THREE.Camera,
  width: number,
  height: number,
): { x: number; y: number; inFront: boolean } {
  // Check camera-space Z depth (negative Z is in front of perspective camera)
  _tmp.copy(worldPos).applyMatrix4(camera.matrixWorldInverse);
  const inFront = _tmp.z < -0.15;
  _tmp.copy(worldPos).project(camera);
  return {
    x: (_tmp.x * 0.5 + 0.5) * width,
    y: (-_tmp.y * 0.5 + 0.5) * height,
    inFront,
  };
}

/**
 * Lightweight R3F bridge that projects the 3D curved cinema screen's world-space
 * corners into container pixels and updates the sibling HTML overlay element's
 * CSS `matrix3d(...)` directly via ref (zero React re-renders per frame).
 */
export function ScreenProjectionBridge({
  enabled,
  overlayRef,
}: ScreenProjectionBridgeProps) {
  const { camera, size, invalidate } = useThree();
  const lastSignatureRef = useRef<string>('');

  const applyProjection = (force = false) => {
    const el = overlayRef.current;
    if (!el) return;

    if (!enabled) {
      if (lastSignatureRef.current !== 'hidden') {
        lastSignatureRef.current = 'hidden';
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        el.style.transform = 'none';
      }
      return;
    }

    camera.updateMatrixWorld();
    camera.getWorldDirection(_camDir);

    const w = size.width;
    const h = size.height;
    const pTL = projectCorner(_vTL, camera, w, h);
    const pTR = projectCorner(_vTR, camera, w, h);
    const pBR = projectCorner(_vBR, camera, w, h);
    const pBL = projectCorner(_vBL, camera, w, h);

    // Quick change check avoids redundant style mutations when camera is idle
    const sig = [
      pTL.x.toFixed(1), pTL.y.toFixed(1), pTL.inFront ? 1 : 0,
      pTR.x.toFixed(1), pTR.y.toFixed(1), pTR.inFront ? 1 : 0,
      pBR.x.toFixed(1), pBR.y.toFixed(1), pBR.inFront ? 1 : 0,
      pBL.x.toFixed(1), pBL.y.toFixed(1), pBL.inFront ? 1 : 0,
      camera.position.z.toFixed(2),
      w, h,
    ].join('|');

    if (!force && sig === lastSignatureRef.current) return;
    lastSignatureRef.current = sig;

    const result = solveHomographyMatrix3d(
      TRAILER_PLANE_WIDTH,
      TRAILER_PLANE_HEIGHT,
      { tl: pTL, tr: pTR, br: pBR, bl: pBL },
      {
        cameraZ: camera.position.z,
        minCameraZ: _bounds.minCameraZ,
        viewportW: w,
        viewportH: h,
        allCornersInFront: pTL.inFront && pTR.inFront && pBR.inFront && pBL.inFront,
      },
    );

    if (!result.visible) {
      el.style.visibility = 'hidden';
      el.style.opacity = '0';
      el.dataset.screenVisible = 'false';
      return;
    }

    el.style.visibility = 'visible';
    el.style.opacity = '1';
    el.style.transform = result.matrix3d;
    el.dataset.screenVisible = 'true';
  };

  useEffect(() => {
    lastSignatureRef.current = '';
    applyProjection(true);
    invalidate();
  });

  useFrame(() => {
    if (!enabled) return;
    applyProjection(false);
  });

  return null;
}
