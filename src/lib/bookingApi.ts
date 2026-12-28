import type { User } from 'firebase/auth';
import type { MovieOption } from '../data/movies';
import type { ReclineMode } from '../utils/cameraPresets';
import type { ConciergeResponse } from '../utils/concierge';
import type {
  CustomMovieInput,
  GateScanResult,
  MovieReview,
  RefundBreakdown,
  WalletTransaction,
} from '../utils/operations';
import {
  getShowtimeKey,
  type BookingSummary,
  type ConfirmedTicket,
  type GuestDetails,
} from '../utils/seating';
import {
  resolveVerificationFailure,
  type VerificationErrorKind,
} from '../utils/verification';
import {
  CloudSeatConflictError,
  fetchCloudBookingsForUser,
  fetchCloudShowtimeBookedSeats,
  fetchTicketPassFromFirestore,
  saveTicketPassToFirestore,
  syncBookingToFirestore,
  syncCancellationToFirestore,
} from './firebase';

const STORAGE_BOOKED_KEY = 'cineverse3d_booked_seats_in_v1';
const STORAGE_TICKETS_KEY = 'cineverse3d_booking_history_v1';
const STORAGE_WALLET_KEY = 'cineverse3d_wallet_v1';
const STORAGE_MOVIES_KEY = 'cineverse3d_custom_movies_v1';
const STORAGE_REVIEWS_KEY = 'cineverse3d_reviews_v1';
const STORAGE_WATCHLIST_KEY = 'cineverse3d_watchlist_v1';

export const SOFT_HOLD_DURATION_MS = 7 * 60 * 1000; // 7 minutes

export interface PersistedBookingState {
  bookedByShowtime: Record<string, string[]>;
  heldByShowtime?: Record<string, string[]>;
  bookings: ConfirmedTicket[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  customMovies: MovieOption[];
  reviewsByMovie?: Record<string, MovieReview[]>;
  watchlistMovieIds?: string[];
  dbDriver?: 'sqlite' | 'postgres' | 'firestore';
  holdDurationSeconds?: number;
  paymentProvider?: string;
  paymentMode?: 'live' | 'sandbox';
  paymentProviderLabel?: string;
}

export interface SeatHoldSession {
  holdId: string;
  showtimeKey: string;
  seatIds: string[];
  expiresAt: number;
  durationSeconds?: number;
}

export interface CreateBookingInput {
  venueId: string;
  venueName: string;
  cityName?: string;
  audiNumber?: string;
  hallName: string;
  movieId: string;
  movieTitle: string;
  dateId: string;
  dateLabel: string;
  showtime: string;
  seatIds: string[];
  reclineMode: ReclineMode;
  addonQuantities: Record<string, number>;
  promoCode?: string | null;
  refundShieldEnabled?: boolean;
  useWallet?: boolean;
  walletAmountRequested?: number;
  holdId?: string | null;
  idempotencyKey?: string | null;
  guest: GuestDetails;
  paymentMethod: string;
  paymentDetailsLabel?: string;
}

export interface PaymentOrderResponse {
  orderId: string;
  provider: string;
  mode: 'live' | 'sandbox';
  displayName: string;
  keyId?: string;
  currency: 'INR';
  amountInr: number;
  amountPaise: number;
  walletApplied?: number;
  walletOnly?: boolean;
  totalOrderInr?: number;
  expiresAt: number;
  orderToken: string;
  upiIntentUri?: string;
  upiQrData?: string;
  summary: BookingSummary;
  promoApplied: string | null;
  holdId: string;
  holdExpiresAt: number;
  holdDurationSeconds?: number;
  sandboxPaymentId?: string;
  sandboxSignature?: string;
  idempotentReplay?: boolean;
}

export class SeatConflictError extends Error {
  conflictedSeats: string[];

  constructor(message: string, conflictedSeats: string[]) {
    super(message);
    this.name = 'SeatConflictError';
    this.conflictedSeats = conflictedSeats;
  }
}

function generateIdempotencyKey(prefix: string): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function upsertTicketList(list: ConfirmedTicket[], ticket: ConfirmedTicket): ConfirmedTicket[] {
  const idx = list.findIndex((t) => t.bookingCode === ticket.bookingCode);
  if (idx === -1) return [ticket, ...list].slice(0, 200);
  return list.map((t, i) => (i === idx ? ticket : t));
}

export function loadLocalState(): PersistedBookingState {
  let bookedByShowtime: Record<string, string[]> = {};
  let bookings: ConfirmedTicket[] = [];
  let walletBalance = 0;
  let walletTransactions: WalletTransaction[] = [];
  let customMovies: MovieOption[] = [];
  let reviewsByMovie: Record<string, MovieReview[]> = {};
  let watchlistMovieIds: string[] = [];
  try {
    const rawBooked = localStorage.getItem(STORAGE_BOOKED_KEY);
    if (rawBooked) {
      const parsed = JSON.parse(rawBooked);
      if (parsed && typeof parsed === 'object') bookedByShowtime = parsed;
    }
    const rawTickets = localStorage.getItem(STORAGE_TICKETS_KEY);
    if (rawTickets) {
      const parsed = JSON.parse(rawTickets);
      if (Array.isArray(parsed)) bookings = parsed;
    }
    const rawWallet = localStorage.getItem(STORAGE_WALLET_KEY);
    if (rawWallet) {
      const parsed = JSON.parse(rawWallet) as {
        balance?: number;
        transactions?: WalletTransaction[];
      };
      if (typeof parsed.balance === 'number') walletBalance = Math.max(0, parsed.balance);
      if (Array.isArray(parsed.transactions)) walletTransactions = parsed.transactions;
    }
    const rawMovies = localStorage.getItem(STORAGE_MOVIES_KEY);
    if (rawMovies) {
      const parsed = JSON.parse(rawMovies);
      if (Array.isArray(parsed)) customMovies = parsed;
    }
    const rawReviews = localStorage.getItem(STORAGE_REVIEWS_KEY);
    if (rawReviews) {
      const parsed = JSON.parse(rawReviews);
      if (parsed && typeof parsed === 'object') reviewsByMovie = parsed;
    }
    const rawWatchlist = localStorage.getItem(STORAGE_WATCHLIST_KEY);
    if (rawWatchlist) {
      const parsed = JSON.parse(rawWatchlist);
      if (Array.isArray(parsed)) watchlistMovieIds = parsed;
    }
  } catch {
    // Ignore malformed local storage
  }
  return {
    bookedByShowtime,
    bookings,
    walletBalance,
    walletTransactions,
    customMovies,
    reviewsByMovie,
    watchlistMovieIds,
  };
}

export function saveLocalState(state: PersistedBookingState): void {
  try {
    localStorage.setItem(STORAGE_BOOKED_KEY, JSON.stringify(state.bookedByShowtime));
    localStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify(state.bookings.slice(0, 100)));
    localStorage.setItem(
      STORAGE_WALLET_KEY,
      JSON.stringify({
        balance: state.walletBalance,
        transactions: state.walletTransactions.slice(0, 100),
      }),
    );
    localStorage.setItem(STORAGE_MOVIES_KEY, JSON.stringify(state.customMovies.slice(0, 30)));
    if (state.reviewsByMovie) {
      localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(state.reviewsByMovie));
    }
    if (state.watchlistMovieIds) {
      localStorage.setItem(STORAGE_WATCHLIST_KEY, JSON.stringify(state.watchlistMovieIds));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export async function loadInitialBookingState(): Promise<PersistedBookingState> {
  const local = loadLocalState();
  try {
    const [stateRes, walletRes] = await Promise.all([
      fetch('/api/state', { headers: { Accept: 'application/json' } }),
      fetch('/api/wallet', { headers: { Accept: 'application/json' } }).catch(() => null),
    ]);
    if (!stateRes.ok) return local;

    // `/api/state` is strictly occupancy-only (zero guest PII or bookings dump)
    const data = (await stateRes.json()) as Partial<PersistedBookingState>;
    let walletBalance = local.walletBalance;
    let walletTransactions = local.walletTransactions;
    if (walletRes && walletRes.ok) {
      const walletData = (await walletRes.json()) as {
        walletBalance?: number;
        walletTransactions?: WalletTransaction[];
      };
      if (typeof walletData.walletBalance === 'number') walletBalance = walletData.walletBalance;
      if (Array.isArray(walletData.walletTransactions)) {
        walletTransactions = walletData.walletTransactions;
      }
    }

    const next: PersistedBookingState = {
      bookedByShowtime: data.bookedByShowtime ?? {},
      heldByShowtime: data.heldByShowtime ?? {},
      bookings: local.bookings,
      walletBalance,
      walletTransactions,
      customMovies: Array.isArray(data.customMovies) ? data.customMovies : [],
      reviewsByMovie: data.reviewsByMovie ?? {},
      watchlistMovieIds: Array.isArray(data.watchlistMovieIds) ? data.watchlistMovieIds : [],
      dbDriver: data.dbDriver,
      holdDurationSeconds: data.holdDurationSeconds,
      paymentProvider: data.paymentProvider,
      paymentMode: data.paymentMode,
      paymentProviderLabel: data.paymentProviderLabel,
    };
    saveLocalState(next);
    return next;
  } catch {
    return local;
  }
}

export type FetchBookingResult =
  | { ok: true; ticket: ConfirmedTicket }
  | { ok: false; status: number; kind: VerificationErrorKind; error: string };

export async function fetchBookingByCode(bookingCode: string): Promise<FetchBookingResult> {
  const normalized = bookingCode.trim().toUpperCase();
  if (!normalized || !/^[A-Z0-9-]{4,32}$/.test(normalized)) {
    return {
      ok: false,
      status: 400,
      kind: 'invalid',
      error: 'Invalid booking reference format. Expected a code like CV3D-XXXXXX.',
    };
  }

  // Query persistent cross-device Cloud Firestore AND live server DB in parallel
  // (never relies exclusively on localStorage/sessionStorage).
  const [serverOutcome, cloudOutcome] = await Promise.allSettled([
    fetch(`/api/bookings/${encodeURIComponent(normalized)}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    }).then(async (res) => {
      const body = (await res.json().catch(() => ({}))) as {
        ticket?: ConfirmedTicket;
        error?: string;
      };
      return { ok: res.ok && Boolean(body.ticket), status: res.status, body };
    }),
    fetchTicketPassFromFirestore(normalized),
  ]);

  const serverTicket =
    serverOutcome.status === 'fulfilled' && serverOutcome.value.ok
      ? (serverOutcome.value.body.ticket ?? null)
      : null;
  const cloudTicket = cloudOutcome.status === 'fulfilled' ? cloudOutcome.value : null;

  if (serverTicket) {
    // Prefer real-time server record (contains live gate check-in / cancellation state),
    // and respect cancellation recorded in cloud if server wasn't synced.
    const merged: ConfirmedTicket =
      cloudTicket && cloudTicket.status === 'cancelled' && serverTicket.status !== 'cancelled'
        ? { ...serverTicket, status: 'cancelled', syncedToCloud: true }
        : { ...serverTicket, syncedToCloud: Boolean(serverTicket.syncedToCloud || cloudTicket) };
    return { ok: true, ticket: merged };
  }

  if (cloudTicket) {
    return { ok: true, ticket: cloudTicket };
  }

  const resolved = resolveVerificationFailure({
    bookingCode: normalized,
    serverStatus: serverOutcome.status === 'fulfilled' ? serverOutcome.value.status : 0,
    serverError:
      serverOutcome.status === 'fulfilled' ? serverOutcome.value.body.error : undefined,
    serverRejected: serverOutcome.status === 'rejected',
    cloudRejected: cloudOutcome.status === 'rejected',
    cloudReason: cloudOutcome.status === 'rejected' ? cloudOutcome.reason : undefined,
  });

  return {
    ok: false,
    status: resolved.status,
    kind: resolved.kind,
    error: resolved.error,
  };
}

export async function syncUserBookingsFromCloud(
  uid: string,
  currentState: PersistedBookingState,
): Promise<PersistedBookingState> {
  const cloudBookings = await fetchCloudBookingsForUser(uid);
  if (cloudBookings.length === 0) return currentState;

  const byCode = new Map(currentState.bookings.map((t) => [t.bookingCode, t]));
  const mergedBooked: Record<string, string[]> = { ...currentState.bookedByShowtime };
  for (const ticket of cloudBookings) {
    const existing = byCode.get(ticket.bookingCode);
    if (!existing) {
      byCode.set(ticket.bookingCode, ticket);
      if (ticket.status !== 'cancelled') {
        const currentIds = mergedBooked[ticket.showtimeKey] ?? [];
        mergedBooked[ticket.showtimeKey] = Array.from(
          new Set([...currentIds, ...ticket.seats.map((s) => s.id)]),
        );
      }
    } else if (!existing.syncedToCloud) {
      byCode.set(ticket.bookingCode, { ...existing, syncedToCloud: true });
    }
  }
  const nextState: PersistedBookingState = {
    ...currentState,
    bookedByShowtime: mergedBooked,
    bookings: Array.from(byCode.values()).sort(
      (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
    ),
  };
  saveLocalState(nextState);
  return nextState;
}

export async function refreshShowtimeFromCloud(showtimeKey: string): Promise<string[]> {
  try {
    return await fetchCloudShowtimeBookedSeats(showtimeKey);
  } catch {
    return [];
  }
}

export async function acquireSeatHold(params: {
  venueId: string;
  movieId: string;
  dateId: string;
  showtime: string;
  seatIds: string[];
  holdId?: string | null;
}): Promise<SeatHoldSession> {
  const showtimeKey = getShowtimeKey(
    params.venueId,
    params.movieId,
    params.dateId,
    params.showtime,
  );
  try {
    const res = await fetch('/api/holds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.status === 409) {
      const data = (await res.json()) as { error?: string; conflictedSeats?: string[] };
      throw new SeatConflictError(
        data.error || 'Selected seats are temporarily held or booked.',
        data.conflictedSeats ?? [],
      );
    }
    if (!res.ok) {
      throw new Error('Unable to acquire seat hold.');
    }
    return (await res.json()) as SeatHoldSession;
  } catch (err) {
    if (err instanceof SeatConflictError) throw err;
    return {
      holdId: params.holdId || `local_${Date.now()}`,
      showtimeKey,
      seatIds: params.seatIds,
      expiresAt: Date.now() + SOFT_HOLD_DURATION_MS,
      durationSeconds: Math.round(SOFT_HOLD_DURATION_MS / 1000),
    };
  }
}

export async function releaseSeatHold(holdId: string | null | undefined): Promise<void> {
  if (!holdId || holdId.startsWith('local_')) return;
  try {
    await fetch(`/api/holds/${encodeURIComponent(holdId)}`, { method: 'DELETE' });
  } catch {
    // Hold will auto-expire on server TTL
  }
}

export async function preparePaymentOrder(
  input: CreateBookingInput,
): Promise<{ order: PaymentOrderResponse; cloudExtra: string[] }> {
  const showtimeKey = getShowtimeKey(
    input.venueId,
    input.movieId,
    input.dateId,
    input.showtime,
  );

  let cloudExtra: string[] = [];
  try {
    cloudExtra = await fetchCloudShowtimeBookedSeats(showtimeKey);
  } catch {
    cloudExtra = [];
  }

  const idempotencyKey = input.idempotencyKey || generateIdempotencyKey('ord');
  const orderRes = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      ...input,
      idempotencyKey,
      cloudBookedSeatIds: cloudExtra,
    }),
  });

  if (orderRes.status === 409) {
    const conflictData = (await orderRes.json()) as {
      error?: string;
      conflictedSeats?: string[];
    };
    throw new SeatConflictError(
      conflictData.error || 'One or more selected seats were just taken.',
      conflictData.conflictedSeats ?? [],
    );
  }

  if (!orderRes.ok) {
    const errBody = (await orderRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Unable to create server-signed payment order.');
  }

  const order = (await orderRes.json()) as PaymentOrderResponse;
  return { order, cloudExtra };
}

export async function verifyAndCommitPayment(params: {
  order: PaymentOrderResponse;
  paymentId: string;
  signature: string;
  cloudExtra: string[];
  firebaseUser: User | null;
  currentCustomMovies?: MovieOption[];
  idempotencyKey?: string;
}): Promise<{
  ticket: ConfirmedTicket;
  bookedByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  storageMode: 'server-and-cloud' | 'server';
  idempotentReplay?: boolean;
}> {
  const idempotencyKey = params.idempotencyKey || `verify:${params.order.orderId}`;
  const verifyRes = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      orderId: params.order.orderId,
      orderToken: params.order.orderToken,
      paymentId: params.paymentId,
      transactionRef: params.paymentId,
      signature: params.signature,
      cloudBookedSeatIds: params.cloudExtra,
    }),
  });

  if (verifyRes.status === 409) {
    const conflictData = (await verifyRes.json()) as {
      error?: string;
      conflictedSeats?: string[];
    };
    throw new SeatConflictError(
      conflictData.error || 'Seats were booked while completing payment.',
      conflictData.conflictedSeats ?? [],
    );
  }

  if (!verifyRes.ok) {
    const errBody = (await verifyRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Payment verification failed. Please retry.');
  }

  const verified = (await verifyRes.json()) as {
    ticket: ConfirmedTicket;
    bookedByShowtime: Record<string, string[]>;
    walletBalance: number;
    walletTransactions: WalletTransaction[];
    idempotentReplay?: boolean;
  };

  let serverTicket = verified.ticket;
  const local = loadLocalState();
  let updatedBookings = upsertTicketList(local.bookings, serverTicket);
  let storageMode: 'server-and-cloud' | 'server' = 'server';

  // Persist EVERY confirmed booking (signed-in AND guest) to cross-device Cloud Firestore
  // BEFORE returning the ticket & generating its scannable QR code.
  if (serverTicket) {
    if (params.firebaseUser && params.firebaseUser.emailVerified && !verified.idempotentReplay) {
      try {
        await syncBookingToFirestore(serverTicket, params.firebaseUser);
        serverTicket = { ...serverTicket, syncedToCloud: true };
        updatedBookings = upsertTicketList(updatedBookings, serverTicket);
        storageMode = 'server-and-cloud';
      } catch (err) {
        if (err instanceof CloudSeatConflictError) {
          throw new SeatConflictError(err.message, err.conflictedSeats);
        }
        // Fallback: ensure non-PII ticket_pass still persists for QR verification
        await saveTicketPassToFirestore(serverTicket, params.firebaseUser.uid);
        serverTicket = { ...serverTicket, syncedToCloud: true };
        updatedBookings = upsertTicketList(updatedBookings, serverTicket);
        storageMode = 'server-and-cloud';
      }
    } else {
      const ownerUid =
        params.firebaseUser && params.firebaseUser.emailVerified ? params.firebaseUser.uid : '';
      let saved = false;
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          await saveTicketPassToFirestore(serverTicket, ownerUid);
          saved = true;
          break;
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 300));
          }
        }
      }
      if (!saved) {
        console.error('Failed to persist ticket pass to Firestore:', lastErr);
        throw new Error(
          `Your booking ${serverTicket.bookingCode} could not be synced to the cloud verification database. Please check your connection and try again.`,
        );
      }
      serverTicket = { ...serverTicket, syncedToCloud: true };
      updatedBookings = upsertTicketList(updatedBookings, serverTicket);
      storageMode = 'server-and-cloud';
    }
  }

  saveLocalState({
    ...local,
    bookedByShowtime: verified.bookedByShowtime,
    bookings: updatedBookings,
    walletBalance: verified.walletBalance,
    walletTransactions: verified.walletTransactions,
    customMovies: params.currentCustomMovies ?? local.customMovies,
  });

  return {
    ticket: serverTicket,
    bookedByShowtime: verified.bookedByShowtime,
    bookings: updatedBookings,
    walletBalance: verified.walletBalance,
    walletTransactions: verified.walletTransactions,
    storageMode,
    idempotentReplay: verified.idempotentReplay,
  };
}

export async function cancelBookingAndRefund(params: {
  bookingCode: string;
  refundMethod: 'wallet' | 'original';
  firebaseUser: User | null;
  currentCustomMovies?: MovieOption[];
}): Promise<{
  ticket: ConfirmedTicket;
  refund: RefundBreakdown;
  bookedByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
}> {
  const res = await fetch(
    `/api/bookings/${encodeURIComponent(params.bookingCode)}/cancel`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refundMethod: params.refundMethod }),
    },
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to cancel booking.');
  }
  const data = (await res.json()) as {
    ticket: ConfirmedTicket;
    refund: RefundBreakdown;
    bookedByShowtime: Record<string, string[]>;
    walletBalance: number;
    walletTransactions: WalletTransaction[];
  };

  if (params.firebaseUser && params.firebaseUser.emailVerified) {
    await syncCancellationToFirestore(data.ticket, params.firebaseUser);
  }

  const local = loadLocalState();
  const updatedBookings = upsertTicketList(local.bookings, data.ticket);
  saveLocalState({
    ...local,
    bookedByShowtime: data.bookedByShowtime,
    bookings: updatedBookings,
    walletBalance: data.walletBalance,
    walletTransactions: data.walletTransactions,
    customMovies: params.currentCustomMovies ?? local.customMovies,
  });
  return { ...data, bookings: updatedBookings };
}

export async function manageTicketTransfer(params: {
  bookingCode: string;
  action: 'create' | 'revoke';
}): Promise<{
  ticket: ConfirmedTicket;
  transferCode: string | null;
  bookings: ConfirmedTicket[];
}> {
  const res = await fetch(
    `/api/bookings/${encodeURIComponent(params.bookingCode)}/transfer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: params.action }),
    },
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to update ticket transfer.');
  }
  const data = (await res.json()) as {
    ticket: ConfirmedTicket;
    transferCode: string | null;
  };
  const local = loadLocalState();
  const updatedBookings = upsertTicketList(local.bookings, data.ticket);
  saveLocalState({ ...local, bookings: updatedBookings });
  return { ...data, bookings: updatedBookings };
}

export async function claimTicketTransfer(params: {
  transferCode: string;
  recipient: GuestDetails;
}): Promise<{
  ticket: ConfirmedTicket;
  bookings: ConfirmedTicket[];
}> {
  const res = await fetch('/api/transfers/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to claim transfer code.');
  }
  const data = (await res.json()) as { ticket: ConfirmedTicket };
  const local = loadLocalState();
  const updatedBookings = upsertTicketList(local.bookings, data.ticket);
  saveLocalState({ ...local, bookings: updatedBookings });
  return { ...data, bookings: updatedBookings };
}

export async function scanTicketAtGate(bookingCode: string): Promise<
  GateScanResult & { bookings: ConfirmedTicket[] }
> {
  const res = await fetch('/api/gate/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookingCode }),
  });
  const data = (await res.json()) as GateScanResult;
  const local = loadLocalState();
  const nextBookings =
    data.status !== 'NOT_FOUND' && data.ticket
      ? upsertTicketList(local.bookings, data.ticket)
      : local.bookings;
  saveLocalState({ ...local, bookings: nextBookings });
  return { ...data, bookings: nextBookings };
}

export async function publishProgrammedMovie(
  input: CustomMovieInput,
): Promise<{ movie: MovieOption; customMovies: MovieOption[] }> {
  const res = await fetch('/api/movies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to publish screening.');
  }
  const data = (await res.json()) as { movie: MovieOption; customMovies: MovieOption[] };
  const local = loadLocalState();
  saveLocalState({ ...local, customMovies: data.customMovies });
  return data;
}

export async function askAiConcierge(params: {
  query: string;
  cityId: string;
  dateId: string;
}): Promise<ConciergeResponse> {
  const res = await fetch('/api/ai/concierge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to reach CineVerse AI Concierge.');
  }
  return (await res.json()) as ConciergeResponse;
}

export async function submitMovieReview(params: {
  movieId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  bookingCode?: string;
}): Promise<{ review: MovieReview; reviewsByMovie: Record<string, MovieReview[]> }> {
  const res = await fetch(`/api/movies/${encodeURIComponent(params.movieId)}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reviewerName: params.reviewerName,
      rating: params.rating,
      comment: params.comment,
      bookingCode: params.bookingCode,
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to post review.');
  }
  const data = (await res.json()) as {
    review: MovieReview;
    reviewsByMovie: Record<string, MovieReview[]>;
  };
  const local = loadLocalState();
  saveLocalState({ ...local, reviewsByMovie: data.reviewsByMovie });
  return data;
}

export async function toggleMovieWatchlist(movieId: string): Promise<{
  movieId: string;
  saved: boolean;
  watchlistMovieIds: string[];
}> {
  const res = await fetch('/api/watchlist/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ movieId }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to update watchlist.');
  }
  const data = (await res.json()) as {
    movieId: string;
    saved: boolean;
    watchlistMovieIds: string[];
  };
  const local = loadLocalState();
  saveLocalState({ ...local, watchlistMovieIds: data.watchlistMovieIds });
  return data;
}

export async function resetDemoSeatsPersistence(
  confirmReset: string,
  adminToken: string,
): Promise<PersistedBookingState> {
  const trimmedToken = adminToken.trim();
  const res = await fetch('/api/demo/reset', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(trimmedToken ? { Authorization: `Bearer ${trimmedToken}` } : {}),
    },
    body: JSON.stringify({ confirmReset }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Admin reset denied.');
  }
  const empty: PersistedBookingState = {
    bookedByShowtime: {},
    heldByShowtime: {},
    bookings: [],
    walletBalance: 0,
    walletTransactions: [],
    customMovies: [],
    reviewsByMovie: {},
    watchlistMovieIds: [],
  };
  saveLocalState(empty);
  return empty;
}
