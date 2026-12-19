import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Wallet,
  X,
  Landmark,
} from 'lucide-react';
import {
  CANCELLATION_CUTOFF_MINUTES,
  calculateRefundBreakdown,
  checkCancellationEligibility,
} from '../utils/operations';
import { formatCurrency, type ConfirmedTicket } from '../utils/seating';

interface CancelRefundModalProps {
  ticket: ConfirmedTicket | null;
  onClose: () => void;
  onConfirmCancel: (bookingCode: string, refundMethod: 'wallet' | 'original') => Promise<void>;
}

export function CancelRefundModal({
  ticket,
  onClose,
  onConfirmCancel,
}: CancelRefundModalProps) {
  const [refundMethod, setRefundMethod] = useState<'wallet' | 'original'>('wallet');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!ticket) return null;

  const eligibility = checkCancellationEligibility(ticket);
  const breakdown = calculateRefundBreakdown(ticket.summary);

  const handleConfirm = async () => {
    if (!eligibility.eligible || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirmCancel(ticket.bookingCode, refundMethod);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-refund-title"
      data-testid="cancel-refund-modal"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c111d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <RotateCcw className="h-5 w-5 text-rose-400" aria-hidden="true" />
            <div>
              <h2 id="cancel-refund-title" className="font-display text-lg font-bold text-white">
                Cancel & Refund
              </h2>
              <p className="font-mono text-xs text-amber-300">
                {ticket.bookingCode} · {ticket.movieTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cancel and refund dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!eligibility.eligible ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Cancellation unavailable</p>
                <p>{eligibility.reason}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                <p className="font-medium">
                  Eligible for self-serve cancellation · Seats{' '}
                  <strong className="font-mono">{ticket.seats.map((s) => s.id).join(', ')}</strong>{' '}
                  will unlock immediately.
                </p>
                <p className="mt-0.5 text-[11px] text-emerald-300/85">
                  Cutoff check passed ({eligibility.minutesUntilShow} min before showtime; closes{' '}
                  {CANCELLATION_CUTOFF_MINUTES} min prior).
                </p>
              </div>

              {/* Refund Breakdown */}
              <div className="rounded-xl border border-white/10 bg-[#090d16] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-white">
                    Refund Breakdown (₹)
                  </h3>
                  {breakdown.refundShieldEnabled && (
                    <span className="rounded border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
                      Refund Shield · 100%
                    </span>
                  )}
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Ticket Subtotal ({ticket.seats.length} seats)</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(breakdown.ticketSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>F&B Pre-Order Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(breakdown.addonsSubtotal)}
                  </span>
                </div>
                {breakdown.promoDiscount > 0 && (
                  <div className="flex justify-between text-slate-400">
                    <span>Less Promo Discount Applied</span>
                    <span className="font-mono tabular-nums">
                      -{formatCurrency(breakdown.promoDiscount)}
                    </span>
                  </div>
                )}
                {breakdown.refundShieldEnabled ? (
                  <div className="flex justify-between font-medium text-emerald-300">
                    <span>Convenience Fee, GST &amp; Shield Waived</span>
                    <span className="font-mono tabular-nums">₹0 deducted</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-rose-300">
                      <span>Retained Platform Convenience Fee</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(breakdown.convenienceFeeRetained)}
                      </span>
                    </div>
                    <div className="flex justify-between text-rose-300">
                      <span>Retained GST on Convenience Fee</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(breakdown.gstRetained)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between border-t border-white/10 pt-2.5 text-sm font-bold text-white">
                  <span>Eligible Refund Amount</span>
                  <span
                    data-testid="refund-eligible-amount"
                    className="font-mono text-base text-emerald-300 tabular-nums"
                  >
                    {formatCurrency(breakdown.refundableAmount)}
                  </span>
                </div>
              </div>

              {/* Refund Destination Options */}
              <fieldset className="space-y-2.5">
                <legend className="text-xs font-semibold text-slate-300">
                  Choose Refund Destination
                </legend>

                <button
                  type="button"
                  data-testid="refund-option-wallet"
                  aria-pressed={refundMethod === 'wallet'}
                  onClick={() => setRefundMethod('wallet')}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    refundMethod === 'wallet'
                      ? 'border-emerald-400/60 bg-emerald-500/12'
                      : 'border-white/12 bg-[#090d16] hover:border-white/25'
                  }`}
                >
                  <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        Instant Refund to CineVerse Cash Wallet
                      </span>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                        Instant
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      100% of {formatCurrency(breakdown.refundableAmount)} credited immediately for
                      your next booking with zero wait.
                    </p>
                  </div>
                  {refundMethod === 'wallet' && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  data-testid="refund-option-original"
                  aria-pressed={refundMethod === 'original'}
                  onClick={() => setRefundMethod('original')}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    refundMethod === 'original'
                      ? 'border-cyan-400/60 bg-cyan-500/12'
                      : 'border-white/12 bg-[#090d16] hover:border-white/25'
                  }`}
                >
                  <Landmark className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        Standard Refund to Original Payment Method
                      </span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                        3–5 Days
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Initiated back to {ticket.paymentDetailsLabel || ticket.paymentMethod}.
                    </p>
                  </div>
                  {refundMethod === 'original' && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                  )}
                </button>
              </fieldset>
            </>
          )}

          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/10 bg-[#080c15] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Keep Ticket
          </button>
          {eligibility.eligible && (
            <button
              type="button"
              data-testid="confirm-cancel-refund-btn"
              disabled={submitting}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-400 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Processing Refund...</span>
                </>
              ) : (
                <span>
                  Confirm Cancel & Refund {formatCurrency(breakdown.refundableAmount)}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
