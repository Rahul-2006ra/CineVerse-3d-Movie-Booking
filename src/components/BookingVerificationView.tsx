import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  Loader2,
  MapPin,
  Printer,
  RefreshCw,
  ShieldCheck,
  Ticket,
  XCircle,
} from 'lucide-react';
import { buildBookingVerificationUrl } from '../config/appConfig';
import { VENUES, type MovieOption } from '../data/movies';
import { fetchBookingByCode } from '../lib/bookingApi';
import { formatScanTime } from '../utils/operations';
import { formatCurrency, type ConfirmedTicket } from '../utils/seating';
import {
  formatBookingDateTime,
  maskGuestPhoneForPublicView,
  type VerificationErrorKind,
} from '../utils/verification';
import { BookingQrCode } from './BookingQrCode';

interface BookingVerificationViewProps {
  bookingCode: string | null;
  rawPathSegment?: string;
  movies?: MovieOption[];
  onBackToApp: () => void;
}

function getPaymentLabel(ticket: ConfirmedTicket): string {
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
  return 'Demo Payment – No Actual Money Charged';
}

function maskPhone(phone: string): string {
  return maskGuestPhoneForPublicView(phone) || 'Verified Guest';
}

export function BookingVerificationView({
  bookingCode,
  rawPathSegment,
  movies = [],
  onBackToApp,
}: BookingVerificationViewProps) {
  const [ticket, setTicket] = useState<ConfirmedTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorKind, setErrorKind] = useState<VerificationErrorKind | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(bookingCode));
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const loadBooking = useCallback(
    async (silent = false) => {
      if (!bookingCode) {
        setTicket(null);
        setError('This booking verification link is invalid or incomplete.');
        setErrorStatus(400);
        setErrorKind('invalid');
        setIsLoading(false);
        return;
      }

      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);
      setErrorStatus(null);
      setErrorKind(null);

      const result = await fetchBookingByCode(bookingCode);
      if (result.ok) {
        setTicket(result.ticket);
      } else {
        setTicket(null);
        setError(result.error);
        setErrorStatus(result.status);
        setErrorKind(result.kind);
      }
      setIsLoading(false);
      setIsRefreshing(false);
    },
    [bookingCode],
  );

  useEffect(() => {
    void loadBooking(false);
  }, [loadBooking]);

  const verificationUrl = ticket ? buildBookingVerificationUrl(ticket.bookingCode) : '';

  const handleCopyLink = async () => {
    if (!verificationUrl) return;
    try {
      await navigator.clipboard.writeText(verificationUrl);
    } catch {
      // Clipboard may be restricted in sandboxed browsers
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2500);
  };

  const movieInfo = ticket ? movies.find((m) => m.id === ticket.movieId) : undefined;
  const movieMetaLine = movieInfo
    ? [movieInfo.format, movieInfo.languages?.slice(0, 3).join(', '), movieInfo.rating, movieInfo.runtime]
        .filter(Boolean)
        .join(' · ')
    : '';

  const seatCategories = ticket
    ? Array.from(new Set(ticket.seats.map((s) => s.tierLabel))).join(', ')
    : '';

  const isCancelled = ticket?.status === 'cancelled';
  const isCheckedIn = Boolean(ticket?.checkedInAt);
  const statusBadgeText = isCancelled
    ? 'CANCELLED'
    : isCheckedIn
      ? 'CHECKED IN'
      : 'VALID TICKET';
  const confirmationStatusLabel = isCancelled
    ? 'Cancelled'
    : isCheckedIn
      ? 'Confirmed · Checked In'
      : 'Confirmed';
  const ticketCount = ticket ? ticket.summary.count || ticket.seats.length : 0;
  const bookingDateDisplay = ticket ? formatBookingDateTime(ticket.issuedAt) : '';
  const errorHeadline =
    errorKind === 'permission'
      ? 'Verification Permission Error'
      : errorKind === 'quota'
        ? 'Verification Quota Temporarily Reached'
        : errorKind === 'network'
          ? 'Unable to Reach Verification Service'
          : errorKind === 'invalid'
            ? 'Invalid Verification Link'
            : errorStatus === 404
              ? 'Booking Not Found'
              : 'Unable to Verify Booking';

  return (
    <div
      data-testid="booking-verification-page"
      className="flex min-h-screen w-full flex-col bg-[#080b12] text-slate-100"
    >
      {/* Top Verification Bar */}
      <header className="border-b border-white/10 bg-[#0b101b]/95 px-4 py-3 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToApp}
            data-testid="verification-back-btn"
            className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-[#111827] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/40 hover:text-cyan-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to CineVerse 3D</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-200">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>Official Booking Verification</span>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-8">
        {isLoading ? (
          <div
            data-testid="verification-loading"
            className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#0e1422] px-6 py-16 text-center"
          >
            <Loader2 className="h-9 w-9 animate-spin text-cyan-300" aria-hidden="true" />
            <h1 className="mt-4 font-display text-lg font-bold text-white">
              Retrieving Booking {bookingCode ? `${bookingCode}` : ''}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Verifying reservation status and seat assignment…
            </p>
          </div>
        ) : error || !ticket ? (
          <div
            data-testid="verification-error"
            className="rounded-2xl border border-rose-500/35 bg-[#120c14] p-8 text-center"
          >
            <AlertTriangle
              className={`mx-auto h-10 w-10 ${
                errorKind === 'network' || errorKind === 'quota'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
              aria-hidden="true"
            />
            <h1
              data-testid="verification-error-headline"
              className="mt-4 font-display text-2xl font-bold text-white"
            >
              {errorHeadline}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-300">
              {error || `No confirmed booking matched "${bookingCode ?? rawPathSegment ?? ''}".`}
            </p>
            {(bookingCode || rawPathSegment) && (
              <p className="mt-3 font-mono text-xs text-rose-300">
                Reference: {bookingCode ?? rawPathSegment}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {bookingCode && (
                <button
                  type="button"
                  onClick={() => void loadBooking(true)}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161c2c] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/10 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Try Again</span>
                </button>
              )}
              <button
                type="button"
                onClick={onBackToApp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open CineVerse 3D</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {isCancelled ? (
                  <XCircle className="h-8 w-8 shrink-0 text-rose-400" aria-hidden="true" />
                ) : (
                  <CheckCircle2
                    className={`h-8 w-8 shrink-0 ${isCheckedIn ? 'text-amber-300' : 'text-emerald-400'}`}
                    aria-hidden="true"
                  />
                )}
                <div>
                  <h1
                    data-testid="verified-headline"
                    className="font-display text-2xl font-bold text-white"
                  >
                    {isCancelled
                      ? 'Booking Cancelled'
                      : isCheckedIn
                        ? 'Valid Ticket · Checked In'
                        : 'Valid Ticket'}
                  </h1>
                  <p className="text-sm text-slate-400">
                    {isCancelled
                      ? `Seats released · Refund ${formatCurrency(ticket.refundAmount ?? 0)}`
                      : isCheckedIn && ticket.checkedInAt
                        ? `Scanned at multiplex gate · ${formatScanTime(ticket.checkedInAt)}`
                        : 'Confirmed CineVerse 3D reservation verified from persistent database'}
                  </p>
                </div>
              </div>

              <span
                data-testid="verified-status-badge"
                className={`rounded-md border px-3 py-1 font-mono text-xs font-bold tracking-wider ${
                  isCancelled
                    ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                    : isCheckedIn
                      ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                      : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {statusBadgeText}
              </span>
            </div>

            {/* Main Verified Ticket Card */}
            <article
              data-testid="verified-ticket-card"
              className="overflow-hidden rounded-2xl border border-white/15 bg-[#0e1422] shadow-2xl print:border-slate-300 print:bg-white print:text-slate-950 print:shadow-none"
            >
              <div className="border-b border-dashed border-white/20 bg-gradient-to-r from-cyan-500/15 via-[#0e1422] to-amber-500/12 p-6 print:border-slate-300 print:bg-none">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold tracking-wider text-cyan-300 print:text-cyan-700">
                      CINEVERSE 3D · VERIFIED E-TICKET
                    </p>
                    <h2
                      data-testid="verified-movie-title"
                      className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-white print:text-slate-950"
                    >
                      <Film className="h-5 w-5 shrink-0 text-cyan-300 print:hidden" aria-hidden="true" />
                      <span>{ticket.movieTitle}</span>
                    </h2>
                    {movieMetaLine && (
                      <p className="mt-1 font-mono text-xs font-semibold text-cyan-300 print:text-cyan-800">
                        {movieMetaLine}
                      </p>
                    )}
                    <p
                      data-testid="verified-venue"
                      className="mt-1.5 flex items-center gap-1.5 text-sm text-amber-200/95 print:text-slate-700"
                    >
                      <MapPin className="h-4 w-4 shrink-0 text-amber-300 print:hidden" aria-hidden="true" />
                      <span>
                        {ticket.venueName}
                        {(() => {
                          const resolvedCity =
                            ticket.cityName || VENUES.find((v) => v.id === ticket.venueId)?.cityName || '';
                          return resolvedCity && !ticket.venueName.toLowerCase().includes(resolvedCity.toLowerCase())
                            ? `, ${resolvedCity}`
                            : '';
                        })()}
                        {ticket.audiNumber && !ticket.hallName.includes(ticket.audiNumber)
                          ? ` · ${ticket.audiNumber}`
                          : ''}
                        {` · ${ticket.hallName}`}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end sm:text-right">
                    <span className="text-xs text-slate-400 print:text-slate-500">
                      Booking Reference ID
                    </span>
                    <span
                      data-testid="verified-booking-code"
                      className="font-mono text-xl font-bold tracking-wide text-amber-300 tabular-nums print:text-slate-950"
                    >
                      {ticket.bookingCode}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 p-6 sm:grid-cols-12 sm:items-center">
                <div className="grid grid-cols-2 gap-4 sm:col-span-8">
                  <div>
                    <span className="flex items-center gap-1 text-xs text-slate-400 print:text-slate-500">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Movie Show Date
                    </span>
                    <span
                      data-testid="verified-date"
                      className="mt-0.5 block text-sm font-semibold text-white print:text-slate-950"
                    >
                      {ticket.dateLabel}
                    </span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1 text-xs text-slate-400 print:text-slate-500">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Showtime
                    </span>
                    <span
                      data-testid="verified-showtime"
                      className="mt-0.5 block font-mono text-sm font-semibold text-white tabular-nums print:text-slate-950"
                    >
                      {ticket.showtime}
                    </span>
                  </div>

                  <div>
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      Booking Date
                    </span>
                    <span
                      data-testid="verified-booking-date"
                      className="mt-0.5 block text-sm font-medium text-slate-200 tabular-nums print:text-slate-900"
                    >
                      {bookingDateDisplay}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      Confirmation Status
                    </span>
                    <span
                      data-testid="verified-confirmation-status"
                      className={`mt-0.5 block text-sm font-semibold ${
                        isCancelled
                          ? 'text-rose-300 print:text-rose-700'
                          : isCheckedIn
                            ? 'text-amber-300 print:text-amber-700'
                            : 'text-emerald-300 print:text-emerald-700'
                      }`}
                    >
                      {confirmationStatusLabel}
                    </span>
                  </div>

                  <div>
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      Ticket Category
                    </span>
                    <span
                      data-testid="verified-tier"
                      className="mt-0.5 block text-sm font-semibold text-amber-200 print:text-slate-900"
                    >
                      {seatCategories}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      Number of Tickets
                    </span>
                    <span
                      data-testid="verified-ticket-count"
                      className="mt-0.5 block font-mono text-sm font-semibold text-white tabular-nums print:text-slate-950"
                    >
                      {ticketCount} {ticketCount === 1 ? 'Ticket' : 'Tickets'}
                    </span>
                  </div>

                  <div>
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      City
                    </span>
                    <span
                      data-testid="verified-city"
                      className="mt-0.5 block text-sm font-semibold text-white print:text-slate-950"
                    >
                      {ticket.cityName ||
                        VENUES.find((v) => v.id === ticket.venueId)?.cityName ||
                        'India'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      Guest
                    </span>
                    <span className="mt-0.5 block text-sm font-medium text-slate-200 print:text-slate-900">
                      {ticket.guest.fullName ? (
                        <>
                          {ticket.guest.fullName}{' '}
                          {ticket.guest.phone && (
                            <span className="font-mono text-xs text-slate-400">
                              ({maskPhone(ticket.guest.phone)})
                            </span>
                          )}
                        </>
                      ) : (
                        'Verified Pass Holder'
                      )}
                    </span>
                  </div>

                  <div className="col-span-2">
                    <span className="block text-xs text-slate-400 print:text-slate-500">
                      Selected Seats ({ticket.seats.length})
                    </span>
                    <div
                      data-testid="verified-seats"
                      className="mt-1.5 flex flex-wrap gap-1.5"
                    >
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
                          Food &amp; Beverage Pre-Order
                        </span>
                        {ticket.pickupCode && (
                          <span className="rounded border border-amber-400/45 bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200 print:border-slate-400 print:bg-white print:text-slate-950">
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

                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-4 py-3 print:border-slate-300 print:bg-slate-50">
                    <div>
                      <span className="block text-[11px] text-slate-400 print:text-slate-500">
                        Payment Status
                      </span>
                      <span
                        data-testid="verified-payment-status"
                        className="text-xs font-semibold text-emerald-200 print:text-emerald-900"
                      >
                        {getPaymentLabel(ticket)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] text-slate-400 tabular-nums print:text-slate-600">
                        Fee {formatCurrency(ticket.summary.convenienceFee)} + GST{' '}
                        {formatCurrency(ticket.summary.gstAmount)}
                        {(ticket.summary.refundShieldFee ?? 0) > 0
                          ? ` + Shield ${formatCurrency(ticket.summary.refundShieldFee ?? 0)}`
                          : ''}
                        {ticket.summary.promoDiscount > 0
                          ? ` · Promo -${formatCurrency(ticket.summary.promoDiscount)}`
                          : ''}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-400 print:text-slate-500">
                        Total Amount
                      </span>
                      <span
                        data-testid="verified-total"
                        className="font-mono text-xl font-bold text-emerald-300 tabular-nums print:text-slate-950"
                      >
                        {formatCurrency(ticket.summary.total)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Scannable Verification QR */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white p-3 sm:col-span-4 print:border-slate-300">
                  <BookingQrCode
                    value={verificationUrl}
                    label={`Scannable QR code verifying booking ${ticket.bookingCode}`}
                    sizeClassName="h-40 w-40"
                    testId="verified-qr-svg"
                  />
                  <span className="mt-1 font-mono text-[11px] font-bold tracking-wider text-slate-900">
                    {ticket.bookingCode}
                  </span>
                  <span className="text-[10px] text-slate-600">Official Gate Pass QR</span>
                </div>
              </div>
            </article>

            {/* Verification URL & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d121d] px-4 py-3 print:hidden">
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Verification Link
                </span>
                <p
                  data-testid="verified-url-display"
                  className="truncate font-mono text-xs text-cyan-300"
                >
                  {verificationUrl}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  data-testid="verified-copy-link-btn"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/12 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
                >
                  {copiedUrl ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedUrl ? 'Copied' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void loadBooking(true)}
                  disabled={isRefreshing}
                  data-testid="verified-refresh-btn"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121826] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121826] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
