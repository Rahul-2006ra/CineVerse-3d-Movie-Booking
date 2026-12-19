import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Send,
  ShieldOff,
  UserCheck,
  X,
} from 'lucide-react';
import { validateTransferClaimRecipient } from '../utils/operations';
import type { ConfirmedTicket, GuestDetails } from '../utils/seating';

interface TransferTicketModalProps {
  ticket: ConfirmedTicket | null;
  onClose: () => void;
  onManageTransfer: (bookingCode: string, action: 'create' | 'revoke') => Promise<void>;
  onClaimTransfer: (transferCode: string, recipient: GuestDetails) => Promise<void>;
}

export function TransferTicketModal({
  ticket,
  onClose,
  onManageTransfer,
  onClaimTransfer,
}: TransferTicketModalProps) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [recipient, setRecipient] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phone: '',
  });

  if (!ticket) return null;

  const isPending = ticket.transferStatus === 'pending' && Boolean(ticket.transferCode);
  const transferLink = isPending
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/?claim=${ticket.transferCode}`
    : '';

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      await onManageTransfer(ticket.bookingCode, 'create');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate transfer link.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setError(null);
    try {
      await onManageTransfer(ticket.bookingCode, 'revoke');
      setShowClaimForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke transfer code.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!ticket.transferCode) return;
    try {
      await navigator.clipboard.writeText(`${ticket.transferCode} (${transferLink})`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard optional in iframe contexts
    }
  };

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    if (!ticket.transferCode) return;
    const errs = validateTransferClaimRecipient(recipient);
    if (Object.keys(errs).length > 0) {
      setError(Object.values(errs)[0]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onClaimTransfer(ticket.transferCode, recipient);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete ticket transfer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-ticket-title"
      data-testid="transfer-ticket-modal"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c111d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Send className="h-5 w-5 text-cyan-300" aria-hidden="true" />
            <div>
              <h2 id="transfer-ticket-title" className="font-display text-lg font-bold text-white">
                Transfer Ticket to Friend
              </h2>
              <p className="font-mono text-xs text-amber-300">
                {ticket.bookingCode} · Current Holder: {ticket.guest.fullName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer ticket dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#090d16] p-3.5 text-xs text-slate-300">
            <p className="font-semibold text-white">{ticket.movieTitle}</p>
            <p className="mt-0.5 text-slate-400">
              {ticket.venueName} · {ticket.dateLabel} · {ticket.showtime} · Seats{' '}
              <span className="font-mono text-cyan-300">
                {ticket.seats.map((s) => s.id).join(', ')}
              </span>
            </p>
          </div>

          {!isPending ? (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-slate-300">
                Generate a secure, one-time transfer link & code for your friend. You can revoke it
                any time before it is claimed. Once claimed, ownership transfers immediately and the
                gate QR shows your friend&apos;s name.
              </p>
              <button
                type="button"
                data-testid="generate-transfer-btn"
                disabled={busy}
                onClick={handleGenerate}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Link2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Generate One-Time Transfer Code</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-cyan-200">
                    Active One-Time Transfer Code
                  </span>
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                    Unclaimed
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#090d16] px-3 py-2">
                  <span
                    data-testid="active-transfer-code"
                    className="font-mono text-base font-bold tracking-wider text-amber-300"
                  >
                    {ticket.transferCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <p className="break-all font-mono text-[10px] text-slate-400">{transferLink}</p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="revoke-transfer-btn"
                    disabled={busy}
                    onClick={handleRevoke}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/12 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/22 disabled:opacity-60"
                  >
                    <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Revoke Transfer</span>
                  </button>

                  <button
                    type="button"
                    data-testid="toggle-claim-preview-btn"
                    onClick={() => setShowClaimForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/22"
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showClaimForm ? 'Hide Recipient Form' : 'Simulate Friend Claim'}</span>
                  </button>
                </div>
              </div>

              {showClaimForm && (
                <form onSubmit={handleClaim} className="space-y-3 rounded-xl border border-white/10 bg-[#090d16] p-4">
                  <h3 className="text-xs font-semibold text-white">
                    Claim Ticket Ownership (Recipient Details)
                  </h3>
                  <input
                    type="text"
                    required
                    value={recipient.fullName}
                    onChange={(e) => setRecipient((r) => ({ ...r, fullName: e.target.value }))}
                    placeholder="Friend's Full Name (e.g., Priya Nair)"
                    className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="tel"
                      required
                      value={recipient.phone}
                      onChange={(e) => setRecipient((r) => ({ ...r, phone: e.target.value }))}
                      placeholder="+91 98111 22334"
                      className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      value={recipient.email}
                      onChange={(e) => setRecipient((r) => ({ ...r, email: e.target.value }))}
                      placeholder="priya@example.in"
                      className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="submit-transfer-claim-btn"
                    disabled={busy}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Transfer Ownership Now</span>
                  </button>
                </form>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          )}
        </div>

        <div className="flex justify-end border-t border-white/10 bg-[#080c15] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
