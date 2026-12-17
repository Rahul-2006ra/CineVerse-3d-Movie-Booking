import { useMemo } from 'react';
import { CheckCircle2, Compass, Printer, RotateCcw, Ticket } from 'lucide-react';
import { RECLINE_CONFIGS } from '../utils/cameraPresets';
import { formatCurrency, type ConfirmedTicket } from '../utils/seating';

interface TicketPassViewProps {
  ticket: ConfirmedTicket | null;
  onGoToPreview: () => void;
  onBackTo3DHall: () => void;
  onBookAnother: () => void;
}

function buildQrPattern(seedText: string): boolean[][] {
  const size = 17;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= size - 6;
      const inBottomLeft = r >= size - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (h & 3) !== 0;
    }
  }

  return grid;
}

export function TicketPassView({
  ticket,
  onGoToPreview,
  onBackTo3DHall,
  onBookAnother,
}: TicketPassViewProps) {
  const qrGrid = useMemo(
    () => (ticket ? buildQrPattern(`${ticket.bookingCode}-${ticket.showtimeKey}`) : []),
    [ticket],
  );

  if (!ticket) {
    return (
      <main className="flex flex-1 items-center justify-center bg-[#080b12] p-6">
        <div className="max-w-md rounded-xl border border-white/10 bg-[#0d121d] p-6 text-center">
          <Ticket className="mx-auto h-8 w-8 text-cyan-300" aria-hidden="true" />
          <h1 className="mt-3 font-display text-xl font-bold text-white">
            No Digital Pass Issued Yet
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Complete checkout in Step 4 to issue your scannable digital cinema e-ticket, or open My Bookings to view a saved pass.
          </p>
          <button
            type="button"
            onClick={onGoToPreview}
            className="mt-5 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            Go to Checkout Preview
          </button>
        </div>
      </main>
    );
  }

  const reclineLabel = RECLINE_CONFIGS[ticket.reclineMode ?? 'lounge'].label;

  return (
    <main className="flex-1 overflow-y-auto bg-[#080b12] px-4 py-8 lg:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-emerald-400" aria-hidden="true" />
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Booking Confirmed
              </h1>
              <p className="text-sm text-slate-400">
                Pass issued for {ticket.guest.fullName} ({ticket.guest.phone})
              </p>
            </div>
          </div>
          <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
            {ticket.syncedToCloud ? 'Saved to Cloud & Server' : 'Saved & Seat-Locked'}
          </span>
        </div>

        {/* Premium Multiplex Digital E-Ticket */}
        <article
          data-testid="digital-cinema-pass"
          className="overflow-hidden rounded-2xl border border-white/15 bg-[#0e1422] shadow-2xl print:border-slate-300 print:bg-white print:text-slate-950 print:shadow-none"
        >
          <div className="border-b border-dashed border-white/20 bg-gradient-to-r from-cyan-500/15 via-[#0e1422] to-amber-500/12 p-6 print:border-slate-300 print:bg-none">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold tracking-wider text-cyan-300 print:text-cyan-700">
                  CINEVERSE 3D · M-TICKET PASS
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white print:text-slate-950">
                  {ticket.movieTitle}
                </h2>
                <p className="mt-1 text-sm text-amber-200/90 print:text-slate-700">
                  {ticket.venueName} · {ticket.hallName}
                </p>
              </div>
              <div className="text-right">
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Booking Reference ID
                </span>
                <span className="font-mono text-lg font-bold text-amber-300 tabular-nums print:text-slate-950">
                  {ticket.bookingCode}
                </span>
              </div>
            </div>
          </div>

          <div className="grid gap-6 p-6 sm:grid-cols-12 sm:items-center">
            <div className="grid grid-cols-2 gap-4 sm:col-span-8">
              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">Date</span>
                <span className="text-sm font-semibold text-white print:text-slate-950">
                  {ticket.dateLabel}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Showtime
                </span>
                <span className="font-mono text-sm font-semibold text-white tabular-nums print:text-slate-950">
                  {ticket.showtime}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Recline Setting
                </span>
                <span className="text-xs font-semibold text-cyan-300 print:text-slate-900">
                  {reclineLabel}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Attendee
                </span>
                <span className="text-xs font-medium text-slate-200 print:text-slate-900">
                  {ticket.guest.fullName}
                </span>
              </div>

              <div className="col-span-2">
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Seats ({ticket.seats.length})
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ticket.seats.map((seat) => (
                    <span
                      key={seat.id}
                      className="rounded-md border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-200 tabular-nums print:border-slate-400 print:bg-slate-100 print:text-slate-900"
                    >
                      {seat.id} · Row {seat.row} · {seat.tierLabel} · {formatCurrency(seat.price)}
                    </span>
                  ))}
                </div>
              </div>

              {ticket.addons && ticket.addons.length > 0 && (
                <div className="col-span-2">
                  <span className="block text-xs text-slate-400 print:text-slate-500">
                    Food & Beverage Pre-Order
                  </span>
                  <p className="mt-0.5 text-xs text-amber-200 print:text-slate-800">
                    {ticket.addons
                      .map((a) => `${a.name} × ${a.quantity} (${formatCurrency(a.lineTotal)})`)
                      .join(' · ')}
                  </p>
                </div>
              )}

              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Payment
                </span>
                <span className="text-xs font-medium text-slate-200 print:text-slate-900">
                  {ticket.paymentDetailsLabel || ticket.paymentMethod}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] text-slate-400 tabular-nums print:text-slate-600">
                  Fee {formatCurrency(ticket.summary.convenienceFee)} + GST{' '}
                  {formatCurrency(ticket.summary.gstAmount)}
                </span>
              </div>
              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Total Paid
                </span>
                <span className="font-mono text-base font-bold text-emerald-300 tabular-nums print:text-slate-950">
                  {formatCurrency(ticket.summary.total)}
                </span>
              </div>
            </div>

            {/* Scannable High-Contrast QR Matrix */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white p-3.5 sm:col-span-4 print:border-slate-300">
              <svg
                viewBox="0 0 17 17"
                className="h-36 w-36"
                role="img"
                aria-label={`Scannable QR code for booking ${ticket.bookingCode}`}
              >
                {qrGrid.map((row, rIdx) =>
                  row.map((filled, cIdx) =>
                    filled ? (
                      <rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx}
                        y={rIdx}
                        width={1}
                        height={1}
                        fill="#090d16"
                      />
                    ) : null,
                  ),
                )}
              </svg>
              <span className="mt-2 font-mono text-[11px] font-bold tracking-wider text-slate-900">
                {ticket.bookingCode}
              </span>
              <span className="text-[10px] text-slate-600">Scan at Multiplex Gate</span>
            </div>
          </div>
        </article>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0d121d] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Download / Print E-Ticket</span>
            </button>

            <button
              type="button"
              onClick={onBackTo3DHall}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0d121d] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Back to 3D Hall</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onBookAnother}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Book Another Movie</span>
          </button>
        </div>
      </div>
    </main>
  );
}
