import { parseShowtimeMinutes, type MovieOption, type VenueTierBadge } from '../data/movies.ts';
import type { BookingSummary, ConfirmedTicket, GuestDetails } from './seating.ts';

export const CASHBACK_RATE = 0.05; // 5% CineVerse Cash cashback on completed bookings
export const CANCELLATION_CUTOFF_MINUTES = 30; // Must cancel at least 30 mins before showtime

export type WalletTransactionType = 'cashback' | 'refund' | 'debit';

export interface WalletTransaction {
  id: string;
  type: WalletTransactionType;
  amount: number; // positive INR magnitude
  balanceAfter: number;
  description: string;
  bookingCode?: string;
  createdAt: string;
}

export interface RefundBreakdown {
  ticketSubtotal: number;
  addonsSubtotal: number;
  promoDiscount: number;
  convenienceFeeRetained: number;
  gstRetained: number;
  refundShieldEnabled?: boolean;
  refundShieldFee?: number;
  totalPaid: number;
  refundableAmount: number;
}

export interface MovieReview {
  id: string;
  movieId: string;
  reviewerName: string;
  rating: number; // 1 to 5
  comment: string;
  isVerifiedBuyer: boolean;
  bookingCode?: string;
  createdAt: string;
}

export interface SplitBillBreakdown {
  peopleCount: number;
  totalAmount: number;
  baseShare: number;
  shares: { label: string; amount: number }[];
  ticketsPerPerson: number;
  addonsPerPerson: number;
  feesPerPerson: number;
}

export interface CancellationEligibility {
  eligible: boolean;
  reason: string | null;
  minutesUntilShow: number | null;
}

export interface WalletApplication {
  walletAvailable: number;
  walletApplied: number;
  remainingPayable: number;
  isFullyCovered: boolean;
}

export type GateScanResult =
  | {
      status: 'VALID_ENTRY';
      headline: 'VALID ENTRY';
      message: string;
      ticket: ConfirmedTicket;
      scannedAt: string;
    }
  | {
      status: 'ALREADY_SCANNED';
      headline: string;
      message: string;
      ticket: ConfirmedTicket;
      previousScanAt: string;
    }
  | {
      status: 'CANCELLED';
      headline: 'TICKET CANCELLED';
      message: string;
      ticket: ConfirmedTicket;
    }
  | {
      status: 'NOT_FOUND';
      headline: 'INVALID TICKET ID';
      message: string;
    };

export interface CustomMovieInput {
  title: string;
  language: string;
  format: string;
  rating: string;
  venueTier: VenueTierBadge | 'All Tiers';
  showtime: string;
  runtime?: string;
  genre?: string;
  synopsis?: string;
}

export interface ProgrammedMovieValidation {
  ok: boolean;
  errors: Record<string, string>;
}

/**
 * Computes the 5% CineVerse Cash cashback earned after completing a booking.
 */
export function calculateWalletCashback(summary: Pick<BookingSummary, 'total'>): number {
  const total = Math.max(0, Number(summary.total) || 0);
  if (total <= 0) return 0;
  return Math.max(1, Math.round(total * CASHBACK_RATE));
}

/**
 * Parses a local show date (YYYY-MM-DD) and showtime label (e.g., "06:30 PM")
 * into a local Date instance.
 */
export function getShowDateTime(dateId: string, showtime: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateId.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const totalMinutes = parseShowtimeMinutes(showtime);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return new Date(year, month, day, hours, minutes, 0, 0);
}

/**
 * Checks whether an existing ticket can be self-cancelled with a refund.
 * Rejects cancelled tickets, already checked-in tickets, past shows,
 * and shows starting within the cutoff window (30 minutes).
 */
export function checkCancellationEligibility(
  ticket: Pick<ConfirmedTicket, 'dateId' | 'showtime' | 'status' | 'checkedInAt'>,
  now: Date = new Date(),
  cutoffMinutes: number = CANCELLATION_CUTOFF_MINUTES,
): CancellationEligibility {
  if (ticket.status === 'cancelled') {
    return {
      eligible: false,
      reason: 'This booking has already been cancelled and refunded.',
      minutesUntilShow: null,
    };
  }
  if (ticket.checkedInAt) {
    return {
      eligible: false,
      reason: 'This ticket has already been scanned at the cinema gate and cannot be cancelled.',
      minutesUntilShow: null,
    };
  }
  const showDt = getShowDateTime(ticket.dateId, ticket.showtime);
  if (!showDt) {
    return {
      eligible: false,
      reason: 'Showtime information is invalid for cancellation.',
      minutesUntilShow: null,
    };
  }
  const minutesUntilShow = Math.floor((showDt.getTime() - now.getTime()) / 60_000);
  if (minutesUntilShow < 0) {
    return {
      eligible: false,
      reason: 'This show has already started or ended.',
      minutesUntilShow,
    };
  }
  if (minutesUntilShow < cutoffMinutes) {
    return {
      eligible: false,
      reason: `Cancellation closes ${cutoffMinutes} minutes before showtime (${minutesUntilShow} min left).`,
      minutesUntilShow,
    };
  }
  return {
    eligible: true,
    reason: null,
    minutesUntilShow,
  };
}

/**
 * Computes the cancellation refund breakdown:
 * retains the platform convenience fee + GST on fee while refunding the
 * ticket + F&B subtotal (net of any promo discount, capped at total paid).
 */
export function calculateRefundBreakdown(
  summary: Pick<
    BookingSummary,
    | 'ticketSubtotal'
    | 'addonsSubtotal'
    | 'promoDiscount'
    | 'convenienceFee'
    | 'gstAmount'
    | 'refundShieldEnabled'
    | 'refundShieldFee'
    | 'total'
  >,
): RefundBreakdown {
  const ticketSubtotal = Math.max(0, Math.round(summary.ticketSubtotal || 0));
  const addonsSubtotal = Math.max(0, Math.round(summary.addonsSubtotal || 0));
  const promoDiscount = Math.max(0, Math.round(summary.promoDiscount || 0));
  const convenienceFeeRetained = Math.max(0, Math.round(summary.convenienceFee || 0));
  const gstRetained = Math.max(0, Math.round(summary.gstAmount || 0));
  const refundShieldEnabled = Boolean(summary.refundShieldEnabled);
  const refundShieldFee = Math.max(0, Math.round(summary.refundShieldFee || 0));
  const totalPaid = Math.max(0, Math.round(summary.total || 0));

  if (refundShieldEnabled) {
    return {
      ticketSubtotal,
      addonsSubtotal,
      promoDiscount,
      convenienceFeeRetained: 0,
      gstRetained: 0,
      refundShieldEnabled: true,
      refundShieldFee,
      totalPaid,
      refundableAmount: totalPaid,
    };
  }

  const subtotalAfterPromo = Math.max(0, ticketSubtotal + addonsSubtotal - promoDiscount);
  const feeDeductedTotal = Math.max(0, totalPaid - convenienceFeeRetained - gstRetained);
  const refundableAmount = Math.min(subtotalAfterPromo, feeDeductedTotal, totalPaid);

  return {
    ticketSubtotal,
    addonsSubtotal,
    promoDiscount,
    convenienceFeeRetained,
    gstRetained,
    refundShieldEnabled: false,
    refundShieldFee: 0,
    totalPaid,
    refundableAmount,
  };
}

/**
 * Computes how much CineVerse Cash Wallet balance applies toward an order total
 * and the remaining balance payable via UPI / Card / NetBanking.
 */
export function computeWalletApplication(
  totalPayable: number,
  walletBalance: number,
  useWallet: boolean,
  requestedAmount?: number,
): WalletApplication {
  const safeTotal = Math.max(0, Math.round(totalPayable || 0));
  const safeBalance = Math.max(0, Math.round(walletBalance || 0));
  if (!useWallet || safeBalance === 0 || safeTotal === 0) {
    return {
      walletAvailable: safeBalance,
      walletApplied: 0,
      remainingPayable: safeTotal,
      isFullyCovered: false,
    };
  }
  const maxApplicable = Math.min(safeTotal, safeBalance);
  const target =
    typeof requestedAmount === 'number' && Number.isFinite(requestedAmount)
      ? Math.round(requestedAmount)
      : maxApplicable;
  const walletApplied = Math.max(0, Math.min(maxApplicable, target));
  const remainingPayable = Math.max(0, safeTotal - walletApplied);
  return {
    walletAvailable: safeBalance,
    walletApplied,
    remainingPayable,
    isFullyCovered: remainingPayable === 0 && walletApplied > 0,
  };
}

/**
 * Formats an ISO timestamp for readable gate scanner & pass alerts.
 */
export function formatScanTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Evaluates a cinema gate QR scan against a booking record (pure logic).
 */
export function evaluateGateScan(
  ticket: ConfirmedTicket | null | undefined,
  bookingCode: string,
  nowIso: string = new Date().toISOString(),
): GateScanResult {
  const cleaned = bookingCode.trim().toUpperCase();
  if (!ticket) {
    return {
      status: 'NOT_FOUND',
      headline: 'INVALID TICKET ID',
      message: `No booking found for "${cleaned || 'empty code'}". Check the QR code or Booking ID.`,
    };
  }
  if (ticket.status === 'cancelled') {
    return {
      status: 'CANCELLED',
      headline: 'TICKET CANCELLED',
      message: `Booking ${ticket.bookingCode} was cancelled and seats were released. Deny gate entry.`,
      ticket,
    };
  }
  if (ticket.checkedInAt) {
    const formattedTime = formatScanTime(ticket.checkedInAt);
    return {
      status: 'ALREADY_SCANNED',
      headline: `ALREADY SCANNED AT ${formattedTime}`,
      message: `Duplicate entry blocked. ${ticket.bookingCode} was already checked in at ${formattedTime}.`,
      ticket,
      previousScanAt: ticket.checkedInAt,
    };
  }
  return {
    status: 'VALID_ENTRY',
    headline: 'VALID ENTRY',
    message: `Entry approved for ${ticket.guest.fullName}. Admit ${ticket.seats.length} ${ticket.seats.length === 1 ? 'guest' : 'guests'}.`,
    ticket,
    scannedAt: nowIso,
  };
}

/**
 * Validates partner-programmed movie / special screening inputs.
 */
export function validateProgrammedMovie(input: CustomMovieInput): ProgrammedMovieValidation {
  const errors: Record<string, string> = {};
  if (!input.title || input.title.trim().length < 2) {
    errors.title = 'Enter a movie title (at least 2 characters).';
  }
  if (!input.language || input.language.trim().length < 2) {
    errors.language = 'Select a primary language.';
  }
  if (!input.format || input.format.trim().length < 2) {
    errors.format = 'Select a screening format.';
  }
  if (!['U', 'UA 13+', 'UA 16+', 'A'].includes(input.rating)) {
    errors.rating = 'Select a valid censor rating (U, UA 13+, UA 16+, or A).';
  }
  if (!input.showtime || !/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(input.showtime.trim())) {
    errors.showtime = 'Select a valid showtime slot.';
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Builds a deterministic slug ID and full MovieOption from a validated partner form.
 */
export function buildProgrammedMovieOption(
  input: CustomMovieInput,
  uniqueSuffix: string = String(Date.now()).slice(-4),
): MovieOption {
  const cleanTitle = input.title.trim().slice(0, 80);
  const cleanFormat = input.format.trim().slice(0, 24);
  const slug = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const id = `custom-${slug || 'screening'}-${uniqueSuffix}`;
  const accents: [string, string][] = [
    ['#06b6d4', '#8b5cf6'],
    ['#f59e0b', '#f43f5e'],
    ['#10b981', '#0ea5e9'],
    ['#ec4899', '#f59e0b'],
  ];
  const palette = accents[slug.length % accents.length];

  return {
    id,
    title: `${cleanTitle} — ${cleanFormat}`,
    subtitle: cleanTitle,
    format: cleanFormat,
    rating: input.rating,
    runtime: (input.runtime || '2h 15m').trim().slice(0, 16),
    genre: (input.genre || 'Special Screening').trim().slice(0, 40),
    origin:
      input.venueTier && input.venueTier !== 'All Tiers'
        ? `Partner Screening · ${input.venueTier}`
        : 'Partner Special Screening',
    releaseDate: 'Special Screening',
    releaseYear: new Date().getFullYear(),
    cast: ['Special Event Cast'],
    trailerDuration: '1:45',
    trailerBeats: [
      `Exclusive ${cleanFormat} presentation programmed live by theater operations.`,
      `Available in ${input.language.trim()} with priority showtime seating.`,
      'Book directly in 3D auditorium view with instant digital pass delivery.',
    ],
    languages: [input.language.trim()],
    director: 'CineVerse Partner Programming',
    tagline: `EXCLUSIVE ${cleanFormat.toUpperCase()} SPECIAL SCREENING`,
    synopsis: (
      input.synopsis?.trim() ||
      `Partner-programmed ${cleanFormat} screening in ${input.language.trim()} featuring reserved 3D seat selection and instant gate check-in.`
    ).slice(0, 240),
    accentHex: palette[0],
    secondaryHex: palette[1],
    posterCode: 'custom',
    isPartnerProgrammed: true,
    preferredShowtime: input.showtime.trim(),
    venueTierLabel: input.venueTier,
  };
}

/**
 * Generates a readable, collision-resistant one-time ticket transfer code.
 */
export function generateTransferCode(randomHex: string): string {
  const token = randomHex.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
  return `TR-${token.slice(0, 4)}-${token.slice(4, 8)}`;
}

/**
 * Validates the recipient details when claiming a transferred ticket.
 */
export function validateTransferClaimRecipient(guest: GuestDetails): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!guest.fullName || guest.fullName.trim().length < 2) {
    errors.fullName = 'Enter the recipient’s full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((guest.email || '').trim())) {
    errors.email = 'Enter a valid recipient email address.';
  }
  if ((guest.phone || '').replace(/\D/g, '').length < 10) {
    errors.phone = 'Enter a valid 10-digit recipient mobile number.';
  }
  return errors;
}

/**
 * Computes an exact rupee-reconciled per-person split bill across 2..8 friends.
 * Any remainder from rounding is assigned +₹1 to the earliest shares so the sum matches total paid.
 */
export function calculateSplitBill(
  summary: Pick<
    BookingSummary,
    'ticketSubtotal' | 'addonsSubtotal' | 'convenienceFee' | 'gstAmount' | 'refundShieldFee' | 'total'
  >,
  requestedPeople: number,
): SplitBillBreakdown {
  const peopleCount = Math.max(2, Math.min(8, Math.round(requestedPeople || 2)));
  const totalAmount = Math.max(0, Math.round(summary.total || 0));
  const baseShare = Math.floor(totalAmount / peopleCount);
  const remainder = totalAmount - baseShare * peopleCount;

  const shares = Array.from({ length: peopleCount }, (_, idx) => ({
    label: idx === 0 ? 'You' : `Friend ${idx}`,
    amount: baseShare + (idx < remainder ? 1 : 0),
  }));

  return {
    peopleCount,
    totalAmount,
    baseShare,
    shares,
    ticketsPerPerson: Math.round((summary.ticketSubtotal || 0) / peopleCount),
    addonsPerPerson: Math.round((summary.addonsSubtotal || 0) / peopleCount),
    feesPerPerson: Math.round(
      ((summary.convenienceFee || 0) + (summary.gstAmount || 0) + (summary.refundShieldFee || 0)) /
        peopleCount,
    ),
  };
}

/**
 * Builds a clean WhatsApp invite message containing the itemized per-person ₹ split.
 */
export function buildWhatsappSplitMessage(
  ticket: Pick<
    ConfirmedTicket,
    'bookingCode' | 'movieTitle' | 'venueName' | 'dateLabel' | 'showtime' | 'seats' | 'summary'
  >,
  split: SplitBillBreakdown,
): string {
  const perPersonRange =
    split.shares[0]?.amount === split.shares[split.shares.length - 1]?.amount
      ? `₹${split.shares[0].amount.toLocaleString('en-IN')}`
      : `₹${split.baseShare.toLocaleString('en-IN')}–₹${(split.baseShare + 1).toLocaleString('en-IN')}`;

  return [
    `🎬 CineVerse 3D Movie Plan — Split Bill (${split.peopleCount} ways)`,
    `Movie: ${ticket.movieTitle}`,
    `Venue: ${ticket.venueName}`,
    `Show: ${ticket.dateLabel} · ${ticket.showtime}`,
    `Seats: ${ticket.seats.map((s) => s.id).join(', ')}`,
    `Breakdown: Tickets ₹${Math.round(ticket.summary.ticketSubtotal).toLocaleString('en-IN')} + F&B ₹${Math.round(ticket.summary.addonsSubtotal).toLocaleString('en-IN')} + Fee/Tax ₹${Math.round((ticket.summary.convenienceFee || 0) + (ticket.summary.gstAmount || 0) + (ticket.summary.refundShieldFee || 0)).toLocaleString('en-IN')}${ticket.summary.promoDiscount > 0 ? ` - Offer ₹${Math.round(ticket.summary.promoDiscount).toLocaleString('en-IN')}` : ''}`,
    `Total Paid: ₹${split.totalAmount.toLocaleString('en-IN')}`,
    `Your Share: ${perPersonRange} per person`,
    `Ref: ${ticket.bookingCode}`,
  ].join('\n');
}

/**
 * Validates a user-submitted movie rating and review comment.
 */
export function validateMovieReviewInput(input: {
  reviewerName: string;
  rating: number;
  comment: string;
}): { ok: boolean; error: string | null } {
  const name = (input.reviewerName || '').trim();
  const comment = (input.comment || '').trim();
  const rating = Math.round(Number(input.rating));
  if (name.length < 2) {
    return { ok: false, error: 'Enter your name (at least 2 characters).' };
  }
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: 'Choose a star rating from 1 to 5.' };
  }
  if (comment.length < 5) {
    return { ok: false, error: 'Write at least a short review (5+ characters).' };
  }
  if (comment.length > 300) {
    return { ok: false, error: 'Keep your review under 300 characters.' };
  }
  return { ok: true, error: null };
}

/**
 * Computes average rating summary for a list of reviews.
 */
export function calculateReviewSummary(reviews: MovieReview[]): {
  count: number;
  averageRating: number;
  verifiedCount: number;
} {
  if (!reviews || reviews.length === 0) {
    return { count: 0, averageRating: 0, verifiedCount: 0 };
  }
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  const verifiedCount = reviews.filter((r) => r.isVerifiedBuyer).length;
  return {
    count: reviews.length,
    averageRating: Number((sum / reviews.length).toFixed(1)),
    verifiedCount,
  };
}
