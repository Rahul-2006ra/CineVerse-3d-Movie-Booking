import { useEffect, useRef, type RefObject } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  CAMERA_BOUNDS,
  CAMERA_PRESETS,
  computeSeatInspectionPose,
  computeSeatPovPose,
  getMinSafeCameraY,
  orbitCameraSpherical,
  type CameraPresetId,
  type ReclineMode,
} from '../../utils/cameraPresets';
import type { SeatData } from '../../utils/seating';
import { IS_SOFTWARE_GL } from '../../utils/webgl';

export type { CameraPresetId };

interface CameraRigProps {
  containerRef: RefObject<HTMLDivElement | null>;
  preset: CameraPresetId | null;
  presetVersion: number;
  isSeatViewStep: boolean;
  povSeat: SeatData | null;
  reclineMode: ReclineMode;
  povVersion: number;
  zoomTargetSeat: SeatData | null;
  onUserInteract?: () => void;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

export function CameraRig({
  containerRef,
  preset,
  presetVersion,
  isSeatViewStep,
  povSeat,
  reclineMode,
  povVersion,
  zoomTargetSeat,
  onUserInteract,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, invalidate } = useThree();
  const isTransitioningRef = useRef(false);
  const isPointerInsideRef = useRef(false);

  // Trigger camera transition when preset, POV seat, recline posture, recenter, or zoom-seat changes
  useEffect(() => {
    if (isSeatViewStep && povSeat) {
      const pose = computeSeatPovPose(povSeat, reclineMode);
      _desiredPos.set(...pose.position);
      _desiredTarget.set(...pose.target);
    } else if (preset === 'zoom-seat' && zoomTargetSeat) {
      const pose = computeSeatInspectionPose(zoomTargetSeat);
      _desiredPos.set(...pose.position);
      _desiredTarget.set(...pose.target);
    } else if (preset && preset !== 'zoom-seat' && preset !== 'seat-pov') {
      const pose = CAMERA_PRESETS[preset];
      _desiredPos.set(...pose.position);
      _desiredTarget.set(...pose.target);
    } else {
      return;
    }

    if (IS_SOFTWARE_GL) {
      camera.position.copy(_desiredPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(_desiredTarget);
        controlsRef.current.update();
      }
      isTransitioningRef.current = false;
      invalidate();
    } else {
      isTransitioningRef.current = true;
      invalidate();
    }
  }, [
    preset,
    presetVersion,
    isSeatViewStep,
    povSeat,
    reclineMode,
    povVersion,
    zoomTargetSeat,
    camera,
    invalidate,
  ]);

  // Custom trackpad / wheel / touch-cancel / keyboard 360-degree camera controls
  useEffect(() => {
    const containerEl = containerRef.current;
    if (!containerEl) return;

    const minDistance = isSeatViewStep ? 1.15 : 2.5;
    const maxDistance = isSeatViewStep ? 2.6 : 32;
    const minPolar = isSeatViewStep ? 0.78 : 0.08;
    const maxPolar = isSeatViewStep ? 2.42 : Math.PI * 0.49;

    const cancelPresetTransition = () => {
      if (isTransitioningRef.current) {
        isTransitioningRef.current = false;
      }
      onUserInteract?.();
    };

    const handlePointerEnter = () => {
      isPointerInsideRef.current = true;
    };

    const handlePointerLeave = () => {
      isPointerInsideRef.current = false;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (targetEl?.closest('button')) return;
      cancelPresetTransition();
      if (e.target instanceof HTMLCanvasElement) {
        containerEl.focus({ preventScroll: true });
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (targetEl?.closest('button')) return;
      cancelPresetTransition();
    };

    const handleWheel = (e: WheelEvent) => {
      const targetEl = e.target instanceof Element ? e.target : null;
      if (targetEl?.closest('[role="toolbar"]')) return;

      cancelPresetTransition();
      const controls = controlsRef.current;
      if (!controls) return;

      const modeScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
      const dx = e.deltaX * modeScale;
      const dy = e.deltaY * modeScale;

      e.preventDefault();
      e.stopPropagation();

      // Trackpad pinch-to-zoom (ctrlKey + deltaY): pure smooth zoom in/out
      if (e.ctrlKey) {
        const clampedDy = THREE.MathUtils.clamp(dy, -120, 120);
        const zoomScale = Math.exp(clampedDy * 0.0045);
        const nextPos = orbitCameraSpherical(
          [camera.position.x, camera.position.y, camera.position.z],
          [controls.target.x, controls.target.y, controls.target.z],
          { zoomScale, minDistance, maxDistance, minPolar, maxPolar },
        );
        camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
        controls.update();
        invalidate();
        return;
      }

      // Shift + scroll: dedicated vertical tilt up/down across [0.08, Math.PI * 0.49]
      if (e.shiftKey) {
        const primaryDelta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
        if (Math.abs(primaryDelta) > 0) {
          const deltaPolar = THREE.MathUtils.clamp(primaryDelta * 0.0034, -0.25, 0.25);
          const nextPos = orbitCameraSpherical(
            [camera.position.x, camera.position.y, camera.position.z],
            [controls.target.x, controls.target.y, controls.target.z],
            { deltaPolar, minDistance, maxDistance, minPolar, maxPolar },
          );
          camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
          controls.update();
          invalidate();
        }
        return;
      }

      // Horizontal two-finger trackpad swipes rotate 360 degrees smoothly left/right
      if (Math.abs(dx) > Math.abs(dy)) {
        const deltaAzimuth = THREE.MathUtils.clamp(-dx * 0.0055, -0.35, 0.35);
        const nextPos = orbitCameraSpherical(
          [camera.position.x, camera.position.y, camera.position.z],
          [controls.target.x, controls.target.y, controls.target.z],
          { deltaAzimuth, minDistance, maxDistance, minPolar, maxPolar },
        );
        camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
        controls.update();
        invalidate();
        return;
      }

      // Vertical two-finger trackpad swipe / mouse wheel: smooth dolly zoom + gentle vertical approach tilt
      if (Math.abs(dy) > 0) {
        const clampedDy = THREE.MathUtils.clamp(dy, -160, 160);
        const zoomScale = Math.exp(clampedDy * 0.0012);
        const deltaPolar = THREE.MathUtils.clamp(-clampedDy * 0.00055, -0.09, 0.09);
        const nextPos = orbitCameraSpherical(
          [camera.position.x, camera.position.y, camera.position.z],
          [controls.target.x, controls.target.y, controls.target.z],
          { zoomScale, deltaPolar, minDistance, maxDistance, minPolar, maxPolar },
        );
        camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
        controls.update();
        invalidate();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const isFormElement =
        !!activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.isContentEditable);
      if (isFormElement) return;

      const isCanvasActive =
        containerEl.contains(activeEl) ||
        isPointerInsideRef.current ||
        activeEl === document.body;
      if (!isCanvasActive) return;

      let deltaAzimuth = 0;
      let deltaPolar = 0;
      let zoomScale = 1;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          deltaAzimuth = -0.105;
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          deltaAzimuth = 0.105;
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (e.shiftKey) {
            deltaPolar = -0.095;
          } else {
            zoomScale = 0.91;
          }
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (e.shiftKey) {
            deltaPolar = 0.095;
          } else {
            zoomScale = 1.1;
          }
          break;
        default:
          return;
      }

      const controls = controlsRef.current;
      if (!controls) return;

      e.preventDefault();
      cancelPresetTransition();

      const nextPos = orbitCameraSpherical(
        [camera.position.x, camera.position.y, camera.position.z],
        [controls.target.x, controls.target.y, controls.target.z],
        { deltaAzimuth, deltaPolar, zoomScale, minDistance, maxDistance, minPolar, maxPolar },
      );
      camera.position.set(nextPos[0], nextPos[1], nextPos[2]);
      controls.update();
      invalidate();
    };

    containerEl.addEventListener('pointerenter', handlePointerEnter);
    containerEl.addEventListener('pointerleave', handlePointerLeave);
    containerEl.addEventListener('pointerdown', handlePointerDown, { capture: true });
    containerEl.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
    containerEl.addEventListener('wheel', handleWheel, { passive: false, capture: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      containerEl.removeEventListener('pointerenter', handlePointerEnter);
      containerEl.removeEventListener('pointerleave', handlePointerLeave);
      containerEl.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      containerEl.removeEventListener('touchstart', handleTouchStart, { capture: true });
      containerEl.removeEventListener('wheel', handleWheel, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [containerRef, isSeatViewStep, camera, invalidate, onUserInteract]);

  useFrame((_state, delta) => {
    if (!controlsRef.current) return;
    if (!isTransitioningRef.current) return;

    const dt = Math.min(delta, 0.05);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, 7.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, 7.2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, 7.2, dt);

    controlsRef.current.target.x = THREE.MathUtils.damp(
      controlsRef.current.target.x,
      _desiredTarget.x,
      7.2,
      dt,
    );
    controlsRef.current.target.y = THREE.MathUtils.damp(
      controlsRef.current.target.y,
      _desiredTarget.y,
      7.2,
      dt,
    );
    controlsRef.current.target.z = THREE.MathUtils.damp(
      controlsRef.current.target.z,
      _desiredTarget.z,
      7.2,
      dt,
    );

    // Clamp target within auditorium interior
    controlsRef.current.target.x = THREE.MathUtils.clamp(
      controlsRef.current.target.x,
      CAMERA_BOUNDS.targetMinX,
      CAMERA_BOUNDS.targetMaxX,
    );
    controlsRef.current.target.y = THREE.MathUtils.clamp(
      controlsRef.current.target.y,
      CAMERA_BOUNDS.targetMinY,
      CAMERA_BOUNDS.targetMaxY,
    );
    controlsRef.current.target.z = THREE.MathUtils.clamp(
      controlsRef.current.target.z,
      CAMERA_BOUNDS.targetMinZ,
      CAMERA_BOUNDS.targetMaxZ,
    );

    controlsRef.current.update();

    if (
      camera.position.distanceTo(_desiredPos) < 0.03 &&
      controlsRef.current.target.distanceTo(_desiredTarget) < 0.03
    ) {
      camera.position.copy(_desiredPos);
      controlsRef.current.target.copy(_desiredTarget);
      controlsRef.current.update();
      isTransitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableRotate
      enableZoom
      enablePan={!isSeatViewStep}
      screenSpacePanning={false}
      enableDamping={!IS_SOFTWARE_GL}
      dampingFactor={0.075}
      rotateSpeed={isSeatViewStep ? 0.55 : 0.85}
      zoomSpeed={0.9}
      panSpeed={0.75}
      mouseButtons={{
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      minPolarAngle={isSeatViewStep ? 0.78 : 0.08}
      maxPolarAngle={isSeatViewStep ? 2.42 : Math.PI * 0.49}
      minAzimuthAngle={isSeatViewStep ? -1.45 : -Infinity}
      maxAzimuthAngle={isSeatViewStep ? 1.45 : Infinity}
      minDistance={isSeatViewStep ? 1.15 : 2.5}
      maxDistance={isSeatViewStep ? 2.6 : 32}
      onStart={() => {
        isTransitioningRef.current = false;
        onUserInteract?.();
      }}
      onChange={() => {
        if (!controlsRef.current) return;
        // Clamp target & camera strictly inside auditorium walls, sloped floor, and ceiling
        controlsRef.current.target.x = THREE.MathUtils.clamp(
          controlsRef.current.target.x,
          CAMERA_BOUNDS.targetMinX,
          CAMERA_BOUNDS.targetMaxX,
        );
        controlsRef.current.target.y = THREE.MathUtils.clamp(
          controlsRef.current.target.y,
          CAMERA_BOUNDS.targetMinY,
          CAMERA_BOUNDS.targetMaxY,
        );
        controlsRef.current.target.z = THREE.MathUtils.clamp(
          controlsRef.current.target.z,
          CAMERA_BOUNDS.targetMinZ,
          CAMERA_BOUNDS.targetMaxZ,
        );
        camera.position.x = THREE.MathUtils.clamp(
          camera.position.x,
          CAMERA_BOUNDS.camMinX,
          CAMERA_BOUNDS.camMaxX,
        );
        camera.position.z = THREE.MathUtils.clamp(
          camera.position.z,
          CAMERA_BOUNDS.camMinZ,
          CAMERA_BOUNDS.camMaxZ,
        );
        const minCamY =
          isSeatViewStep && povSeat
            ? Math.max(0.82, povSeat.floorY + 0.55)
            : getMinSafeCameraY(camera.position.z);
        camera.position.y = THREE.MathUtils.clamp(
          camera.position.y,
          minCamY,
          CAMERA_BOUNDS.camMaxY,
        );
        if (IS_SOFTWARE_GL) invalidate();
      }}
    />
  );
}
