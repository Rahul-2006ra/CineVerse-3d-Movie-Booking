import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Coffee,
  Loader2,
  QrCode,
  ScanLine,
  ShieldAlert,
  Ticket,
  User,
  XCircle,
} from 'lucide-react';
import { formatScanTime, type GateScanResult } from '../utils/operations';
import type { ConfirmedTicket } from '../utils/seating';

interface GateScannerPanelProps {
  bookings: ConfirmedTicket[];
  onScanTicket: (bookingCode: string) => Promise<GateScanResult>;
}

export function GateScannerPanel({ bookings, onScanTicket }: GateScannerPanelProps) {
  const [codeInput, setCodeInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [lastResult, setLastResult] = useState<GateScanResult | null>(null);

  const runScan = async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed || scanning) return;
    setScanning(true);
    try {
      const result = await onScanTicket(trimmed);
      setLastResult(result);
    } finally {
      setScanning(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await runScan(codeInput);
  };

  return (
    <div className="space-y-5" data-testid="gate-scanner-panel">
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Scanner Input & Quick Picker */}
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#0d121d] p-5 lg:col-span-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Cinema Gate QR Scanner (Staff Mode)
              </h2>
              <p className="text-xs text-slate-400">
                Paste Booking ID (CV3D-...) or scanned verification URL to validate entry
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="gate-scan-input"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Booking ID or QR Verification URL
              </label>
              <input
                id="gate-scan-input"
                data-testid="gate-scan-input"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="CV3D-XXXXXX or https://.../bookings/CV3D-XXXXXX"
                className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              data-testid="gate-scan-submit-btn"
              disabled={scanning || !codeInput.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
            >
              {scanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Validating Pass...</span>
                </>
              ) : (
                <>
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Validate Gate Entry</span>
                </>
              )}
            </button>
          </form>

          {/* Recent Bookings Quick Tap */}
          <div className="border-t border-white/10 pt-3.5 space-y-2">
            <h3 className="text-xs font-semibold text-slate-300">
              Tap Booking to Load ({bookings.length})
            </h3>
            {bookings.length === 0 ? (
              <p className="rounded-lg border border-dashed border-white/10 bg-[#090d16] p-3 text-center text-xs text-slate-500">
                No active bookings yet. Complete a checkout to test live gate check-in.
              </p>
            ) : (
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {bookings.slice(0, 12).map((b) => {
                  const statusLabel =
                    b.status === 'cancelled'
                      ? 'CANCELLED'
                      : b.checkedInAt
                        ? 'CHECKED_IN'
                        : 'CONFIRMED';
                  const badgeClass =
                    statusLabel === 'CANCELLED'
                      ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                      : statusLabel === 'CHECKED_IN'
                        ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                        : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200';
                  return (
                    <button
                      key={b.bookingCode}
                      type="button"
                      data-testid={`gate-pick-${b.bookingCode}`}
                      onClick={() => {
                        setCodeInput(b.bookingCode);
                        void runScan(b.bookingCode);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090d16] px-3 py-2 text-left transition-colors hover:border-cyan-400/45"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {b.bookingCode}
                          </span>
                          <span className="truncate text-[11px] text-slate-300">
                            {b.guest.fullName}
                          </span>
                        </div>
                        <p className="truncate text-[10px] text-slate-400">
                          {b.seats.map((s) => s.id).join(', ')} · {b.showtime}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${badgeClass}`}
                      >
                        {statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Live Scan Verdict Banner */}
        <section className="flex flex-col justify-center rounded-xl border border-white/10 bg-[#0d121d] p-5 lg:col-span-7">
          {!lastResult ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-[#090d16] px-6 py-16 text-center">
              <ScanLine className="h-10 w-10 text-slate-600" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold text-slate-200">
                Ready to Scan Tickets
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Enter or tap any Booking ID on the left to verify seat authenticity, guest name, and
                F&amp;B combo pickup status in real time.
              </p>
            </div>
          ) : lastResult.status === 'VALID_ENTRY' ? (
            <div
              data-testid="gate-scan-result"
              data-scan-status="VALID_ENTRY"
              className="rounded-xl border-2 border-emerald-400 bg-emerald-500/15 p-6 space-y-5"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-9 w-9 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-2xl font-extrabold tracking-wide text-emerald-300">
                    {lastResult.headline}
                  </h3>
                  <p className="mt-1 text-sm text-emerald-100">{lastResult.message}</p>
                </div>
              </div>

              <div className="grid gap-3 rounded-lg border border-emerald-400/25 bg-[#07110d] p-4 sm:grid-cols-2 text-xs">
                <div>
                  <span className="flex items-center gap-1 text-slate-400">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    Guest Name
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-white">
                    {lastResult.ticket.guest.fullName}
                  </span>
                  {lastResult.ticket.transferredFrom && (
                    <span className="text-[10px] text-cyan-300">
                      Transferred from {lastResult.ticket.transferredFrom}
                    </span>
                  )}
                </div>
                <div>
                  <span className="flex items-center gap-1 text-slate-400">
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                    Seats &amp; Tier
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-cyan-300">
                    {lastResult.ticket.seats.map((s) => `${s.id} (${s.tierLabel})`).join(', ')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Feature &amp; Showtime</span>
                  <span className="mt-0.5 block font-medium text-white">
                    {lastResult.ticket.movieTitle} · {lastResult.ticket.showtime}
                  </span>
                </div>
                <div>
                  <span className="flex items-center gap-1 text-slate-400">
                    <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                    F&amp;B Combo Pickup
                  </span>
                  {lastResult.ticket.addons.length > 0 ? (
                    <span className="mt-0.5 block font-mono font-bold text-amber-300">
                      {lastResult.ticket.pickupCode || 'PRE-ORDER'} ·{' '}
                      {lastResult.ticket.addons
                        .map((a) => `${a.name} ×${a.quantity}`)
                        .join(', ')}
                    </span>
                  ) : (
                    <span className="mt-0.5 block text-slate-400">No F&amp;B pre-order</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-200/90">
                <span>Status updated: CHECKED_IN</span>
                <span>Scanned at {formatScanTime(lastResult.scannedAt)}</span>
              </div>
            </div>
          ) : (
            <div
              data-testid="gate-scan-result"
              data-scan-status={lastResult.status}
              className="rounded-xl border-2 border-rose-500 bg-rose-500/15 p-6 space-y-4"
            >
              <div className="flex items-start gap-3">
                {lastResult.status === 'ALREADY_SCANNED' ? (
                  <ShieldAlert className="h-9 w-9 shrink-0 text-rose-300" aria-hidden="true" />
                ) : (
                  <XCircle className="h-9 w-9 shrink-0 text-rose-300" aria-hidden="true" />
                )}
                <div>
                  <h3 className="font-display text-2xl font-extrabold tracking-wide text-rose-300">
                    {lastResult.headline}
                  </h3>
                  <p className="mt-1 text-sm text-rose-100">{lastResult.message}</p>
                </div>
              </div>

              {'ticket' in lastResult && lastResult.ticket && (
                <div className="rounded-lg border border-rose-400/25 bg-[#16070a] p-4 text-xs text-slate-200 space-y-1">
                  <p>
                    <strong className="font-mono text-amber-300">
                      {lastResult.ticket.bookingCode}
                    </strong>{' '}
                    · {lastResult.ticket.guest.fullName}
                  </p>
                  <p className="text-slate-400">
                    Seats: {lastResult.ticket.seats.map((s) => s.id).join(', ')} ·{' '}
                    {lastResult.ticket.movieTitle}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
