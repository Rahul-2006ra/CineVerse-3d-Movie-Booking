import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Printer,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { buildBookingVerificationUrl } from '../config/appConfig';
import { VENUES, type MovieOption } from '../data/movies';
import { RECLINE_CONFIGS } from '../utils/cameraPresets';
import {
  buildWhatsappSplitMessage,
  calculateSplitBill,
  checkCancellationEligibility,
  formatScanTime,
} from '../utils/operations';
import { QR_QUIET_ZONE_MODULES, buildQrMatrix } from '../utils/qrMatrix';
import { formatCurrency, type ConfirmedTicket } from '../utils/seating';
import { BookingQrCode } from './BookingQrCode';

interface TicketPassViewProps {
  ticket: ConfirmedTicket | null;
  movies?: MovieOption[];
  onGoToPreview: () => void;
  onBackTo3DHall: () => void;
  onBookAnother: () => void;
  onOpenCancelModal: (ticket: ConfirmedTicket) => void;
  onOpenTransferModal: (ticket: ConfirmedTicket) => void;
  onOpenVerificationPage?: (bookingCode: string) => void;
}

function formatMovieMeta(movie?: MovieOption): string {
  if (!movie) return '';
  const langLabel = movie.languages?.slice(0, 3).join(', ');
  return [movie.format, langLabel, movie.rating, movie.runtime]
    .filter(Boolean)
    .join(' · ');
}

function getPaymentStatusCopy(ticket: ConfirmedTicket): string {
  if (ticket.paymentMode === 'live') {
    const providerName =
      ticket.paymentProvider === 'razorpay'
        ? 'Razorpay'
        : ticket.paymentProvider === 'cashfree'
          ? 'Cashfree'
          : ticket.paymentProvider === 'phonepe'
            ? 'PhonePe'
            : 'Gateway';
    return `${providerName} Verified Payment`;
  }
  return 'Demo Payment Successful – No Actual Money Charged.';
}

function downloadTicketPng(
  ticket: ConfirmedTicket,
  qrGrid: boolean[][],
  movieMeta: string,
): void {
  const width = 940;
  const height = 560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dark cinema gradient background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0b1120');
  bg.addColorStop(1, '#111a2e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Outer border
  ctx.strokeStyle = 'rgba(34,211,238,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Header band
  ctx.fillStyle = '#06b6d4';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('CINEVERSE 3D  ·  DIGITAL M-TICKET PASS', 46, 62);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(ticket.bookingCode, width - 46, 66);
  ctx.textAlign = 'left';

  // Movie & Venue
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(ticket.movieTitle.slice(0, 40), 46, 114);

  if (movieMeta) {
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(movieMeta.slice(0, 68), 46, 138);
  }

  ctx.fillStyle = '#fde68a';
  ctx.font = '18px sans-serif';
  const venueLine = `${ticket.venueName}${ticket.audiNumber ? `  ·  ${ticket.audiNumber}` : ''}`;
  ctx.fillText(venueLine.slice(0, 56), 46, movieMeta ? 166 : 146);

  // Dashed divider
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(46, 192);
  ctx.lineTo(width - 46, 192);
  ctx.stroke();
  ctx.setLineDash([]);

  // Metadata rows
  const categories = Array.from(new Set(ticket.seats.map((s) => s.tierLabel))).join(', ');
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText('DATE & SHOWTIME', 46, 232);
  ctx.fillText('SEATS & CATEGORY', 340, 232);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${ticket.dateLabel}  ·  ${ticket.showtime}`, 46, 258);
  ctx.fillStyle = '#67e8f9';
  ctx.fillText(ticket.seats.map((s) => s.id).join(', ').slice(0, 26), 340, 258);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px sans-serif';
  ctx.fillText(categories.slice(0, 34), 340, 279);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText('ATTENDEE', 46, 316);
  ctx.fillText('AUDITORIUM', 340, 316);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '17px sans-serif';
  ctx.fillText(`${ticket.guest.fullName} (${ticket.guest.phone})`, 46, 342);
  ctx.fillText(ticket.hallName.slice(0, 28), 340, 342);

  if (ticket.pickupCode) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px sans-serif';
    ctx.fillText('F&B PICKUP CODE', 46, 392);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(ticket.pickupCode, 46, 420);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px sans-serif';
  ctx.fillText('TOTAL PAID (INR)', 340, 392);
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(formatCurrency(ticket.summary.total), 340, 422);

  // Payment status badge line
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`STATUS: ${getPaymentStatusCopy(ticket)}`, 46, 476);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText(
    `Method: ${ticket.paymentDetailsLabel || ticket.paymentMethod}${ticket.refundShieldEnabled ? '  ·  Refund Shield Active' : ''}  ·  Offline Gate Pass`,
    46,
    504,
  );

  // QR Box on right with mandatory 4-module white quiet zone and integer module pixels
  const moduleCount = qrGrid.length;
  const totalModules = moduleCount + QR_QUIET_ZONE_MODULES * 2;
  const boxSize = 204;
  const modulePx = Math.max(2, Math.floor(boxSize / totalModules));
  const drawnSize = totalModules * modulePx;
  const qrX = width - drawnSize - 48;
  const qrY = 206;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(qrX, qrY, drawnSize, drawnSize + 30);
  ctx.fillStyle = '#090d16';
  for (let r = 0; r < moduleCount; r += 1) {
    for (let c = 0; c < qrGrid[r].length; c += 1) {
      if (qrGrid[r][c]) {
        ctx.fillRect(
          qrX + (c + QR_QUIET_ZONE_MODULES) * modulePx,
          qrY + (r + QR_QUIET_ZONE_MODULES) * modulePx,
          modulePx,
          modulePx,
        );
      }
    }
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN TO VERIFY', qrX + drawnSize / 2, qrY + drawnSize + 18);
  ctx.textAlign = 'left';

  const link = document.createElement('a');
  link.download = `CineVerse-${ticket.bookingCode}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function TicketPassView({
  ticket,
  movies = [],
  onGoToPreview,
  onBackTo3DHall,
  onBookAnother,
  onOpenCancelModal,
  onOpenTransferModal,
  onOpenVerificationPage,
}: TicketPassViewProps) {
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedSplit, setCopiedSplit] = useState(false);
  const [copiedVerifyUrl, setCopiedVerifyUrl] = useState(false);
  const [splitPeople, setSplitPeople] = useState<number>(() =>
    Math.max(2, Math.min(8, ticket?.seats.length ?? 2)),
  );

  const verificationUrl = useMemo(
    () => (ticket ? buildBookingVerificationUrl(ticket.bookingCode) : ''),
    [ticket],
  );

  const qrGrid = useMemo(
    () => (verificationUrl ? buildQrMatrix(verificationUrl, 'M') : []),
    [verificationUrl],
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
  const movieInfo = movies.find((m) => m.id === ticket.movieId);
  const movieMetaLine = formatMovieMeta(movieInfo);
  const paymentStatusCopy = getPaymentStatusCopy(ticket);
  const shareMessage = [
    `🎬 CineVerse 3D M-Ticket Confirmed!`,
    `Movie: ${ticket.movieTitle}`,
    `Venue: ${ticket.venueName}${ticket.audiNumber ? ` (${ticket.audiNumber})` : ''}`,
    `Show: ${ticket.dateLabel} · ${ticket.showtime}`,
    `Seats: ${ticket.seats.map((s) => s.id).join(', ')}`,
    ticket.pickupCode ? `F&B Pickup: ${ticket.pickupCode}` : null,
    `Ref: ${ticket.bookingCode} · Paid ${formatCurrency(ticket.summary.total)}`,
    `Verify: ${verificationUrl}`,
  ]
    .filter(Boolean)
    .join('\n');
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      // Clipboard API may be blocked in restricted contexts; link still opens WhatsApp
    }
  };

  const handleCopyVerifyUrl = async () => {
    try {
      await navigator.clipboard.writeText(verificationUrl);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
    setCopiedVerifyUrl(true);
    window.setTimeout(() => setCopiedVerifyUrl(false), 2500);
  };

  const isCancelled = ticket.status === 'cancelled';
  const isCheckedIn = Boolean(ticket.checkedInAt);
  const cancelEligibility = checkCancellationEligibility(ticket);
  const splitBreakdown = calculateSplitBill(ticket.summary, splitPeople);
  const splitWhatsappText = buildWhatsappSplitMessage(ticket, splitBreakdown);

  const handleCopySplitInvite = async () => {
    try {
      await navigator.clipboard.writeText(splitWhatsappText);
    } catch {
      // Clipboard may be restricted inside sandboxed frames
    }
    setCopiedSplit(true);
    window.setTimeout(() => setCopiedSplit(false), 2500);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#080b12] px-4 py-8 lg:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            {isCancelled ? (
              <XCircle className="h-7 w-7 text-rose-400" aria-hidden="true" />
            ) : (
              <CheckCircle2
                className={`h-7 w-7 ${isCheckedIn ? 'text-amber-300' : 'text-emerald-400'}`}
                aria-hidden="true"
              />
            )}
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                {isCancelled
                  ? 'Booking Cancelled'
                  : isCheckedIn
                    ? 'Ticket Checked In'
                    : 'Booking Confirmed'}
              </h1>
              <p className="text-sm text-slate-400">
                {isCancelled
                  ? `Seats released · Refund ${formatCurrency(ticket.refundAmount ?? 0)} (${ticket.refundMethod === 'wallet' ? 'Credited to CineVerse Cash Wallet' : 'Initiated to original payment method'})`
                  : isCheckedIn && ticket.checkedInAt
                    ? `Gate verified at ${formatScanTime(ticket.checkedInAt)} for ${ticket.guest.fullName}`
                    : `Pass issued for ${ticket.guest.fullName} (${ticket.guest.phone})`}
              </p>
            </div>
          </div>
          <span
            data-testid="ticket-status-badge"
            className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${
              isCancelled
                ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                : isCheckedIn
                  ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                  : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {isCancelled
              ? 'CANCELLED'
              : isCheckedIn
                ? 'CHECKED_IN'
                : ticket.syncedToCloud
                  ? 'Saved to Cloud & Server'
                  : 'Saved & Seat-Locked'}
          </span>
        </div>

        {/* Cashback / Shield / Transfer Highlights */}
        {!isCancelled && (ticket.cashbackEarned || ticket.transferredFrom || ticket.refundShieldEnabled) && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {ticket.cashbackEarned && ticket.cashbackEarned > 0 ? (
              <span
                data-testid="ticket-cashback-badge"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-200"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                <span>
                  5% CineVerse Cash Earned: +{formatCurrency(ticket.cashbackEarned)} credited to
                  wallet
                </span>
              </span>
            ) : null}
            {ticket.refundShieldEnabled && (
              <span
                data-testid="ticket-refund-shield-badge"
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/12 px-3 py-1.5 text-xs font-semibold text-cyan-200"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>Refund Shield Active · 100% Instant Refund Eligible</span>
              </span>
            )}
            {ticket.transferredFrom && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/12 px-3 py-1.5 text-xs font-semibold text-cyan-200">
                <Send className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                <span>Transferred from {ticket.transferredFrom}</span>
              </span>
            )}
          </div>
        )}

        {/* Premium Multiplex Digital E-Ticket */}
        <article
          data-testid="digital-cinema-pass"
          className="overflow-hidden rounded-2xl border border-white/15 bg-[#0e1422] shadow-2xl print:border-slate-300 print:bg-white print:text-slate-950 print:shadow-none"
        >
          <div className="border-b border-dashed border-white/20 bg-gradient-to-r from-cyan-500/15 via-[#0e1422] to-amber-500/12 p-6 print:border-slate-300 print:bg-none">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold tracking-wider text-cyan-300 print:text-cyan-700">
                  CINEVERSE 3D · M-TICKET PASS
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white print:text-slate-950">
                  {ticket.movieTitle}
                </h2>
                {movieMetaLine && (
                  <p
                    data-testid="ticket-movie-info"
                    className="mt-1 font-mono text-xs font-semibold text-cyan-300 print:text-cyan-800"
                  >
                    {movieMetaLine}
                  </p>
                )}
                <p className="mt-1 text-sm text-amber-200/90 print:text-slate-700">
                  {ticket.venueName}
                  {(() => {
                    const resolvedCity =
                      ticket.cityName || VENUES.find((v) => v.id === ticket.venueId)?.cityName || '';
                    return resolvedCity && !ticket.venueName.toLowerCase().includes(resolvedCity.toLowerCase())
                      ? `, ${resolvedCity}`
                      : '';
                  })()}{' '}
                  ·{' '}
                  {ticket.audiNumber && !ticket.hallName.includes(ticket.audiNumber) ? (
                    <>
                      <strong className="text-white print:text-slate-950">
                        {ticket.audiNumber}
                      </strong>
                      {' • '}
                    </>
                  ) : null}
                  {ticket.hallName}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end sm:text-right">
                <span className="text-xs text-slate-400 print:text-slate-500">
                  Booking Reference ID
                </span>
                <span
                  data-testid="ticket-booking-code"
                  className="font-mono text-xl font-bold tracking-wide text-amber-300 tabular-nums print:text-slate-950"
                >
                  {ticket.bookingCode}
                </span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                data-testid="ticket-payment-status"
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-200 print:border-emerald-700 print:bg-emerald-50 print:text-emerald-900"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{paymentStatusCopy}</span>
              </span>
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
                <div className="col-span-2 rounded-lg border border-amber-400/25 bg-amber-500/[0.06] px-3 py-2 print:border-slate-300 print:bg-slate-50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-200 print:text-slate-700">
                      Food & Beverage Pre-Order
                    </span>
                    {ticket.pickupCode && (
                      <span
                        data-testid="ticket-pickup-code"
                        className="rounded border border-amber-400/45 bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200 print:border-slate-400 print:bg-white print:text-slate-950"
                      >
                        Pickup: {ticket.pickupCode}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-200 print:text-slate-800">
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
                  {(ticket.summary.refundShieldFee ?? 0) > 0
                    ? ` + Shield ${formatCurrency(ticket.summary.refundShieldFee ?? 0)}`
                    : ''}
                </span>
                {ticket.summary.promoDiscount > 0 && (
                  <span className="mt-0.5 block font-mono text-[11px] font-semibold text-emerald-300 print:text-emerald-700">
                    Promo {ticket.summary.promoCode}: -{formatCurrency(ticket.summary.promoDiscount)}
                  </span>
                )}
              </div>
              <div>
                <span className="block text-xs text-slate-400 print:text-slate-500">
                  Total Paid
                </span>
                <span className="font-mono text-base font-bold text-emerald-300 tabular-nums print:text-slate-950">
                  {formatCurrency(ticket.summary.total)}
                </span>
                {ticket.walletAmountUsed && ticket.walletAmountUsed > 0 ? (
                  <span className="mt-0.5 block font-mono text-[11px] font-semibold text-cyan-300 print:text-slate-700">
                    Wallet Used: -{formatCurrency(ticket.walletAmountUsed)}
                  </span>
                ) : null}
                {ticket.paymentId && (
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-slate-500">
                    ID: {ticket.paymentId}
                  </span>
                )}
              </div>
            </div>

            {/* Scannable High-Contrast ISO/IEC 18004 QR Code */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white p-3 sm:col-span-4 print:border-slate-300">
              <BookingQrCode
                value={verificationUrl}
                label={`Scannable QR code verifying booking ${ticket.bookingCode}`}
                sizeClassName="h-40 w-40"
                testId="ticket-qr-svg"
              />
              <span className="mt-1 font-mono text-[11px] font-bold tracking-wider text-slate-900">
                {ticket.bookingCode}
              </span>
              <span className="text-[10px] text-slate-600">Scan to Verify Booking</span>
              <div className="mt-2 flex items-center gap-1.5 print:hidden">
                <button
                  type="button"
                  data-testid="copy-verify-url-btn"
                  onClick={() => void handleCopyVerifyUrl()}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-800 transition-colors hover:bg-slate-200"
                >
                  {copiedVerifyUrl ? (
                    <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>{copiedVerifyUrl ? 'Copied' : 'Copy Link'}</span>
                </button>
                {onOpenVerificationPage && (
                  <button
                    type="button"
                    data-testid="open-verify-page-btn"
                    onClick={() => onOpenVerificationPage(ticket.bookingCode)}
                    className="inline-flex items-center gap-1 rounded border border-cyan-600/30 bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-900 transition-colors hover:bg-cyan-100"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    <span>Verify Page</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </article>

        {/* Split Bill with Friends */}
        {!isCancelled && (
          <section
            aria-label="Split bill with friends"
            data-testid="split-bill-panel"
            className="rounded-2xl border border-white/12 bg-[#0d121d] p-5 space-y-3.5 print:hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-sm font-bold text-white">
                    Split Bill with Friends
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Exact rupee-reconciled share (tickets + F&amp;B + tax)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">Split between:</span>
                <select
                  aria-label="Split bill people count"
                  data-testid="split-people-select"
                  value={splitPeople}
                  onChange={(e) => setSplitPeople(Number(e.target.value))}
                  className="rounded-lg border border-white/15 bg-[#090d16] px-2.5 py-1 font-mono text-xs font-bold text-white focus:border-cyan-400 focus:outline-none"
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n} className="bg-[#090d16]">
                      {n} Friends
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {splitBreakdown.shares.map((share) => (
                <div
                  key={share.label}
                  className="rounded-lg border border-white/8 bg-[#090d16] px-3 py-2 text-center"
                >
                  <span className="block text-[10px] font-medium text-slate-400">{share.label}</span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-cyan-300 tabular-nums">
                    {formatCurrency(share.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3 text-[11px]">
              <span className="text-slate-400 tabular-nums">
                Per person avg: Tickets {formatCurrency(splitBreakdown.ticketsPerPerson)} · F&amp;B{' '}
                {formatCurrency(splitBreakdown.addonsPerPerson)} · Fees/Tax{' '}
                {formatCurrency(splitBreakdown.feesPerPerson)}
                {ticket.summary.promoDiscount > 0
                  ? ` · Offer -${formatCurrency(Math.round(ticket.summary.promoDiscount / splitBreakdown.peopleCount))}`
                  : ''}
              </span>
              <button
                type="button"
                data-testid="copy-whatsapp-split-btn"
                onClick={handleCopySplitInvite}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/22"
              >
                {copiedSplit ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {copiedSplit ? 'WhatsApp Split Invite Copied!' : 'Copy WhatsApp Split Invite'}
                </span>
              </button>
            </div>
          </section>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="download-ticket-btn"
              onClick={() => downloadTicketPng(ticket, qrGrid, movieMetaLine)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/12 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/22"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Offline Ticket (PNG)</span>
            </button>

            <button
              type="button"
              data-testid="print-ticket-btn"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Pass</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCopyShare}
              data-testid="whatsapp-share-btn"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/22"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedShare ? 'Copied' : 'WhatsApp'}</span>
            </a>

            {!isCancelled && !isCheckedIn && (
              <button
                type="button"
                data-testid="open-transfer-ticket-btn"
                onClick={() => onOpenTransferModal(ticket)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-[#0d121d] px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/15"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Transfer</span>
              </button>
            )}

            {cancelEligibility.eligible && (
              <button
                type="button"
                data-testid="open-cancel-refund-btn"
                onClick={() => onOpenCancelModal(ticket)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/22"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel &amp; Refund</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackTo3DHall}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>3D Hall</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onBookAnother}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Book Another</span>
          </button>
        </div>
      </div>
    </main>
  );
}
