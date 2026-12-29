import { useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Cloud,
  ExternalLink,
  Gift,
  History,
  RotateCcw,
  Send,
  ShieldAlert,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import { RECLINE_CONFIGS } from '../utils/cameraPresets';
import {
  checkCancellationEligibility,
  validateTransferClaimRecipient,
  type WalletTransaction,
} from '../utils/operations';
import { formatCurrency, type ConfirmedTicket, type GuestDetails } from '../utils/seating';

interface MyBookingsModalProps {
  isOpen: boolean;
  bookings: ConfirmedTicket[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  cloudUserEmail: string | null;
  onClose: () => void;
  onOpenTicket: (ticket: ConfirmedTicket) => void;
  onOpenCancelModal: (ticket: ConfirmedTicket) => void;
  onOpenTransferModal: (ticket: ConfirmedTicket) => void;
  onOpenVerificationPage?: (bookingCode: string) => void;
  onClaimTransfer: (transferCode: string, recipient: GuestDetails) => Promise<void>;
  onOpenAdminReset: () => void;
}

export function MyBookingsModal({
  isOpen,
  bookings,
  walletBalance,
  walletTransactions,
  cloudUserEmail,
  onClose,
  onOpenTicket,
  onOpenCancelModal,
  onOpenTransferModal,
  onOpenVerificationPage,
  onClaimTransfer,
  onOpenAdminReset,
}: MyBookingsModalProps) {
  const [showLedger, setShowLedger] = useState(false);
  const [showClaimPanel, setShowClaimPanel] = useState(false);
  const [claimCode, setClaimCode] = useState('');
  const [claimRecipient, setClaimRecipient] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phone: '',
  });
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!claimCode.trim()) {
      setClaimError('Enter a transfer code (e.g., TR-XXXX-XXXX).');
      return;
    }
    const errs = validateTransferClaimRecipient(claimRecipient);
    if (Object.keys(errs).length > 0) {
      setClaimError(Object.values(errs)[0]);
      return;
    }
    setClaimBusy(true);
    setClaimError(null);
    try {
      await onClaimTransfer(claimCode.trim(), claimRecipient);
      setClaimCode('');
      setClaimRecipient({ fullName: '', email: '', phone: '' });
      setShowClaimPanel(false);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Unable to claim transfer.');
    } finally {
      setClaimBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="my-bookings-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c111d] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Ticket className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <div>
              <h2 id="my-bookings-title" className="font-display text-lg font-bold text-white">
                My Bookings &amp; Wallet ({bookings.length})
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

        {/* CineVerse Cash Wallet Banner */}
        <div className="border-b border-white/10 bg-[#080d17] px-5 py-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-400">
                  CineVerse Cash Wallet Balance
                </span>
                <span
                  data-testid="modal-wallet-balance"
                  className="font-mono text-lg font-bold text-emerald-300 tabular-nums"
                >
                  {formatCurrency(walletBalance)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLedger((s) => !s)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0d121d] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showLedger ? 'Hide Ledger' : `History (${walletTransactions.length})`}</span>
              </button>
              <button
                type="button"
                data-testid="toggle-claim-code-btn"
                onClick={() => setShowClaimPanel((s) => !s)}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Claim Transfer</span>
              </button>
            </div>
          </div>

          {showLedger && (
            <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-lg border border-white/10 bg-[#090d16] p-2.5 text-[11px]">
              {walletTransactions.length === 0 ? (
                <p className="py-2 text-center text-slate-500">
                  No wallet transactions yet. Earn 5% cashback automatically after every booking.
                </p>
              ) : (
                walletTransactions.map((txn) => (
                  <div
                    key={txn.id}
                    className="flex items-center justify-between gap-2 border-b border-white/[0.05] pb-1 last:border-b-0 last:pb-0"
                  >
                    <span className="truncate text-slate-300">{txn.description}</span>
                    <span
                      className={`shrink-0 font-mono font-bold tabular-nums ${
                        txn.type === 'debit' ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      {txn.type === 'debit' ? '-' : '+'}
                      {formatCurrency(txn.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {showClaimPanel && (
            <form
              onSubmit={handleClaimSubmit}
              className="space-y-2 rounded-lg border border-cyan-400/30 bg-[#0b1220] p-3 text-xs"
            >
              <p className="font-semibold text-cyan-200">Claim a Transferred Ticket</p>
              <input
                type="text"
                value={claimCode}
                onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
                placeholder="Transfer Code (e.g., TR-AB12-CD34)"
                className="w-full rounded border border-white/15 bg-[#090d16] px-2.5 py-1.5 font-mono text-xs uppercase text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={claimRecipient.fullName}
                  onChange={(e) => setClaimRecipient((r) => ({ ...r, fullName: e.target.value }))}
                  placeholder="Your Name"
                  className="rounded border border-white/15 bg-[#090d16] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="tel"
                  value={claimRecipient.phone}
                  onChange={(e) => setClaimRecipient((r) => ({ ...r, phone: e.target.value }))}
                  placeholder="+91 98111 22334"
                  className="rounded border border-white/15 bg-[#090d16] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <input
                  type="email"
                  value={claimRecipient.email}
                  onChange={(e) => setClaimRecipient((r) => ({ ...r, email: e.target.value }))}
                  placeholder="you@example.in"
                  className="rounded border border-white/15 bg-[#090d16] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              {claimError && <p className="text-[11px] text-rose-400">{claimError}</p>}
              <button
                type="submit"
                disabled={claimBusy}
                className="rounded bg-cyan-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                {claimBusy ? 'Claiming...' : 'Claim Ownership'}
              </button>
            </form>
          )}
        </div>

        {/* Bookings List */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#090d16] p-8 text-center">
              <Ticket className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-200">
                No confirmed bookings yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Select seats in the 3D auditorium and complete checkout to earn 5% CineVerse Cash
                and view your digital passes here.
              </p>
            </div>
          ) : (
            bookings.map((b) => {
              const isCancelled = b.status === 'cancelled';
              const isCheckedIn = Boolean(b.checkedInAt);
              const eligibility = checkCancellationEligibility(b);
              const statusLabel = isCancelled
                ? 'CANCELLED'
                : isCheckedIn
                  ? 'CHECKED_IN'
                  : 'CONFIRMED';
              const statusClass = isCancelled
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                : isCheckedIn
                  ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';

              return (
                <div
                  key={b.bookingCode}
                  data-testid={`booking-item-${b.bookingCode}`}
                  className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    isCancelled
                      ? 'border-rose-500/25 bg-[#120b10]'
                      : 'border-white/10 bg-[#090d16]'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
                        {b.bookingCode}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${statusClass}`}
                      >
                        {statusLabel}
                      </span>
                      <span className="truncate text-sm font-semibold text-white">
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
                      {b.venueName} ·{' '}
                      {b.audiNumber && !b.hallName.includes(b.audiNumber)
                        ? `${b.audiNumber} • `
                        : ''}
                      {b.hallName}
                    </p>
                    <p className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-400">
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
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                      {b.pickupCode && (
                        <span className="rounded border border-amber-400/35 bg-amber-500/12 px-1.5 py-0.5 font-mono font-semibold text-amber-200">
                          F&amp;B: {b.pickupCode}
                        </span>
                      )}
                      {b.cashbackEarned && b.cashbackEarned > 0 ? (
                        <span className="rounded border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-emerald-300">
                          +{formatCurrency(b.cashbackEarned)} Cashback
                        </span>
                      ) : null}
                      {b.refundAmount && isCancelled ? (
                        <span className="rounded border border-rose-400/30 bg-rose-500/12 px-1.5 py-0.5 font-mono text-rose-200">
                          Refunded {formatCurrency(b.refundAmount)} (
                          {b.refundMethod === 'wallet' ? 'Wallet' : 'Original'})
                        </span>
                      ) : null}
                      {b.transferStatus === 'pending' && b.transferCode && (
                        <span className="rounded border border-cyan-400/35 bg-cyan-500/12 px-1.5 py-0.5 font-mono text-cyan-200">
                          Transfer: {b.transferCode}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end">
                    <span className="font-mono text-sm font-bold tabular-nums text-emerald-300">
                      {formatCurrency(b.summary.total)}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenTicket(b);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                      >
                        <Ticket className="h-3 w-3" aria-hidden="true" />
                        <span>View Pass</span>
                      </button>

                      {onOpenVerificationPage && (
                        <button
                          type="button"
                          data-testid={`verify-link-btn-${b.bookingCode}`}
                          onClick={() => onOpenVerificationPage(b.bookingCode)}
                          className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-[#121826] px-2 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/15"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          <span>Verify</span>
                        </button>
                      )}

                      {!isCancelled && !isCheckedIn && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenTransferModal(b);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#121826] px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-cyan-400/40"
                        >
                          <Send className="h-3 w-3" aria-hidden="true" />
                          <span>Transfer</span>
                        </button>
                      )}

                      {eligibility.eligible && (
                        <button
                          type="button"
                          data-testid={`cancel-btn-${b.bookingCode}`}
                          onClick={() => {
                            onClose();
                            onOpenCancelModal(b);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/12 px-2 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/22"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#080c15] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdminReset();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121826] px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-200"
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Reset</span>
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
