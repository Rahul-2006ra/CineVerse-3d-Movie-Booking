import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RECLINE_CONFIGS, type ReclineMode } from '../../utils/cameraPresets';
import type { SeatData } from '../../utils/seating';
import {
  IS_SOFTWARE_GL,
  createReclinerSeatGeometry,
  createStandardSeatGeometry,
} from '../../utils/webgl';

export interface HoveredSeatInfo {
  seat: SeatData;
  clientX: number;
  clientY: number;
}

interface InstancedSeatsProps {
  seats: SeatData[];
  selectedIds: string[];
  focusedSeatId: string | null;
  hoveredSeatId: string | null;
  activePovSeatId?: string | null;
  reclineMode?: ReclineMode;
  onToggleSeat: (seat: SeatData) => void;
  onHoverSeat: (info: HoveredSeatInfo | null) => void;
}

// Clear semantic color states
const COLOR_AVAILABLE_STD = new THREE.Color('#4B5E78');
const COLOR_AVAILABLE_REC = new THREE.Color('#5A6E8A');
const COLOR_BOOKED = new THREE.Color('#461A24');
const COLOR_SELECTED = new THREE.Color('#06B6D4');
const COLOR_FOCUSED = new THREE.Color('#38BDF8');
const COLOR_HOVERED = new THREE.Color('#F59E0B');
const COLOR_SELECTED_HOVERED = new THREE.Color('#22D3EE');

const _dummy = new THREE.Object3D();
const _tempColor = new THREE.Color();

function ActivePovSeatModel({
  seat,
  reclineMode,
}: {
  seat: SeatData;
  reclineMode: ReclineMode;
}) {
  const backrestGroupRef = useRef<THREE.Group | null>(null);
  const ottomanGroupRef = useRef<THREE.Group | null>(null);
  const isRecliner = seat.tier === 'recliner';
  const cfg = RECLINE_CONFIGS[reclineMode];

  const seatMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        roughness: 0.56,
        metalness: 0.16,
      }),
    [],
  );
  const trimMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1e293b',
        roughness: 0.48,
        metalness: 0.3,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      seatMat.dispose();
      trimMat.dispose();
    };
  }, [seatMat, trimMat]);

  useEffect(() => {
    if (!IS_SOFTWARE_GL) return;
    if (backrestGroupRef.current) {
      backrestGroupRef.current.rotation.x = cfg.backrestTiltRad;
    }
    if (ottomanGroupRef.current) {
      ottomanGroupRef.current.rotation.x = cfg.ottomanLiftRad;
    }
  }, [cfg.backrestTiltRad, cfg.ottomanLiftRad]);

  useFrame((_state, delta) => {
    if (IS_SOFTWARE_GL) return;
    const dt = Math.min(delta, 0.05);
    if (backrestGroupRef.current) {
      backrestGroupRef.current.rotation.x = THREE.MathUtils.damp(
        backrestGroupRef.current.rotation.x,
        cfg.backrestTiltRad,
        9,
        dt,
      );
    }
    if (ottomanGroupRef.current) {
      ottomanGroupRef.current.rotation.x = THREE.MathUtils.damp(
        ottomanGroupRef.current.rotation.x,
        cfg.ottomanLiftRad,
        9,
        dt,
      );
    }
  });

  const widthScale = isRecliner ? 1 : 0.72;

  return (
    <group
      position={[seat.position[0], seat.position[1], seat.position[2]]}
      rotation={[0, seat.rotationY, 0]}
    >
      {/* Seat Cushion Pan */}
      <mesh position={[0, 0.32, -0.02]} material={seatMat}>
        <boxGeometry args={[0.72 * widthScale, 0.16, 0.54]} />
      </mesh>
      {/* Left & Right Console Armrests */}
      <mesh position={[-0.41 * widthScale, 0.40, 0.02]} material={trimMat}>
        <boxGeometry args={[0.13 * widthScale, 0.24, 0.58]} />
      </mesh>
      <mesh position={[0.41 * widthScale, 0.40, 0.02]} material={trimMat}>
        <boxGeometry args={[0.13 * widthScale, 0.24, 0.58]} />
      </mesh>

      {/* Articulated Footrest Ottoman (pivots up from front edge in Lounge / Full Recliner) */}
      <group
        ref={ottomanGroupRef}
        position={[0, 0.26, -0.25]}
        rotation={[cfg.ottomanLiftRad, 0, 0]}
      >
        <mesh position={[0, 0, -0.17]} material={seatMat}>
          <boxGeometry args={[0.66 * widthScale, 0.09, 0.34]} />
        </mesh>
      </group>

      {/* Articulated Backrest & Headrest (tilts back smoothly without clipping camera) */}
      <group
        ref={backrestGroupRef}
        position={[0, 0.36, 0.25]}
        rotation={[cfg.backrestTiltRad, 0, 0]}
      >
        <mesh position={[0, 0.26, 0.05]} material={seatMat}>
          <boxGeometry args={[0.70 * widthScale, 0.52, 0.12]} />
        </mesh>
        <mesh position={[0, 0.55, 0.07]} material={trimMat}>
          <boxGeometry args={[0.52 * widthScale, 0.16, 0.13]} />
        </mesh>
      </group>
    </group>
  );
}

export function InstancedSeats({
  seats,
  selectedIds,
  focusedSeatId,
  hoveredSeatId,
  activePovSeatId = null,
  reclineMode = 'lounge',
  onToggleSeat,
  onHoverSeat,
}: InstancedSeatsProps) {
  const standardMeshRef = useRef<THREE.InstancedMesh>(null);
  const reclinerMeshRef = useRef<THREE.InstancedMesh>(null);
  const { invalidate } = useThree();

  // Separate seat lists matching their InstancedMesh indices
  const { standardSeats, reclinerSeats, focusedSeat, activePovSeat } = useMemo(() => {
    const std: SeatData[] = [];
    const rec: SeatData[] = [];
    let focused: SeatData | null = null;
    let pov: SeatData | null = null;
    for (const s of seats) {
      if (s.tier === 'recliner') rec.push(s);
      else std.push(s);
      if (focusedSeatId && s.id === focusedSeatId && !s.isBooked) {
        focused = s;
      }
      if (activePovSeatId && s.id === activePovSeatId) {
        pov = s;
      }
    }
    return {
      standardSeats: std,
      reclinerSeats: rec,
      focusedSeat: focused,
      activePovSeat: pov,
    };
  }, [seats, focusedSeatId, activePovSeatId]);

  // Precompute geometries & shared PBR material once
  const standardGeo = useMemo(() => createStandardSeatGeometry(), []);
  const reclinerGeo = useMemo(() => createReclinerSeatGeometry(), []);
  const focusRingGeo = useMemo(() => new THREE.RingGeometry(0.42, 0.54, 28), []);
  const seatMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        vertexColors: true,
        roughness: 0.62,
        metalness: 0.14,
      }),
    [],
  );
  const focusRingMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      standardGeo.dispose();
      reclinerGeo.dispose();
      focusRingGeo.dispose();
      seatMaterial.dispose();
      focusRingMaterial.dispose();
    };
  }, [standardGeo, reclinerGeo, focusRingGeo, seatMaterial, focusRingMaterial]);

  // Track pointer down coordinates to avoid toggling when user is orbiting/dragging
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  // Set base matrices whenever seat layout or active POV seat changes
  useEffect(() => {
    const stdMesh = standardMeshRef.current;
    if (stdMesh) {
      for (let i = 0; i < standardSeats.length; i++) {
        const seat = standardSeats[i];
        const hiddenForPov = activePovSeatId === seat.id;
        _dummy.position.set(seat.position[0], seat.position[1], seat.position[2]);
        _dummy.rotation.set(0, seat.rotationY, 0);
        _dummy.scale.setScalar(hiddenForPov ? 0 : 1);
        _dummy.updateMatrix();
        stdMesh.setMatrixAt(i, _dummy.matrix);
      }
      stdMesh.instanceMatrix.needsUpdate = true;
      stdMesh.computeBoundingSphere();
    }

    const recMesh = reclinerMeshRef.current;
    if (recMesh) {
      for (let i = 0; i < reclinerSeats.length; i++) {
        const seat = reclinerSeats[i];
        const hiddenForPov = activePovSeatId === seat.id;
        _dummy.position.set(seat.position[0], seat.position[1], seat.position[2]);
        _dummy.rotation.set(0, seat.rotationY, 0);
        _dummy.scale.setScalar(hiddenForPov ? 0 : 1);
        _dummy.updateMatrix();
        recMesh.setMatrixAt(i, _dummy.matrix);
      }
      recMesh.instanceMatrix.needsUpdate = true;
      recMesh.computeBoundingSphere();
    }
    invalidate();
  }, [standardSeats, reclinerSeats, activePovSeatId, invalidate]);

  // Store lift amounts per seat for smooth delta-clamped hover/select elevation
  const liftStdRef = useRef<Float32Array>(new Float32Array(200));
  const liftRecRef = useRef<Float32Array>(new Float32Array(40));

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  // O(1) per-instance color update without recreating meshes/geometries
  useEffect(() => {
    const stdMesh = standardMeshRef.current;
    if (stdMesh) {
      for (let i = 0; i < standardSeats.length; i++) {
        const seat = standardSeats[i];
        const isSelected = selectedSet.has(seat.id);
        const isFocused = focusedSeatId === seat.id;
        const isHovered = hoveredSeatId === seat.id;

        if (seat.isBooked) {
          _tempColor.copy(COLOR_BOOKED);
        } else if (isSelected && isHovered) {
          _tempColor.copy(COLOR_SELECTED_HOVERED);
        } else if (isSelected && isFocused) {
          _tempColor.copy(COLOR_FOCUSED);
        } else if (isSelected) {
          _tempColor.copy(COLOR_SELECTED);
        } else if (isHovered) {
          _tempColor.copy(COLOR_HOVERED);
        } else {
          _tempColor.copy(COLOR_AVAILABLE_STD);
        }
        stdMesh.setColorAt(i, _tempColor);
      }
      if (stdMesh.instanceColor) stdMesh.instanceColor.needsUpdate = true;
    }

    const recMesh = reclinerMeshRef.current;
    if (recMesh) {
      for (let i = 0; i < reclinerSeats.length; i++) {
        const seat = reclinerSeats[i];
        const isSelected = selectedSet.has(seat.id);
        const isFocused = focusedSeatId === seat.id;
        const isHovered = hoveredSeatId === seat.id;

        if (seat.isBooked) {
          _tempColor.copy(COLOR_BOOKED);
        } else if (isSelected && isHovered) {
          _tempColor.copy(COLOR_SELECTED_HOVERED);
        } else if (isSelected && isFocused) {
          _tempColor.copy(COLOR_FOCUSED);
        } else if (isSelected) {
          _tempColor.copy(COLOR_SELECTED);
        } else if (isHovered) {
          _tempColor.copy(COLOR_HOVERED);
        } else {
          _tempColor.copy(COLOR_AVAILABLE_REC);
        }
        recMesh.setColorAt(i, _tempColor);
      }
      if (recMesh.instanceColor) recMesh.instanceColor.needsUpdate = true;
    }

    // Snap lift immediately on software WebGL
    if (IS_SOFTWARE_GL) {
      if (stdMesh) {
        for (let i = 0; i < standardSeats.length; i++) {
          const seat = standardSeats[i];
          if (activePovSeatId === seat.id) {
            _dummy.position.set(seat.position[0], seat.position[1], seat.position[2]);
            _dummy.rotation.set(0, seat.rotationY, 0);
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            stdMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const isFocused = !seat.isBooked && focusedSeatId === seat.id;
          const targetLift =
            !seat.isBooked &&
            (isFocused || selectedSet.has(seat.id) || hoveredSeatId === seat.id)
              ? isFocused
                ? 0.08
                : 0.05
              : 0;
          liftStdRef.current[i] = targetLift;
          _dummy.position.set(seat.position[0], seat.position[1] + targetLift, seat.position[2]);
          _dummy.rotation.set(0, seat.rotationY, 0);
          _dummy.scale.setScalar(targetLift > 0 ? (isFocused ? 1.05 : 1.03) : 1);
          _dummy.updateMatrix();
          stdMesh.setMatrixAt(i, _dummy.matrix);
        }
        stdMesh.instanceMatrix.needsUpdate = true;
      }
      if (recMesh) {
        for (let i = 0; i < reclinerSeats.length; i++) {
          const seat = reclinerSeats[i];
          if (activePovSeatId === seat.id) {
            _dummy.position.set(seat.position[0], seat.position[1], seat.position[2]);
            _dummy.rotation.set(0, seat.rotationY, 0);
            _dummy.scale.setScalar(0);
            _dummy.updateMatrix();
            recMesh.setMatrixAt(i, _dummy.matrix);
            continue;
          }
          const isFocused = !seat.isBooked && focusedSeatId === seat.id;
          const targetLift =
            !seat.isBooked &&
            (isFocused || selectedSet.has(seat.id) || hoveredSeatId === seat.id)
              ? isFocused
                ? 0.08
                : 0.05
              : 0;
          liftRecRef.current[i] = targetLift;
          _dummy.position.set(seat.position[0], seat.position[1] + targetLift, seat.position[2]);
          _dummy.rotation.set(0, seat.rotationY, 0);
          _dummy.scale.setScalar(targetLift > 0 ? (isFocused ? 1.05 : 1.03) : 1);
          _dummy.updateMatrix();
          recMesh.setMatrixAt(i, _dummy.matrix);
        }
        recMesh.instanceMatrix.needsUpdate = true;
      }
    }

    invalidate();
  }, [
    standardSeats,
    reclinerSeats,
    selectedSet,
    focusedSeatId,
    hoveredSeatId,
    activePovSeatId,
    invalidate,
  ]);

  // Smooth delta-clamped hover/selection lift inside useFrame
  useFrame((_state, delta) => {
    if (IS_SOFTWARE_GL) return;
    const dt = Math.min(delta, 0.05);

    const stdMesh = standardMeshRef.current;
    if (stdMesh) {
      let dirty = false;
      for (let i = 0; i < standardSeats.length; i++) {
        const seat = standardSeats[i];
        if (activePovSeatId === seat.id) continue;
        const isSelected = !seat.isBooked && selectedSet.has(seat.id);
        const isFocused = !seat.isBooked && focusedSeatId === seat.id;
        const isHovered = !seat.isBooked && hoveredSeatId === seat.id;
        const targetLift = isHovered ? 0.085 : isFocused ? 0.068 : isSelected ? 0.045 : 0;
        const current = liftStdRef.current[i];

        if (Math.abs(current - targetLift) > 0.0008) {
          const next = THREE.MathUtils.damp(current, targetLift, 14, dt);
          liftStdRef.current[i] = next;
          const scale = 1 + next * 0.55;
          _dummy.position.set(seat.position[0], seat.position[1] + next, seat.position[2]);
          _dummy.rotation.set(0, seat.rotationY, 0);
          _dummy.scale.set(scale, scale, scale);
          _dummy.updateMatrix();
          stdMesh.setMatrixAt(i, _dummy.matrix);
          dirty = true;
        }
      }
      if (dirty) stdMesh.instanceMatrix.needsUpdate = true;
    }

    const recMesh = reclinerMeshRef.current;
    if (recMesh) {
      let dirty = false;
      for (let i = 0; i < reclinerSeats.length; i++) {
        const seat = reclinerSeats[i];
        if (activePovSeatId === seat.id) continue;
        const isSelected = !seat.isBooked && selectedSet.has(seat.id);
        const isFocused = !seat.isBooked && focusedSeatId === seat.id;
        const isHovered = !seat.isBooked && hoveredSeatId === seat.id;
        const targetLift = isHovered ? 0.085 : isFocused ? 0.068 : isSelected ? 0.045 : 0;
        const current = liftRecRef.current[i];

        if (Math.abs(current - targetLift) > 0.0008) {
          const next = THREE.MathUtils.damp(current, targetLift, 14, dt);
          liftRecRef.current[i] = next;
          const scale = 1 + next * 0.5;
          _dummy.position.set(seat.position[0], seat.position[1] + next, seat.position[2]);
          _dummy.rotation.set(0, seat.rotationY, 0);
          _dummy.scale.set(scale, scale, scale);
          _dummy.updateMatrix();
          recMesh.setMatrixAt(i, _dummy.matrix);
          dirty = true;
        }
      }
      if (dirty) recMesh.instanceMatrix.needsUpdate = true;
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (
    e: ThreeEvent<PointerEvent>,
    list: SeatData[],
  ) => {
    e.stopPropagation();
    if (e.pointerType === 'touch') return;
    if (e.instanceId === undefined) return;
    const seat = list[e.instanceId];
    if (!seat) return;
    document.body.style.cursor = seat.isBooked ? 'not-allowed' : 'pointer';
    onHoverSeat({
      seat,
      clientX: e.clientX,
      clientY: e.clientY,
    });
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    onHoverSeat(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>, list: SeatData[]) => {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    if (pointerDownRef.current) {
      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;
      if (dx * dx + dy * dy > 36) {
        return; // User dragged to orbit
      }
    }
    const seat = list[e.instanceId];
    if (seat && !seat.isBooked) {
      onToggleSeat(seat);
    }
  };

  return (
    <group>
      <instancedMesh
        ref={standardMeshRef}
        args={[standardGeo, seatMaterial, standardSeats.length]}
        castShadow={!IS_SOFTWARE_GL}
        receiveShadow={!IS_SOFTWARE_GL}
        onPointerDown={handlePointerDown}
        onPointerMove={(e) => handlePointerMove(e, standardSeats)}
        onPointerOut={handlePointerOut}
        onClick={(e) => handleClick(e, standardSeats)}
      />
      <instancedMesh
        ref={reclinerMeshRef}
        args={[reclinerGeo, seatMaterial, reclinerSeats.length]}
        castShadow={!IS_SOFTWARE_GL}
        receiveShadow={!IS_SOFTWARE_GL}
        onPointerDown={handlePointerDown}
        onPointerMove={(e) => handlePointerMove(e, reclinerSeats)}
        onPointerOut={handlePointerOut}
        onClick={(e) => handleClick(e, reclinerSeats)}
      />
      {activePovSeat && (
        <ActivePovSeatModel seat={activePovSeat} reclineMode={reclineMode} />
      )}
      {focusedSeat && !activePovSeat && (
        <mesh
          geometry={focusRingGeo}
          material={focusRingMaterial}
          position={[
            focusedSeat.position[0],
            focusedSeat.floorY + 0.02,
            focusedSeat.position[2],
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={focusedSeat.tier === 'recliner' ? 1.25 : 1}
        />
      )}
    </group>
  );
}
