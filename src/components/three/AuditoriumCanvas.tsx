import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  Compass,
  Crosshair,
  Eye,
  Film,
  Image as ImageIcon,
  Monitor,
  MoveHorizontal,
  RotateCcw,
  ZoomIn,
} from 'lucide-react';
import type { MovieOption } from '../../data/movies';
import type { ReclineMode, ScreenDisplayMode } from '../../utils/cameraPresets';
import { formatCurrency, type SeatData } from '../../utils/seating';
import { IS_SOFTWARE_GL } from '../../utils/webgl';
import { AuditoriumEnvironment } from './AuditoriumEnvironment';
import { CameraRig, type CameraPresetId } from './CameraRig';
import { InstancedSeats, type HoveredSeatInfo } from './InstancedSeats';
import { ScreenProjectionBridge } from './ScreenProjectionBridge';
import { TrailerScreenOverlay } from './TrailerScreenOverlay';

interface AuditoriumCanvasProps {
  movie: MovieOption;
  allMovies: MovieOption[];
  seats: SeatData[];
  selectedIds: string[];
  focusedSeatId: string | null;
  hoveredSeatId: string | null;
  onToggleSeat: (seat: SeatData) => void;
  onHoverSeatIdChange: (seatId: string | null) => void;
  onOpenSeatPov: (seat: SeatData) => void;
  onSelectMovie: (movieId: string) => void;
  isSeatViewStep: boolean;
  povSeat: SeatData | null;
  reclineMode: ReclineMode;
  screenMode: ScreenDisplayMode;
  povVersion: number;
  trailerFocusVersion?: number;
  onSelectScreenMode?: (mode: ScreenDisplayMode) => void;
  onExitTrailer?: () => void;
  onRecenterSeatView?: () => void;
}

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

interface WebGLErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<WebGLErrorBoundaryProps, WebGLErrorBoundaryState> {
  state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function AuditoriumCanvas({
  movie,
  allMovies,
  seats,
  selectedIds,
  focusedSeatId,
  hoveredSeatId,
  onToggleSeat,
  onHoverSeatIdChange,
  onOpenSeatPov,
  onSelectMovie,
  isSeatViewStep,
  povSeat,
  reclineMode,
  screenMode,
  povVersion,
  trailerFocusVersion = 0,
  onSelectScreenMode,
  onExitTrailer,
  onRecenterSeatView,
}: AuditoriumCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trailerOverlayRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPresetId | null>('overview');
  const [presetVersion, setPresetVersion] = useState(0);
  const [tooltip, setTooltip] = useState<HoveredSeatInfo | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const webglAvailable = useMemo(() => detectWebGLSupport(), []);

  const isTrailerActive = screenMode === 'trailer';

  const dpr = IS_SOFTWARE_GL
    ? 1
    : Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.75);

  const focusedSeat = useMemo(() => {
    if (!focusedSeatId) return null;
    return seats.find((s) => s.id === focusedSeatId && !s.isBooked) ?? null;
  }, [seats, focusedSeatId]);

  const handleHoverSeat = useCallback(
    (info: HoveredSeatInfo | null) => {
      setTooltip(info);
      onHoverSeatIdChange(info ? info.seat.id : null);
    },
    [onHoverSeatIdChange],
  );

  const triggerPreset = (next: CameraPresetId) => {
    setPreset(next);
    setPresetVersion((v) => v + 1);
  };

  // Smoothly frame the giant curved cinema screen when Watch Trailer launches
  useEffect(() => {
    if (trailerFocusVersion <= 0 || isSeatViewStep) return;
    setPreset('back-balcony');
    setPresetVersion((v) => v + 1);
  }, [trailerFocusVersion, isSeatViewStep]);

  const handleUserInteract = useCallback(() => {
    setPreset((curr) => (curr === null ? curr : null));
  }, []);

  useEffect(() => {
    if (isSeatViewStep) {
      setTooltip(null);
      onHoverSeatIdChange(null);
    }
  }, [isSeatViewStep, onHoverSeatIdChange]);

  const handleExitTrailerMode = useCallback(() => {
    if (onExitTrailer) {
      onExitTrailer();
    } else if (onSelectScreenMode) {
      onSelectScreenMode('motion');
    }
  }, [onExitTrailer, onSelectScreenMode]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-[#07090f] focus:outline-none"
      data-testid="auditorium-canvas-container"
    >
      {!webglAvailable || contextLost ? (
        <div
          data-testid="webgl-fallback"
          className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center"
        >
          <p className="text-base font-semibold text-slate-100">
            {contextLost
              ? '3D Viewport paused while graphics context recovers'
              : 'Interactive 2D Seating Mode Active'}
          </p>
          <p className="max-w-md text-sm text-slate-400">
            {contextLost
              ? 'You can continue selecting seats from the interactive 2D map on the right.'
              : 'This browser or device has limited WebGL support. All seats, categories, INR pricing, and checkout remain fully available in the seat map panel.'}
          </p>
        </div>
      ) : (
        <WebGLErrorBoundary
          fallback={
            <div
              data-testid="webgl-fallback"
              className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center"
            >
              <p className="text-base font-semibold text-slate-100">
                Interactive 2D Seating Mode Active
              </p>
              <p className="max-w-md text-sm text-slate-400">
                The 3D auditorium view could not initialize on this device. You can continue selecting seats and completing your booking from the seat map panel.
              </p>
            </div>
          }
        >
          <Canvas
            dpr={dpr}
            frameloop={IS_SOFTWARE_GL ? 'demand' : 'always'}
            shadows={!IS_SOFTWARE_GL}
            style={{ touchAction: 'none' }}
            camera={{ position: [0, 8.8, 13.2], fov: 50, near: 0.1, far: 80 }}
            gl={{
              antialias: !IS_SOFTWARE_GL,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              const canvasEl = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => {
                setContextLost(false);
              };
              canvasEl.addEventListener('webglcontextlost', onLost, false);
              canvasEl.addEventListener('webglcontextrestored', onRestored, false);
            }}
          >
            <AuditoriumEnvironment movie={movie} screenMode={screenMode} />
            <InstancedSeats
              seats={seats}
              selectedIds={selectedIds}
              focusedSeatId={focusedSeatId}
              hoveredSeatId={hoveredSeatId}
              activePovSeatId={isSeatViewStep && povSeat ? povSeat.id : null}
              reclineMode={reclineMode}
              onToggleSeat={onToggleSeat}
              onHoverSeat={handleHoverSeat}
            />
            <CameraRig
              containerRef={containerRef}
              preset={preset}
              presetVersion={presetVersion}
              isSeatViewStep={isSeatViewStep}
              povSeat={povSeat}
              reclineMode={reclineMode}
              povVersion={povVersion}
              zoomTargetSeat={focusedSeat}
              onUserInteract={handleUserInteract}
            />
            <ScreenProjectionBridge
              enabled={isTrailerActive}
              overlayRef={trailerOverlayRef}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}

      {/* Perspective-aligned YouTube Trailer projected directly onto the 3D curved cinema screen */}
      {isTrailerActive && webglAvailable && !contextLost && (
        <TrailerScreenOverlay
          movie={movie}
          allMovies={allMovies}
          overlayRef={trailerOverlayRef}
          isSeatViewStep={isSeatViewStep}
          onSelectMovie={onSelectMovie}
          onExitTrailer={handleExitTrailerMode}
        />
      )}

      {/* Top Overlay Row: Hint Pill + Seat Inspection HUD (shared flex row prevents overlap) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 z-10 flex items-start justify-between gap-3">
        <div
          className={`${isTrailerActive && !isSeatViewStep ? 'hidden sm:flex' : 'hidden sm:flex'} min-w-0 items-center gap-2 rounded-lg border border-white/10 bg-[#0c101a]/92 px-3 py-1.5`}
        >
          <span className="shrink-0 text-xs font-semibold tracking-wide text-slate-200 whitespace-nowrap">
            {isSeatViewStep && povSeat
              ? `Seat POV · ${povSeat.id} (${povSeat.tierLabel})`
              : movie.subtitle}
          </span>
          <span className="hidden md:inline shrink-0 text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="hidden md:inline min-w-0 truncate text-[11px] text-slate-400">
            {isSeatViewStep
              ? 'Drag or swipe gently to look around from your seat'
              : isTrailerActive
                ? 'Official trailer playing on 3D screen • Drag to rotate 360° • Click seats anytime'
                : 'Drag or 2-finger swipe left/right to rotate 360° • Scroll to zoom • Click any seat'}
          </span>
          {!isSeatViewStep && onSelectScreenMode && !isTrailerActive && (
            <button
              type="button"
              data-testid="canvas-watch-trailer-btn"
              onClick={() => {
                onSelectScreenMode('trailer');
                triggerPreset('back-balcony');
              }}
              className="pointer-events-auto ml-1 inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-400/45 bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-200 whitespace-nowrap transition-colors hover:bg-rose-500/35"
            >
              <Film className="h-3 w-3" aria-hidden="true" />
              <span>Watch Trailer</span>
            </button>
          )}
        </div>

        {/* Top-Right Interactive Seat Inspection HUD Badge (Seat Step only when a seat is selected) */}
        {!isSeatViewStep && focusedSeat && (
          <div
            data-testid="seat-inspection-hud"
            className={`pointer-events-auto ml-auto flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-cyan-400/35 bg-[#0c101a]/94 px-2.5 py-1.5 shadow-xl sm:gap-2.5 sm:px-3 sm:py-2 ${
              isTrailerActive ? 'mt-20 sm:mt-0' : ''
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                {focusedSeat.id}
              </span>
              <div className="leading-tight">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <span>Row {focusedSeat.row}</span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-300">{focusedSeat.tierLabel}</span>
                </div>
                <div className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                  {formatCurrency(focusedSeat.price)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:border-l sm:border-white/10 sm:pl-2.5">
              <button
                type="button"
                onClick={() => triggerPreset('zoom-seat')}
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141c2e] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-white"
              >
                <ZoomIn className="h-3 w-3" aria-hidden="true" />
                <span>Zoom Here</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSeatPov(focusedSeat)}
                className="inline-flex items-center gap-1 rounded-md bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
                <span>See From This Seat</span>
              </button>
            </div>
          </div>
        )}

        {/* Top-Right Seat POV Screen & Recenter Controls (Seat View Step only) */}
        {isSeatViewStep && povSeat && (
          <div
            data-testid="pov-view-controls"
            className="pointer-events-auto ml-auto flex shrink-0 flex-wrap items-center gap-1.5"
          >
            {onSelectScreenMode && (
              <div
                className="inline-flex items-center rounded-lg border border-white/12 bg-[#0c101a]/92 p-0.5 shadow-lg"
                role="group"
                aria-label="Screen display mode"
              >
                <button
                  type="button"
                  onClick={() => onSelectScreenMode('trailer')}
                  aria-pressed={screenMode === 'trailer'}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    screenMode === 'trailer'
                      ? 'bg-rose-500 font-semibold text-white'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Film className="h-3 w-3" aria-hidden="true" />
                  <span>Watch Trailer</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectScreenMode('motion')}
                  aria-pressed={screenMode === 'motion'}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    screenMode === 'motion'
                      ? 'bg-amber-400 font-semibold text-slate-950'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Monitor className="h-3 w-3" aria-hidden="true" />
                  <span>Motion Scene</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectScreenMode('poster')}
                  aria-pressed={screenMode === 'poster'}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    screenMode === 'poster'
                      ? 'bg-amber-400 font-semibold text-slate-950'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <ImageIcon className="h-3 w-3" aria-hidden="true" />
                  <span>Movie Poster</span>
                </button>
              </div>
            )}

            {onRecenterSeatView && (
              <button
                type="button"
                onClick={onRecenterSeatView}
                className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#0c101a]/92 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 shadow-lg transition-colors hover:border-cyan-400/50 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Recenter</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Floating 360° Camera & Inspection Preset Bar (Seat Step only) */}
      {!isSeatViewStep && (
        <div
          className="absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-nowrap items-center gap-1 overflow-x-auto rounded-lg border border-white/10 bg-[#0c101a]/94 p-1 shadow-xl sm:bottom-4 sm:left-4 sm:gap-1 sm:p-1.5"
          role="toolbar"
          aria-label="3D Camera Presets"
        >
          <button
            type="button"
            onClick={() => triggerPreset('overview')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              preset === 'overview'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>360° Overview</span>
          </button>

          <button
            type="button"
            onClick={() => triggerPreset('front-stage')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              preset === 'front-stage'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Front / Stage</span>
          </button>

          <button
            type="button"
            onClick={() => triggerPreset('back-balcony')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              preset === 'back-balcony'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back Balcony</span>
          </button>

          <button
            type="button"
            onClick={() => triggerPreset('left-flank')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              preset === 'left-flank'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <MoveHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Left Flank</span>
          </button>

          <button
            type="button"
            onClick={() => triggerPreset('right-flank')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              preset === 'right-flank'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <MoveHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Right Flank</span>
          </button>

          <button
            type="button"
            disabled={!focusedSeat}
            onClick={() => triggerPreset('zoom-seat')}
            title={
              focusedSeat
                ? `Inspect seat ${focusedSeat.id} up close`
                : 'Select a seat to zoom up close'
            }
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              !focusedSeat
                ? 'cursor-not-allowed text-slate-600'
                : preset === 'zoom-seat'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'border border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-400/20'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {focusedSeat ? `Zoom to ${focusedSeat.id}` : 'Zoom to Selected Seat'}
            </span>
          </button>
        </div>
      )}

      {/* Smooth Cursor Hover Tooltip */}
      {tooltip && !isSeatViewStep && (
        <div
          className="pointer-events-none fixed z-50 rounded-lg border border-white/15 bg-[#0d1320]/95 px-3 py-2 shadow-xl"
          style={{
            left: `${Math.max(
              12,
              Math.min(
                tooltip.clientX + 14,
                (typeof window !== 'undefined' ? window.innerWidth : 1200) - 230,
              ),
            )}px`,
            top: `${Math.max(
              12,
              Math.min(
                tooltip.clientY - 14,
                (typeof window !== 'undefined' ? window.innerHeight : 800) - 72,
              ),
            )}px`,
          }}
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-sm font-semibold text-white tabular-nums">
              {tooltip.seat.id}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-slate-300">
              {tooltip.seat.tierLabel}
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-4 text-xs">
            <span
              className={
                tooltip.seat.isBooked
                  ? 'font-medium text-rose-400'
                  : selectedIds.includes(tooltip.seat.id)
                    ? 'font-medium text-cyan-400'
                    : 'font-medium text-amber-400'
              }
            >
              {tooltip.seat.isBooked
                ? 'Booked'
                : selectedIds.includes(tooltip.seat.id)
                  ? 'Selected (Click to remove)'
                  : 'Available (Click to select)'}
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {formatCurrency(tooltip.seat.price)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
