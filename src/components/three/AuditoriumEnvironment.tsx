import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MovieOption } from '../../data/movies';
import type { ScreenDisplayMode } from '../../utils/cameraPresets';
import { AUDITORIUM_ROWS, getRowCenterZ, getRowFloorY } from '../../utils/seating';
import {
  IS_SOFTWARE_GL,
  createCurvedScreenGeometry,
  drawScreenMotionFrame,
  drawScreenPosterFrame,
} from '../../utils/webgl';

interface AuditoriumEnvironmentProps {
  movie: MovieOption;
  screenMode?: ScreenDisplayMode;
}

export function AuditoriumEnvironment({
  movie,
  screenMode = 'motion',
}: AuditoriumEnvironmentProps) {
  const { gl, scene, invalidate } = useThree();
  const spillLightRef = useRef<THREE.PointLight | null>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const animTimeRef = useRef(1.6);
  const frameAccumRef = useRef(0);

  // Procedural studio reflection environment for metallic trim and seat contours
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.35;
    envScene.dispose();
    pmrem.dispose();
    invalidate();

    return () => {
      scene.environment = null;
      envRT.dispose();
    };
  }, [gl, scene, invalidate]);

  // Curved screen & structural geometries created once
  const geometries = useMemo(() => {
    const screenGeo = createCurvedScreenGeometry(18.2, 8.2, 1.55, 36, 6);
    const screenFrameGeo = createCurvedScreenGeometry(18.8, 8.8, 1.58, 36, 2);
    const stageFloorGeo = new THREE.BoxGeometry(19.6, 0.35, 7.6);
    const riserGeo = new THREE.BoxGeometry(19.4, 0.38, 1.24);
    const reclinerRiserGeo = new THREE.BoxGeometry(19.4, 0.46, 1.60);
    const aisleStripGeo = new THREE.BoxGeometry(0.06, 0.025, 1.20);
    const rowEdgeLedGeo = new THREE.BoxGeometry(15.6, 0.022, 0.04);
    const wallRibGeo = new THREE.BoxGeometry(0.22, 11.4, 0.42);
    const wallPanelGeo = new THREE.BoxGeometry(0.08, 7.6, 2.0);
    const sconceHousingGeo = new THREE.BoxGeometry(0.14, 1.65, 0.30);
    const sconceGlowGeo = new THREE.BoxGeometry(0.08, 1.42, 0.18);
    const doorFrameGeo = new THREE.BoxGeometry(0.18, 2.7, 1.45);
    const exitSignGeo = new THREE.BoxGeometry(0.12, 0.24, 0.72);
    const baffleGeo = new THREE.BoxGeometry(19.0, 0.32, 0.22);
    const rowPlaqueGeo = new THREE.PlaneGeometry(0.46, 0.32);
    const speakerPodGeo = new THREE.BoxGeometry(0.32, 0.52, 0.42);
    const speakerGrilleGeo = new THREE.BoxGeometry(0.06, 0.42, 0.32);
    const atmosBarGeo = new THREE.BoxGeometry(0.44, 0.2, 1.3);
    const beamGeo = new THREE.ConeGeometry(7.2, 27.2, 28, 1, true);

    return {
      screenGeo,
      screenFrameGeo,
      stageFloorGeo,
      riserGeo,
      reclinerRiserGeo,
      aisleStripGeo,
      rowEdgeLedGeo,
      wallRibGeo,
      wallPanelGeo,
      sconceHousingGeo,
      sconceGlowGeo,
      doorFrameGeo,
      exitSignGeo,
      baffleGeo,
      rowPlaqueGeo,
      speakerPodGeo,
      speakerGrilleGeo,
      atmosBarGeo,
      beamGeo,
    };
  }, []);

  // Shared PBR materials created once
  const materials = useMemo(() => {
    const carpetMat = new THREE.MeshStandardMaterial({
      color: '#111622',
      roughness: 0.92,
      metalness: 0.04,
    });
    const reclinerCarpetMat = new THREE.MeshStandardMaterial({
      color: '#1d1620',
      roughness: 0.86,
      metalness: 0.08,
    });
    const stageMat = new THREE.MeshStandardMaterial({
      color: '#0c101a',
      roughness: 0.48,
      metalness: 0.18,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#0d111b',
      roughness: 0.85,
      metalness: 0.08,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: '#161d2d',
      roughness: 0.72,
      metalness: 0.16,
    });
    const wallPanelMat = new THREE.MeshStandardMaterial({
      color: '#141a29',
      roughness: 0.78,
      metalness: 0.12,
    });
    const sconceMetalMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.7,
    });
    const sconceWarmGlowMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.75,
      roughness: 0.22,
    });
    const screenFrameMat = new THREE.MeshStandardMaterial({
      color: '#05070b',
      roughness: 0.85,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const ledAmberMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const ledGoldMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.25,
      roughness: 0.28,
    });
    const ledStepSoftMat = new THREE.MeshStandardMaterial({
      color: '#92400e',
      emissive: '#d97706',
      emissiveIntensity: 0.42,
      roughness: 0.4,
    });
    const speakerMat = new THREE.MeshStandardMaterial({
      color: '#0f141e',
      roughness: 0.45,
      metalness: 0.55,
    });
    const speakerGrilleMat = new THREE.MeshStandardMaterial({
      color: '#253046',
      roughness: 0.65,
      metalness: 0.35,
    });
    const doorMat = new THREE.MeshStandardMaterial({
      color: '#181e2c',
      roughness: 0.45,
      metalness: 0.45,
    });
    const exitMat = new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#10b981',
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });

    return {
      carpetMat,
      reclinerCarpetMat,
      stageMat,
      wallMat,
      ribMat,
      wallPanelMat,
      sconceMetalMat,
      sconceWarmGlowMat,
      screenFrameMat,
      ledAmberMat,
      ledGoldMat,
      ledStepSoftMat,
      speakerMat,
      speakerGrilleMat,
      doorMat,
      exitMat,
    };
  }, []);

  // Persistent offscreen canvas & CanvasTexture reused across frames and movie changes
  const { screenCanvas, screenCtx, screenTexture } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(gl.capabilities.getMaxAnisotropy(), 8);
    return { screenCanvas: canvas, screenCtx: ctx, screenTexture: tex };
  }, [gl]);

  // Draw initial frame whenever movie or screenMode changes
  useEffect(() => {
    animTimeRef.current = 1.6;
    frameAccumRef.current = 0;
    if (screenMode === 'trailer') {
      screenCtx.fillStyle = '#04060b';
      screenCtx.fillRect(0, 0, screenCanvas.width, screenCanvas.height);
    } else if (screenMode === 'poster') {
      drawScreenPosterFrame(screenCtx, screenCanvas.width, screenCanvas.height, movie);
    } else {
      drawScreenMotionFrame(
        screenCtx,
        screenCanvas.width,
        screenCanvas.height,
        movie,
        animTimeRef.current,
      );
    }
    screenTexture.needsUpdate = true;
    invalidate();
  }, [movie, screenMode, screenCanvas, screenCtx, screenTexture, invalidate]);

  // Smoothly animate motion scene onto the 3D curved cinema screen
  useFrame((_state, delta) => {
    if (IS_SOFTWARE_GL || screenMode !== 'motion') {
      if (spillLightRef.current) {
        spillLightRef.current.intensity = 22;
      }
      if (beamMatRef.current) {
        beamMatRef.current.opacity = 0.042;
      }
      return;
    }

    const dt = Math.min(delta, 0.05);
    animTimeRef.current += dt;
    frameAccumRef.current += dt;

    if (spillLightRef.current) {
      spillLightRef.current.intensity = 20 + Math.sin(animTimeRef.current * 2.1) * 4.5;
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = 0.036 + Math.sin(animTimeRef.current * 1.8) * 0.012;
    }

    // Pace 2D canvas redraw to ~30 FPS so GPU upload overhead stays minimal at 60 FPS
    if (frameAccumRef.current >= 0.032) {
      frameAccumRef.current = 0;
      drawScreenMotionFrame(
        screenCtx,
        screenCanvas.width,
        screenCanvas.height,
        movie,
        animTimeRef.current,
      );
      screenTexture.needsUpdate = true;
    }
  });

  useEffect(() => {
    return () => {
      screenTexture.dispose();
    };
  }, [screenTexture]);

  // Illuminated aisle row plaque materials (A-L) generated once and cleanly disposed
  const rowPlaqueMaterials = useMemo(() => {
    return AUDITORIUM_ROWS.map((row, idx) => {
      const isRecliner = idx >= 10;
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isRecliner ? '#241a0d' : '#0b1220';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = isRecliner ? '#fbbf24' : '#38bdf8';
        ctx.lineWidth = 4;
        ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
        ctx.fillStyle = isRecliner ? '#fde68a' : '#e2e8f0';
        ctx.font = '800 38px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(row, canvas.width / 2, canvas.height / 2 + 2);
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        toneMapped: false,
      });
      return { tex, mat };
    });
  }, []);

  // Clean disposal of static geometries and materials on unmount
  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
      rowPlaqueMaterials.forEach(({ tex, mat }) => {
        tex.dispose();
        mat.dispose();
      });
    };
  }, [geometries, materials, rowPlaqueMaterials]);

  // Precompute stadium riser positions for rows A-L
  const tiers = useMemo(() => {
    return AUDITORIUM_ROWS.map((row, idx) => {
      const floorY = getRowFloorY(idx);
      const centerZ = getRowCenterZ(idx);
      const isRecliner = idx >= 10;
      const height = isRecliner ? 0.46 : 0.38;
      return {
        row,
        idx,
        floorY,
        centerZ,
        isRecliner,
        meshY: floorY - height / 2,
      };
    });
  }, []);

  const wallRibZPositions = useMemo(
    () => [-10.5, -8.0, -5.5, -3.0, -0.5, 2.0, 4.5, 7.0, 9.5, 11.8],
    [],
  );

  const wallSconceZPositions = useMemo(() => [-11.2, -9.2, -6.75, -1.75, 3.25, 8.25], []);

  const ceilingBaffleZPositions = useMemo(
    () => [-9.5, -6.5, -3.5, -0.5, 2.5, 5.5, 8.5],
    [],
  );

  const surroundSpeakerZPositions = useMemo(() => [-5.5, -0.5, 4.5, 9.5], []);
  const atmosSpeakerZPositions = useMemo(() => [-5.0, 0.2, 5.4], []);

  return (
    <group>
      {/* Atmosphere & Lighting (strictly 1 shadow-casting directional light) */}
      <color attach="background" args={['#07090f']} />
      <fog attach="fog" args={['#07090f', 20, 44]} />

      <hemisphereLight args={['#3b5984', '#080b12', 0.62]} />

      <directionalLight
        position={[4, 14, 9]}
        intensity={1.35}
        color="#f8fafc"
        castShadow={!IS_SOFTWARE_GL}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={38}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Subtle screen spill light onto front orchestra without washing out dark hall */}
      <pointLight
        ref={spillLightRef}
        position={[0, 5.2, -9.8]}
        intensity={22}
        distance={20}
        decay={2}
        color={movie.secondaryHex}
      />

      {/* Curved IMAX Screen & Masking Frame */}
      <group position={[0, 5.75, -12.6]}>
        <mesh
          geometry={geometries.screenFrameGeo}
          material={materials.screenFrameMat}
          position={[0, 0, -0.06]}
        />
        <mesh geometry={geometries.screenGeo}>
          <meshStandardMaterial
            color="#05070b"
            map={screenTexture}
            emissiveMap={screenTexture}
            emissive="#ffffff"
            emissiveIntensity={1.15}
            roughness={0.95}
            metalness={0.0}
            envMapIntensity={0.04}
          />
        </mesh>
      </group>

      {/* Front Stage Apron & Main Hall Floor */}
      <mesh
        geometry={geometries.stageFloorGeo}
        material={materials.stageMat}
        position={[0, -0.175, -9.5]}
        receiveShadow={!IS_SOFTWARE_GL}
      />
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 2]}
        material={materials.carpetMat}
        receiveShadow={!IS_SOFTWARE_GL}
      >
        <planeGeometry args={[22, 32]} />
      </mesh>

      {/* Stepped Stadium Risers A–L + Warm LED Step/Aisle Accent Strips & Row Plaques */}
      {tiers.map((tier) => (
        <group key={tier.row}>
          <mesh
            geometry={tier.isRecliner ? geometries.reclinerRiserGeo : geometries.riserGeo}
            material={tier.isRecliner ? materials.reclinerCarpetMat : materials.carpetMat}
            position={[0, tier.meshY, tier.centerZ]}
            receiveShadow={!IS_SOFTWARE_GL}
          />
          {/* Subtle warm LED row-edge step indicator (richer gold trim on VIP recliner rows K–L) */}
          <mesh
            geometry={geometries.rowEdgeLedGeo}
            material={tier.isRecliner ? materials.ledGoldMat : materials.ledStepSoftMat}
            position={[0, tier.floorY + 0.012, tier.centerZ - (tier.isRecliner ? 0.76 : 0.59)]}
          />
          {/* Left & Right Aisle Stairway LED Runner Strips */}
          <mesh
            geometry={geometries.aisleStripGeo}
            material={materials.ledAmberMat}
            position={[-4.14, tier.floorY + 0.015, tier.centerZ]}
          />
          <mesh
            geometry={geometries.aisleStripGeo}
            material={materials.ledAmberMat}
            position={[4.14, tier.floorY + 0.015, tier.centerZ]}
          />
          {/* Luminous Aisle Row Marker Plaques (visible from Overview, Balcony & Seat maps) */}
          <mesh
            geometry={geometries.rowPlaqueGeo}
            material={rowPlaqueMaterials[tier.idx].mat}
            position={[-4.14, tier.floorY + 0.032, tier.centerZ]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
          <mesh
            geometry={geometries.rowPlaqueGeo}
            material={rowPlaqueMaterials[tier.idx].mat}
            position={[4.14, tier.floorY + 0.032, tier.centerZ]}
            rotation={[-Math.PI / 2, 0, 0]}
          />
        </group>
      ))}

      {/* Rear Terrace Wall Extension behind Row L */}
      <mesh
        position={[0, 2.1, 11.4]}
        material={materials.carpetMat}
        receiveShadow={!IS_SOFTWARE_GL}
      >
        <boxGeometry args={[19.4, 4.2, 5.8]} />
      </mesh>

      {/* Side Acoustic Walls & Vertical Architectural Ribs */}
      <mesh position={[-9.75, 5.6, 1.0]} material={materials.wallMat}>
        <boxGeometry args={[0.3, 12.0, 29.6]} />
      </mesh>
      <mesh position={[9.75, 5.6, 1.0]} material={materials.wallMat}>
        <boxGeometry args={[0.3, 12.0, 29.6]} />
      </mesh>
      <mesh position={[0, 5.6, -13.4]} material={materials.wallMat}>
        <boxGeometry args={[20.0, 12.0, 0.35]} />
      </mesh>
      <mesh position={[0, 5.8, 15.2]} material={materials.wallMat}>
        <boxGeometry args={[20.0, 12.0, 0.35]} />
      </mesh>
      {/* Ceiling */}
      <mesh position={[0, 11.4, 1.0]} material={materials.wallMat}>
        <boxGeometry args={[20.0, 0.35, 29.6]} />
      </mesh>

      {wallRibZPositions.map((zPos) => (
        <group key={zPos}>
          <mesh
            geometry={geometries.wallRibGeo}
            material={materials.ribMat}
            position={[-9.48, 5.6, zPos]}
          />
          <mesh
            geometry={geometries.wallRibGeo}
            material={materials.ribMat}
            position={[9.48, 5.6, zPos]}
          />
        </group>
      ))}

      {/* Warm Architectural Wall Sconces & Acoustic Side Panels */}
      {wallSconceZPositions.map((zPos) => (
        <group key={`sconce-${zPos}`}>
          <mesh
            geometry={geometries.wallPanelGeo}
            material={materials.wallPanelMat}
            position={[-9.56, 5.2, zPos]}
          />
          <mesh
            geometry={geometries.sconceHousingGeo}
            material={materials.sconceMetalMat}
            position={[-9.46, 5.0, zPos]}
          />
          <mesh
            geometry={geometries.sconceGlowGeo}
            material={materials.sconceWarmGlowMat}
            position={[-9.38, 5.0, zPos]}
          />

          <mesh
            geometry={geometries.wallPanelGeo}
            material={materials.wallPanelMat}
            position={[9.56, 5.2, zPos]}
          />
          <mesh
            geometry={geometries.sconceHousingGeo}
            material={materials.sconceMetalMat}
            position={[9.46, 5.0, zPos]}
          />
          <mesh
            geometry={geometries.sconceGlowGeo}
            material={materials.sconceWarmGlowMat}
            position={[9.38, 5.0, zPos]}
          />
        </group>
      ))}

      {/* Side Surround Speaker Pods (Dolby Atmos Perimeter Array) */}
      {surroundSpeakerZPositions.map((zPos) => (
        <group key={`spk-${zPos}`}>
          <group position={[-9.42, 7.2, zPos]} rotation={[0, 0, -0.18]}>
            <mesh geometry={geometries.speakerPodGeo} material={materials.speakerMat} />
            <mesh
              geometry={geometries.speakerGrilleGeo}
              material={materials.speakerGrilleMat}
              position={[0.16, 0, 0]}
            />
          </group>
          <group position={[9.42, 7.2, zPos]} rotation={[0, 0, 0.18]}>
            <mesh geometry={geometries.speakerPodGeo} material={materials.speakerMat} />
            <mesh
              geometry={geometries.speakerGrilleGeo}
              material={materials.speakerGrilleMat}
              position={[-0.16, 0, 0]}
            />
          </group>
        </group>
      ))}

      {/* Ceiling Acoustic Baffles */}
      {ceilingBaffleZPositions.map((zPos) => (
        <mesh
          key={zPos}
          geometry={geometries.baffleGeo}
          material={materials.ribMat}
          position={[0, 11.0, zPos]}
        />
      ))}

      {/* Overhead Dolby Atmos Ceiling Speaker Bars */}
      {atmosSpeakerZPositions.map((zPos) => (
        <group key={`atmos-${zPos}`}>
          <mesh
            geometry={geometries.atmosBarGeo}
            material={materials.speakerMat}
            position={[-3.8, 10.72, zPos]}
          />
          <mesh
            geometry={geometries.atmosBarGeo}
            material={materials.speakerMat}
            position={[3.8, 10.72, zPos]}
          />
        </group>
      ))}

      {/* Side Entry Doors & Illuminated Exit Signs (Front Left/Right & Rear Left/Right) */}
      {[
        { x: -9.52, y: 1.35, z: -7.2 },
        { x: 9.52, y: 1.35, z: -7.2 },
        { x: -9.52, y: 5.55, z: 9.4 },
        { x: 9.52, y: 5.55, z: 9.4 },
      ].map((door, idx) => (
        <group key={idx} position={[door.x, door.y, door.z]}>
          <mesh geometry={geometries.doorFrameGeo} material={materials.doorMat} />
          <mesh
            geometry={geometries.exitSignGeo}
            material={materials.exitMat}
            position={[door.x < 0 ? 0.14 : -0.14, 1.56, 0]}
          />
        </group>
      ))}

      {/* Rear Projection Booth Glass Window */}
      <mesh position={[0, 7.6, 14.98]}>
        <boxGeometry args={[4.4, 1.25, 0.12]} />
        <meshStandardMaterial
          color="#1e293b"
          emissive="#38bdf8"
          emissiveIntensity={0.45}
          roughness={0.18}
          metalness={0.65}
        />
      </mesh>

      {/* Subtle Volumetric Projection Beam from Booth to Curved Screen */}
      <mesh
        geometry={geometries.beamGeo}
        position={[0, 6.72, 1.35]}
        rotation={[-Math.PI / 2 - 0.068, 0, 0]}
        renderOrder={2}
      >
        <meshBasicMaterial
          ref={beamMatRef}
          color={movie.secondaryHex}
          transparent
          opacity={0.042}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
