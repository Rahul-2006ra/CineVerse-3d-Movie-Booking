import { useMemo } from 'react';
import { ArrowRight, X, Trash2, Armchair, Eye, Sparkles } from 'lucide-react';
import type { VenueOption } from '../data/movies';
import {
  AUDITORIUM_ROWS,
  CONVENIENCE_FEE_PER_TICKET_INR,
  formatCurrency,
  type BookingSummary,
  type SeatData,
} from '../utils/seating';

interface BookingDrawerProps {
  venue: VenueOption;
  seats: SeatData[];
  selectedIds: string[];
  hoveredSeatId: string | null;
  summary: BookingSummary;
  limitWarning: boolean;
  isSeatViewStep?: boolean;
  activePovSeatId?: string | null;
  onToggleSeat: (seat: SeatData) => void;
  onHoverSeatIdChange: (seatId: string | null) => void;
  onClearSeats: () => void;
  onOpenSeatPov: (seat: SeatData) => void;
  onRecommendBestSeats: (groupSize: 2 | 3 | 4) => void;
  onContinueToSeatView: () => void;
  onContinueToPreview?: () => void;
}

export function BookingDrawer({
  venue,
  seats,
  selectedIds,
  hoveredSeatId,
  summary,
  limitWarning,
  isSeatViewStep = false,
  activePovSeatId = null,
  onToggleSeat,
  onHoverSeatIdChange,
  onClearSeats,
  onOpenSeatPov,
  onRecommendBestSeats,
  onContinueToSeatView,
  onContinueToPreview,
}: BookingDrawerProps) {
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const seatsByRow = useMemo(() => {
    const map = new Map<string, SeatData[]>();
    for (const row of AUDITORIUM_ROWS) {
      map.set(row, []);
    }
    for (const seat of seats) {
      map.get(seat.row)?.push(seat);
    }
    return map;
  }, [seats]);

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedSet.has(s.id)),
    [seats, selectedSet],
  );

  const availableCount = useMemo(
    () => seats.filter((s) => !s.isBooked).length,
    [seats],
  );

  return (
    <aside
      aria-label="Seat Selection and Booking Summary"
      className="flex h-full flex-col border-t border-white/10 bg-[#0d121d] lg:border-t-0 lg:border-l"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm font-semibold text-white">
            {venue.shortName} · Seat Map
          </h2>
          <p className="text-xs text-slate-400 tabular-nums">
            {availableCount} of {seats.length} seats available
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isSeatViewStep && activePovSeatId && (
            <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/45 bg-cyan-500/15 px-2 py-1 font-mono text-[11px] font-semibold text-cyan-200 tabular-nums">
              <Eye className="h-3 w-3 text-cyan-300" aria-hidden="true" />
              <span>POV {activePovSeatId}</span>
            </span>
          )}
          {selectedSeats.length > 0 && (
            <button
              type="button"
              onClick={onClearSeats}
              className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-white/8 hover:text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Mini-Map & Selected Seats */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
        {/* Smart Best Available Seats Recommender */}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-cyan-400/20 bg-cyan-500/[0.06] px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-200 whitespace-nowrap">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>Best Available Seats:</span>
          </div>
          <div className="flex items-center gap-1">
            {([2, 3, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                data-testid={`best-seats-${count}`}
                onClick={() => onRecommendBestSeats(count)}
                className="rounded-md border border-cyan-400/35 bg-[#0d1526] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500 hover:text-slate-950"
              >
                {count}
              </button>
            ))}
          </div>
        </div>

        {/* 2D Mini Seat-Map (Two-way synced with 3D InstancedMesh) */}
        <div className="rounded-xl border border-white/10 bg-[#090d16] p-3">
          {/* Screen Arc Indicator */}
          <div className="mb-3 flex flex-col items-center">
            <div className="h-1.5 w-4/5 rounded-full bg-gradient-to-r from-cyan-500/20 via-cyan-400/80 to-cyan-500/20" />
            <span className="mt-1 font-mono text-[10px] tracking-[0.2em] text-slate-400">
              IMAX CURVED SCREEN
            </span>
          </div>

          <div className="space-y-1">
            {AUDITORIUM_ROWS.map((rowLetter) => {
              const rowSeats = seatsByRow.get(rowLetter) ?? [];
              const isReclinerRow = rowLetter === 'K' || rowLetter === 'L';

              return (
                <div key={rowLetter}>
                  {rowLetter === 'K' && (
                    <div className="my-2 flex items-center gap-2">
                      <div className="h-px flex-1 bg-amber-500/25" />
                      <span className="text-[10px] font-semibold tracking-wider text-amber-400 tabular-nums">
                        {venue.pricing.deckBannerText}
                      </span>
                      <div className="h-px flex-1 bg-amber-500/25" />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1">
                    <span className="w-3.5 sm:w-4 shrink-0 font-mono text-[9px] sm:text-[10px] font-semibold text-slate-500">
                      {rowLetter}
                    </span>

                    <div className="flex flex-1 items-center justify-center gap-[2px] sm:gap-[3px]">
                      {rowSeats.map((seat) => {
                        const isSelected = selectedSet.has(seat.id);
                        const isHovered = hoveredSeatId === seat.id;
                        const isActivePov = isSeatViewStep && activePovSeatId === seat.id;

                        let bgClass = isReclinerRow
                          ? 'bg-[#8C6D3F] hover:bg-amber-400 border border-amber-300/50'
                          : 'bg-[#4B5E78] hover:bg-amber-400';

                        if (seat.isBooked) {
                          bgClass =
                            'bg-[#541B29] text-rose-300/30 cursor-not-allowed opacity-75';
                        } else if (isActivePov) {
                          bgClass =
                            'bg-cyan-300 text-slate-950 font-bold ring-2 ring-white shadow-[0_0_10px_rgba(34,211,238,0.95)] scale-110 z-10';
                        } else if (isSelected && isHovered) {
                          bgClass =
                            'bg-cyan-300 ring-1 ring-white text-slate-950 font-bold';
                        } else if (isSelected) {
                          bgClass =
                            'bg-cyan-400 text-slate-950 font-bold ring-1 ring-cyan-200';
                        } else if (isHovered) {
                          bgClass = 'bg-amber-400 text-slate-950 font-bold';
                        }

                        const handleMiniSeatClick = () => {
                          if (!isSeatViewStep) {
                            onToggleSeat(seat);
                            return;
                          }
                          if (isSelected && !isActivePov) {
                            onOpenSeatPov(seat);
                          } else if (isSelected && isActivePov) {
                            onToggleSeat(seat);
                          } else {
                            onToggleSeat(seat);
                            onOpenSeatPov(seat);
                          }
                        };

                        return (
                          <div key={seat.id} className="flex items-center">
                            {seat.aisleBreakBefore && (
                              <div className="w-1.5 sm:w-2 shrink-0" aria-hidden="true" />
                            )}
                            <button
                              type="button"
                              disabled={seat.isBooked}
                              onClick={handleMiniSeatClick}
                              onMouseEnter={() => onHoverSeatIdChange(seat.id)}
                              onMouseLeave={() => onHoverSeatIdChange(null)}
                              aria-label={`Seat ${seat.id}, ${seat.tierLabel}, ${formatCurrency(seat.price)}, ${
                                seat.isBooked
                                  ? 'Booked'
                                  : isActivePov
                                    ? 'Viewing in 3D'
                                    : isSelected
                                      ? 'Selected'
                                      : 'Available'
                              }`}
                              aria-pressed={isSelected || isActivePov}
                              title={`${seat.id} · ${seat.tierLabel} · ${formatCurrency(seat.price)}${
                                seat.isBooked
                                  ? ' (Booked)'
                                  : isActivePov
                                    ? ' (Active 3D View)'
                                    : ''
                              }`}
                              className={`flex items-center justify-center rounded-[3px] font-mono text-[8px] leading-none transition-transform duration-100 ${
                                isReclinerRow
                                  ? 'h-3.5 w-4 sm:h-4 sm:w-5'
                                  : 'h-3 w-3 sm:h-3.5 sm:w-3.5'
                              } ${bgClass}`}
                            >
                              {isSelected || isActivePov ? seat.number : ''}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <span className="w-3.5 sm:w-4 shrink-0 text-right font-mono text-[9px] sm:text-[10px] font-semibold text-slate-500">
                      {rowLetter}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Color Legend */}
        <div
          className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border border-white/8 bg-[#101624] px-3 py-2.5 text-xs text-slate-300"
          aria-label="Seat status legend"
        >
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#4B5E78]" aria-hidden="true" />
            <span>Available</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-cyan-400" aria-hidden="true" />
            <span>Selected</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#541B29]" aria-hidden="true" />
            <span>Booked</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-4 rounded-[3px] border border-amber-300/60 bg-[#8C6D3F]"
              aria-hidden="true"
            />
            <span className="truncate">{venue.pricing.legendReclinerLabel}</span>
          </div>
        </div>

        <p className="text-[11px] leading-snug text-slate-400">
          Tip: Select a seat, then click its eye icon to preview the screen in 3D POV.
        </p>

        <p className="sr-only" aria-live="polite">
          {selectedSeats.length === 0
            ? 'No seats selected.'
            : `${selectedSeats.length} ${selectedSeats.length === 1 ? 'seat' : 'seats'} selected: ${selectedSeats.map((s) => s.id).join(', ')}. Total ${formatCurrency(summary.total)}.`}
        </p>

        {limitWarning && (
          <p
            role="alert"
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300"
          >
            Maximum of 8 seats can be booked in a single reservation.
          </p>
        )}

        {/* Selected Seat Pills with Seat ID, Tier Name, and ₹ Price */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Selected Seats ({selectedSeats.length})
            </span>
            <span className="text-xs text-slate-500">Max 8 per order</span>
          </div>

          {selectedSeats.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-white/15 bg-[#090d16]/70 px-3 py-3 text-xs text-slate-400">
              <Armchair className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              <span>
                Click any available seat in the 3D auditorium or 2D mini-map above.
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {selectedSeats.map((seat) => (
                <div
                  key={seat.id}
                  className="inline-flex items-center gap-1 rounded-md border border-cyan-400/35 bg-cyan-500/15 pl-2.5 pr-1 py-1 text-xs"
                >
                  <span className="font-mono font-semibold text-cyan-200 tabular-nums">
                    {seat.id}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[11px] text-slate-300">{seat.tierLabel}</span>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono font-medium text-white tabular-nums">
                    {formatCurrency(seat.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSeatPov(seat)}
                    title={`See from seat ${seat.id}`}
                    aria-label={`See from seat ${seat.id}`}
                    className="ml-0.5 rounded p-0.5 text-cyan-300 transition-colors hover:bg-cyan-400/20 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSeat(seat)}
                    aria-label={`Remove seat ${seat.id}`}
                    className="rounded p-0.5 text-cyan-300 transition-colors hover:bg-cyan-400/20 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-cyan-400"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transparent Indian Pricing Breakdown & Primary CTA */}
      <div className="border-t border-white/10 bg-[#0a0e18] p-4 space-y-3">
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-slate-300">
            <span>
              Ticket Subtotal ({summary.count} {summary.count === 1 ? 'seat' : 'seats'})
            </span>
            <span className="font-mono tabular-nums">
              {formatCurrency(summary.ticketSubtotal)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>
              Convenience Fee ({formatCurrency(CONVENIENCE_FEE_PER_TICKET_INR)}/ticket)
            </span>
            <span className="font-mono tabular-nums">
              {formatCurrency(summary.convenienceFee)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>GST (18% on fee)</span>
            <span className="font-mono tabular-nums">
              {formatCurrency(summary.gstAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-sm font-semibold text-white">
            <span>Grand Total Payable</span>
            <span className="font-mono text-base text-cyan-300 tabular-nums">
              {formatCurrency(summary.total)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={
            isSeatViewStep && onContinueToPreview
              ? onContinueToPreview
              : onContinueToSeatView
          }
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <span>{isSeatViewStep ? 'Continue to Preview' : 'Continue to Seat View'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
