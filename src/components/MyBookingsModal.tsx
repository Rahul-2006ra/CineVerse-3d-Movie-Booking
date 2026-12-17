import { useState } from 'react';
import { Calendar, Cloud, RotateCcw, Ticket, Trash2, X } from 'lucide-react';
import { RECLINE_CONFIGS } from '../utils/cameraPresets';
import { formatCurrency, type ConfirmedTicket } from '../utils/seating';

interface MyBookingsModalProps {
  isOpen: boolean;
  bookings: ConfirmedTicket[];
  cloudUserEmail: string | null;
  onClose: () => void;
  onOpenTicket: (ticket: ConfirmedTicket) => void;
  onResetDemoSeats: () => Promise<void>;
}

export function MyBookingsModal({
  isOpen,
  bookings,
  cloudUserEmail,
  onClose,
  onOpenTicket,
  onResetDemoSeats,
}: MyBookingsModalProps) {
  const [isResetting, setIsResetting] = useState(false);

  if (!isOpen) return null;

  const handleReset = async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      await onResetDemoSeats();
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="my-bookings-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c111d] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Ticket className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <div>
              <h2 id="my-bookings-title" className="font-display text-lg font-bold text-white">
                My Bookings ({bookings.length})
              </h2>
              <p className="text-xs text-slate-400">
                {cloudUserEmail
                  ? `Synced with ${cloudUserEmail}`
                  : 'Persisted on backend & local storage across reloads'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close My Bookings"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#090d16] p-8 text-center">
              <Ticket className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-200">
                No confirmed bookings yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Select seats in the 3D auditorium and complete checkout to view your digital passes here.
              </p>
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.bookingCode}
                className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#090d16] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {b.bookingCode}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-sm text-white truncate">
                      {b.movieTitle}
                    </span>
                    {b.syncedToCloud && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <Cloud className="h-3 w-3" aria-hidden="true" />
                        Cloud
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">
                    {b.venueName} · {b.hallName}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {b.dateLabel} · {b.showtime}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-cyan-300">
                      Seats: {b.seats.map((s) => s.id).join(', ')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{RECLINE_CONFIGS[b.reclineMode ?? 'lounge'].label}</span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                    {formatCurrency(b.summary.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenTicket(b);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                  >
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>View E-Ticket</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer with Discreet Demo Reset Helper */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#080c15] px-5 py-3">
          <button
            type="button"
            onClick={handleReset}
            disabled={isResetting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#121826] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-50"
          >
            {isResetting ? (
              <RotateCcw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Reset Demo Seats</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
