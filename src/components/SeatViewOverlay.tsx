import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  RECLINE_CONFIGS,
  computeSeatViewingStats,
  type ReclineMode,
} from '../utils/cameraPresets';
import { formatCurrency, type SeatData } from '../utils/seating';

interface SeatViewOverlayProps {
  selectedSeats: SeatData[];
  sampleSeats: SeatData[];
  activePovSeat: SeatData;
  isActivePovSelected: boolean;
  reclineMode: ReclineMode;
  onSelectPovSeat: (seatId: string) => void;
  onSelectReclineMode: (mode: ReclineMode) => void;
  onToggleSeat: (seat: SeatData) => void;
  onBackToSeatMap: () => void;
  onContinueToPreview: () => void;
}

const QUALITY_TEXT_CLASSES: Record<string, string> = {
  'Prime Center': 'text-emerald-300',
  'Sweet Spot': 'text-cyan-300',
  'Front Immersion': 'text-amber-300',
  'Wide Angle': 'text-slate-300',
};

const RECLINE_MODES: ReclineMode[] = ['upright', 'lounge', 'full'];

export function SeatViewOverlay({
  selectedSeats,
  sampleSeats,
  activePovSeat,
  isActivePovSelected,
  reclineMode,
  onSelectPovSeat,
  onSelectReclineMode,
  onToggleSeat,
  onBackToSeatMap,
  onContinueToPreview,
}: SeatViewOverlayProps) {
  const displayChoices = selectedSeats.length > 0 ? selectedSeats : sampleSeats;
  const stats = computeSeatViewingStats(activePovSeat);
  const showSeatSwitcher = displayChoices.length > 1 || selectedSeats.length === 0;

  return (
    <div className="w-full border-t border-white/10 bg-[#0c111d] lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-3 lg:z-20 lg:border-t-0 lg:bg-transparent lg:px-3">
      <div className="mx-auto flex w-full max-w-full flex-col gap-2">
        {/* Compact Quick Seat Switcher Pill Bar (multi-seat or sample preview) */}
        {showSeatSwitcher && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2.5 lg:pointer-events-auto lg:px-0 lg:pt-0">
            <span className="mr-1 text-[11px] font-medium text-slate-400">
              {selectedSeats.length > 0 ? 'Switch seat:' : 'Sample views:'}
            </span>
            {displayChoices.map((seat) => {
              const active = seat.id === activePovSeat.id;
              return (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => onSelectPovSeat(seat.id)}
                  aria-pressed={active}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                    active
                      ? 'bg-cyan-500 font-semibold text-slate-950 shadow-sm'
                      : 'border border-white/12 bg-[#0c111d]/95 text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  {seat.id} · {seat.tier === 'recliner' ? 'Lounge' : 'Std'}
                </button>
              );
            })}

            {!isActivePovSelected && !activePovSeat.isBooked && (
              <button
                type="button"
                onClick={() => onToggleSeat(activePovSeat)}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/25"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Select {activePovSeat.id} ({formatCurrency(activePovSeat.price)})
                </span>
              </button>
            )}
          </div>
        )}

        {/* Reference-Matched Dark Bottom Control Bar */}
        <div
          data-testid="seat-pov-hud"
          className="w-full px-3.5 py-2.5 lg:pointer-events-auto lg:rounded-xl lg:border lg:border-white/12 lg:bg-[#0c111d]/95 lg:px-3.5 lg:py-2.5 lg:shadow-2xl"
        >
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-3">
            {/* Left: Selected Seat & Tier + Distance / Angle / Quality % */}
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-semibold text-white">
                <span className="font-mono tabular-nums whitespace-nowrap">
                  Seat {activePovSeat.id}
                </span>
                <span className="text-slate-500" aria-hidden="true">
                  •
                </span>
                <span className="text-slate-200 whitespace-nowrap">
                  {activePovSeat.tierLabel}
                </span>
                {!isActivePovSelected && (
                  <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                    Preview
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                <span>
                  Distance:{' '}
                  <strong className="font-mono text-slate-200">
                    {stats.distanceMeters.toFixed(1)} m
                  </strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span>
                  Off-center:{' '}
                  <strong className="font-mono text-slate-200">{stats.offCenterDeg}°</strong>
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span
                  data-testid="seat-comfort-headline"
                  className={`rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-semibold ${QUALITY_TEXT_CLASSES[stats.qualityBadge]}`}
                >
                  {stats.comfortHeadline}
                </span>
              </div>
            </div>

            {/* Center: Recline Controls */}
            <div className="flex flex-wrap items-center gap-1.5 xl:flex-nowrap xl:shrink-0">
              <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Recline controls:
              </span>
              <div
                className="inline-flex items-center rounded-lg border border-white/10 bg-[#090d17] p-0.5"
                role="group"
                aria-label="Recline controls"
              >
                {RECLINE_MODES.map((mode) => {
                  const cfg = RECLINE_CONFIGS[mode];
                  const active = reclineMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onSelectReclineMode(mode)}
                      aria-pressed={active}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                        active
                          ? 'bg-cyan-500 font-semibold text-slate-950'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Price in ₹ + Back to Seats + Continue to Checkout */}
            <div className="flex flex-wrap items-center gap-1.5 xl:flex-nowrap xl:shrink-0 xl:justify-end">
              <span className="mr-0.5 font-mono text-xs font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                Price: {formatCurrency(activePovSeat.price)}
              </span>
              <button
                type="button"
                onClick={onBackToSeatMap}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#141b2c] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 whitespace-nowrap transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                <span>Back to Seats</span>
              </button>
              <button
                type="button"
                onClick={onContinueToPreview}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                <span>Continue to Checkout</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
