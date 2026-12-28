import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Pool, PoolClient } from 'pg';
import type { MovieOption } from '../data/movies.ts';
import type { ReclineMode } from '../utils/cameraPresets.ts';
import type { MovieReview, WalletTransaction } from '../utils/operations.ts';
import { getShowtimeKey, type ConfirmedTicket, type GuestDetails } from '../utils/seating.ts';
import type { PaymentProviderId } from './paymentAdapter.ts';

export const SEAT_HOLD_TTL_MS = 7 * 60 * 1000; // 7 minutes (420 seconds)
export const SEAT_HOLD_TTL_SECONDS = Math.round(SEAT_HOLD_TTL_MS / 1000);
export const ORDER_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export type SeatStoreDriver = 'sqlite' | 'postgres' | 'firestore';

export interface SeatCompositeKey {
  movieId: string;
  venueId: string;
  dateId: string;
  timeSlot: string;
  seatId: string;
}

export interface PendingPaymentOrderRecord {
  orderId: string;
  idempotencyKey?: string | null;
  provider: PaymentProviderId | 'cineverse_wallet';
  mode: 'live' | 'sandbox';
  orderToken: string;
  walletOnly: boolean;
  walletApplied: number;
  walletTxnRef?: string;
  walletSignature?: string;
  upiIntentUri?: string;
  showtimeKey: string;
  venueId: string;
  venueName: string;
  cityName: string;
  audiNumber: string;
  hallName: string;
  movieId: string;
  movieTitle: string;
  dateId: string;
  dateLabel: string;
  showtime: string;
  seatIds: string[];
  reclineMode: ReclineMode;
  addonQuantities: Record<string, number>;
  promoCode: string | null;
  refundShieldEnabled: boolean;
  guest: GuestDetails;
  paymentMethod: string;
  paymentDetailsLabel?: string;
  holdId: string | null;
  amountInr: number;
  amountPaise: number;
  totalOrderInr: number;
  expiresAt: number;
  consumed: boolean;
  committedBookingCode?: string | null;
}

export interface PublicReviewRecord {
  id: string;
  movieId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  isVerifiedBuyer: boolean;
  createdAt: string;
}

export interface OccupancyStateSnapshot {
  bookedByShowtime: Record<string, string[]>;
  heldByShowtime: Record<string, string[]>;
  customMovies: MovieOption[];
  reviewsByMovie: Record<string, PublicReviewRecord[]>;
  watchlistMovieIds: string[];
  dbDriver: SeatStoreDriver;
  holdDurationSeconds: number;
  activeHoldsCount: number;
}

export interface IdempotencyRecord {
  scope: string;
  idempotencyKey: string;
  requestHash: string;
  responseStatus: number;
  responseBody: Record<string, unknown>;
  createdAt: number;
  expiresAt: number;
}

export interface HoldResult {
  ok: true;
  holdId: string;
  showtimeKey: string;
  seatIds: string[];
  expiresAt: number;
  durationSeconds: number;
}

export interface HoldConflictResult {
  ok: false;
  status: 409;
  error: string;
  conflictedSeats: string[];
}

export type AcquireHoldOutcome = HoldResult | HoldConflictResult;

export interface ExpireHoldsOutcome {
  expiredCount: number;
  activeHolds: number;
  expiredOrderCount: number;
}

export interface SeatStoreHealthSnapshot {
  dbDriver: SeatStoreDriver;
  bookingsCount: number;
  customMoviesCount: number;
  walletBalance: number;
  activeHoldsCount: number;
  holdDurationSeconds: number;
}

export interface FullStoreSnapshot {
  bookedByShowtime: Record<string, string[]>;
  heldByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  customMovies: MovieOption[];
  reviewsByMovie: Record<string, MovieReview[]>;
  watchlistMovieIds: string[];
}

export function buildCompositeSeatKey(key: SeatCompositeKey): string {
  const safe = (v: string) => v.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return [
    safe(key.movieId),
    safe(key.venueId),
    safe(key.dateId),
    safe(key.timeSlot.replace(/\s+/g, '')),
    safe(key.seatId.toUpperCase()),
  ].join('__');
}

export function sanitizeIdempotencyKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 128) return null;
  if (!/^[a-zA-Z0-9_.:-]+$/.test(trimmed)) return null;
  return trimmed;
}

export function hashIdempotencyPayload(payload: unknown): string {
  const canonical = stableStringify(payload);
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

export function toPublicReviews(
  reviewsByMovie: Record<string, MovieReview[]>,
): Record<string, PublicReviewRecord[]> {
  const out: Record<string, PublicReviewRecord[]> = {};
  for (const [movieId, list] of Object.entries(reviewsByMovie)) {
    out[movieId] = list.map((r) => ({
      id: r.id,
      movieId: r.movieId,
      reviewerName: r.reviewerName,
      rating: r.rating,
      comment: r.comment,
      isVerifiedBuyer: r.isVerifiedBuyer,
      createdAt: r.createdAt,
    }));
  }
  return out;
}

export interface CommitBookingParams {
  orderId: string;
  ticket: ConfirmedTicket;
  movieId: string;
  venueId: string;
  dateId: string;
  timeSlot: string;
  seatIds: string[];
  excludeHoldId?: string | null;
  walletApplied: number;
  cashbackEarned: number;
  cloudBookedSeatIds?: string[];
  idempotencyScope?: string;
  idempotencyKey?: string | null;
  idempotencyHash?: string | null;
}

export type CommitBookingOutcome =
  | {
      ok: true;
      ticket: ConfirmedTicket;
      idempotentReplay: boolean;
      walletBalance: number;
      walletTransactions: WalletTransaction[];
      bookedByShowtime: Record<string, string[]>;
    }
  | {
      ok: false;
      status: 409 | 404 | 410;
      error: string;
      conflictedSeats?: string[];
    };

export interface CancelBookingParams {
  bookingCode: string;
  refundMethod: 'wallet' | 'original';
  refundAmount: number;
  cancelledAt: string;
}

export interface SeatStoreAdapter {
  readonly driver: SeatStoreDriver;
  init(): Promise<void>;
  getHealth(): Promise<SeatStoreHealthSnapshot>;
  getOccupancyState(now?: number): Promise<OccupancyStateSnapshot>;
  getBookedSeatsByShowtime(showtimeKey: string): Promise<string[]>;
  getAllBookedByShowtime(): Promise<Record<string, string[]>>;
  getActiveHeldSeats(showtimeKey: string, excludeHoldId?: string | null, now?: number): Promise<string[]>;
  acquireSeatHold(params: {
    movieId: string;
    venueId: string;
    dateId: string;
    timeSlot: string;
    seatIds: string[];
    holdId?: string | null;
    cloudBookedSeatIds?: string[];
    now?: number;
  }): Promise<AcquireHoldOutcome>;
  releaseSeatHold(holdId: string): Promise<{ releasedCount: number }>;
  expireHolds(now?: number): Promise<ExpireHoldsOutcome>;
  getIdempotencyRecord(scope: string, key: string, now?: number): Promise<IdempotencyRecord | null>;
  saveIdempotencyRecord(record: IdempotencyRecord): Promise<void>;
  savePendingOrder(order: PendingPaymentOrderRecord): Promise<void>;
  getPendingOrder(orderId: string, now?: number): Promise<PendingPaymentOrderRecord | null>;
  commitBookingTransaction(params: CommitBookingParams): Promise<CommitBookingOutcome>;
  cancelBookingTransaction(params: CancelBookingParams): Promise<{
    ok: true;
    ticket: ConfirmedTicket;
    walletBalance: number;
    walletTransactions: WalletTransaction[];
    bookedByShowtime: Record<string, string[]>;
  } | { ok: false; status: 404; error: string }>;
  listBookings(): Promise<ConfirmedTicket[]>;
  getBookingByCode(bookingCode: string): Promise<ConfirmedTicket | null>;
  updateBooking(ticket: ConfirmedTicket): Promise<ConfirmedTicket>;
  getWalletState(): Promise<{ walletBalance: number; walletTransactions: WalletTransaction[] }>;
  listCustomMovies(): Promise<MovieOption[]>;
  saveCustomMovie(movie: MovieOption): Promise<MovieOption[]>;
  getReviewsByMovie(): Promise<Record<string, MovieReview[]>>;
  getReviewsForMovie(movieId: string): Promise<MovieReview[]>;
  saveMovieReview(review: MovieReview): Promise<Record<string, MovieReview[]>>;
  toggleWatchlist(movieId: string): Promise<{ saved: boolean; watchlistMovieIds: string[] }>;
  resetAll(): Promise<void>;
  close(): Promise<void>;
}

/**
 * ACID transactional SQLite adapter using Node 22 built-in `node:sqlite`.
 * Every seat lock row is uniquely keyed by `(movie_id, venue_id, date_id, time_slot, seat_id)`.
 */
export class SqliteSeatStoreAdapter implements SeatStoreAdapter {
  readonly driver: SeatStoreDriver = 'sqlite';
  private db!: import('node:sqlite').DatabaseSync;
  private readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  async init(): Promise<void> {
    const sqliteMod = await import('node:sqlite');
    if (this.dbPath !== ':memory:') {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    this.db = new sqliteMod.DatabaseSync(this.dbPath);
    if (this.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;

      CREATE TABLE IF NOT EXISTS seat_locks (
        movie_id TEXT NOT NULL,
        venue_id TEXT NOT NULL,
        date_id TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        seat_id TEXT NOT NULL,
        showtime_key TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('held', 'booked')),
        hold_id TEXT,
        booking_code TEXT,
        expires_at INTEGER,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (movie_id, venue_id, date_id, time_slot, seat_id)
      );

      CREATE INDEX IF NOT EXISTS idx_seat_locks_showtime ON seat_locks (showtime_key, status);
      CREATE INDEX IF NOT EXISTS idx_seat_locks_hold ON seat_locks (hold_id);
      CREATE INDEX IF NOT EXISTS idx_seat_locks_expires ON seat_locks (status, expires_at);

      CREATE TABLE IF NOT EXISTS bookings (
        booking_code TEXT PRIMARY KEY,
        showtime_key TEXT NOT NULL,
        movie_id TEXT NOT NULL,
        venue_id TEXT NOT NULL,
        date_id TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        status TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payment_orders (
        order_id TEXT PRIMARY KEY,
        idempotency_key TEXT,
        consumed INTEGER NOT NULL DEFAULT 0,
        committed_booking_code TEXT,
        expires_at INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS idempotency_keys (
        scope TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        response_status INTEGER NOT NULL,
        response_json TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        PRIMARY KEY (scope, idempotency_key)
      );

      CREATE TABLE IF NOT EXISTS wallet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        balance INTEGER NOT NULL DEFAULT 0
      );
      INSERT OR IGNORE INTO wallet_state (id, balance) VALUES (1, 0);

      CREATE TABLE IF NOT EXISTS wallet_transactions (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        balance_after INTEGER NOT NULL,
        description TEXT NOT NULL,
        booking_code TEXT,
        created_at TEXT NOT NULL,
        seq INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_movies (
        movie_id TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS movie_reviews (
        review_id TEXT PRIMARY KEY,
        movie_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS watchlist (
        movie_id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL
      );
    `);

    // One-time safe migration from legacy JSON file if SQLite is brand new and file exists
    if (this.dbPath !== ':memory:') {
      this.migrateLegacyJsonIfPresent();
    }
  }

  private migrateLegacyJsonIfPresent(): void {
    const legacyPath = path.resolve(path.dirname(this.dbPath), 'bookings-store.json');
    if (!fs.existsSync(legacyPath)) return;
    const existingCountRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get() as { cnt: number };
    if (existingCountRow.cnt > 0) return;

    try {
      const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf-8')) as Partial<FullStoreSnapshot>;
      this.inTransaction(() => {
        const now = Date.now();
        if (Array.isArray(parsed.bookings)) {
          const insertBooking = this.db.prepare(`
            INSERT OR IGNORE INTO bookings
              (booking_code, showtime_key, movie_id, venue_id, date_id, time_slot, status, payload_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          const insertLock = this.db.prepare(`
            INSERT OR IGNORE INTO seat_locks
              (movie_id, venue_id, date_id, time_slot, seat_id, showtime_key, status, hold_id, booking_code, expires_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'booked', NULL, ?, NULL, ?)
          `);
          for (const ticket of parsed.bookings) {
            insertBooking.run(
              ticket.bookingCode,
              ticket.showtimeKey,
              ticket.movieId,
              ticket.venueId,
              ticket.dateId,
              ticket.showtime,
              ticket.status ?? 'confirmed',
              JSON.stringify(ticket),
              ticket.issuedAt,
            );
            if (ticket.status !== 'cancelled') {
              for (const seat of ticket.seats ?? []) {
                insertLock.run(
                  ticket.movieId,
                  ticket.venueId,
                  ticket.dateId,
                  ticket.showtime,
                  seat.id,
                  ticket.showtimeKey,
                  ticket.bookingCode,
                  now,
                );
              }
            }
          }
        }
        if (typeof parsed.walletBalance === 'number' && Number.isFinite(parsed.walletBalance)) {
          this.db
            .prepare('UPDATE wallet_state SET balance = ? WHERE id = 1')
            .run(Math.max(0, Math.round(parsed.walletBalance)));
        }
        if (Array.isArray(parsed.walletTransactions)) {
          const insertTxn = this.db.prepare(`
            INSERT OR IGNORE INTO wallet_transactions
              (id, type, amount, balance_after, description, booking_code, created_at, seq)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `);
          parsed.walletTransactions.forEach((t, idx) => {
            insertTxn.run(
              t.id,
              t.type,
              t.amount,
              t.balanceAfter,
              t.description,
              t.bookingCode ?? null,
              t.createdAt,
              parsed.walletTransactions!.length - idx,
            );
          });
        }
        if (Array.isArray(parsed.customMovies)) {
          const insertMovie = this.db.prepare(
            'INSERT OR IGNORE INTO custom_movies (movie_id, payload_json, created_at) VALUES (?, ?, ?)',
          );
          for (const m of parsed.customMovies) {
            insertMovie.run(m.id, JSON.stringify(m), now);
          }
        }
        if (parsed.reviewsByMovie && typeof parsed.reviewsByMovie === 'object') {
          const insertRev = this.db.prepare(
            'INSERT OR IGNORE INTO movie_reviews (review_id, movie_id, payload_json, created_at) VALUES (?, ?, ?, ?)',
          );
          for (const [movieId, list] of Object.entries(parsed.reviewsByMovie)) {
            for (const r of list) {
              insertRev.run(r.id, movieId, JSON.stringify(r), Date.parse(r.createdAt) || now);
            }
          }
        }
        if (Array.isArray(parsed.watchlistMovieIds)) {
          const insertWatch = this.db.prepare(
            'INSERT OR IGNORE INTO watchlist (movie_id, created_at) VALUES (?, ?)',
          );
          for (const movieId of parsed.watchlistMovieIds) {
            insertWatch.run(movieId, now);
          }
        }
      });
    } catch {
      // Skip corrupted legacy JSON safely
    }
  }

  private inTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignore rollback errors
      }
      throw err;
    }
  }

  private sweepExpiredTx(now: number): { expiredHolds: number; expiredOrders: number } {
    const holdsRes = this.db
      .prepare("DELETE FROM seat_locks WHERE status = 'held' AND expires_at IS NOT NULL AND expires_at <= ?")
      .run(now);
    const ordersRes = this.db
      .prepare('DELETE FROM payment_orders WHERE consumed = 0 AND expires_at <= ?')
      .run(now);
    this.db.prepare('DELETE FROM idempotency_keys WHERE expires_at <= ?').run(now);
    return {
      expiredHolds: Number(holdsRes.changes ?? 0),
      expiredOrders: Number(ordersRes.changes ?? 0),
    };
  }

  private readWalletTx(): { walletBalance: number; walletTransactions: WalletTransaction[] } {
    const row = this.db.prepare('SELECT balance FROM wallet_state WHERE id = 1').get() as
      | { balance: number }
      | undefined;
    const txRows = this.db
      .prepare(
        'SELECT id, type, amount, balance_after, description, booking_code, created_at FROM wallet_transactions ORDER BY seq DESC LIMIT 100',
      )
      .all() as Array<{
      id: string;
      type: WalletTransaction['type'];
      amount: number;
      balance_after: number;
      description: string;
      booking_code: string | null;
      created_at: string;
    }>;
    return {
      walletBalance: Math.max(0, Number(row?.balance ?? 0)),
      walletTransactions: txRows.map((t) => ({
        id: t.id,
        type: t.type,
        amount: Number(t.amount),
        balanceAfter: Number(t.balance_after),
        description: t.description,
        bookingCode: t.booking_code ?? undefined,
        createdAt: t.created_at,
      })),
    };
  }

  private appendWalletTxnTx(
    type: WalletTransaction['type'],
    amount: number,
    description: string,
    bookingCode?: string,
  ): number {
    const rounded = Math.max(0, Math.round(amount));
    const current = this.db.prepare('SELECT balance FROM wallet_state WHERE id = 1').get() as {
      balance: number;
    };
    const nextBalance =
      type === 'debit'
        ? Math.max(0, Number(current.balance) - rounded)
        : Math.max(0, Number(current.balance) + rounded);
    if (rounded <= 0) return nextBalance;

    this.db.prepare('UPDATE wallet_state SET balance = ? WHERE id = 1').run(nextBalance);
    const maxSeqRow = this.db
      .prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM wallet_transactions')
      .get() as { max_seq: number };
    const nextSeq = Number(maxSeqRow.max_seq) + 1;
    this.db
      .prepare(
        'INSERT INTO wallet_transactions (id, type, amount, balance_after, description, booking_code, created_at, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        `wt_${crypto.randomBytes(6).toString('hex')}`,
        type,
        rounded,
        nextBalance,
        description,
        bookingCode ?? null,
        new Date().toISOString(),
        nextSeq,
      );
    return nextBalance;
  }

  private readSeatMapsTx(now: number): {
    bookedByShowtime: Record<string, string[]>;
    heldByShowtime: Record<string, string[]>;
    activeHoldsCount: number;
  } {
    const rows = this.db
      .prepare(
        "SELECT showtime_key, seat_id, status, hold_id, expires_at FROM seat_locks WHERE status = 'booked' OR (status = 'held' AND expires_at > ?)",
      )
      .all(now) as Array<{
      showtime_key: string;
      seat_id: string;
      status: 'booked' | 'held';
      hold_id: string | null;
      expires_at: number | null;
    }>;

    const bookedByShowtime: Record<string, string[]> = {};
    const heldByShowtime: Record<string, string[]> = {};
    const holdIds = new Set<string>();
    for (const r of rows) {
      if (r.status === 'booked') {
        if (!bookedByShowtime[r.showtime_key]) bookedByShowtime[r.showtime_key] = [];
        bookedByShowtime[r.showtime_key].push(r.seat_id);
      } else {
        if (!heldByShowtime[r.showtime_key]) heldByShowtime[r.showtime_key] = [];
        heldByShowtime[r.showtime_key].push(r.seat_id);
        if (r.hold_id) holdIds.add(r.hold_id);
      }
    }
    return { bookedByShowtime, heldByShowtime, activeHoldsCount: holdIds.size };
  }

  async getHealth(): Promise<SeatStoreHealthSnapshot> {
    const now = Date.now();
    return this.inTransaction(() => {
      this.sweepExpiredTx(now);
      const bookingsCount = Number(
        (this.db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get() as { cnt: number }).cnt,
      );
      const customMoviesCount = Number(
        (this.db.prepare('SELECT COUNT(*) AS cnt FROM custom_movies').get() as { cnt: number }).cnt,
      );
      const walletBalance = Number(
        (this.db.prepare('SELECT balance FROM wallet_state WHERE id = 1').get() as { balance: number }).balance,
      );
      const activeHoldsCount = Number(
        (
          this.db
            .prepare(
              "SELECT COUNT(DISTINCT hold_id) AS cnt FROM seat_locks WHERE status = 'held' AND expires_at > ?",
            )
            .get(now) as { cnt: number }
        ).cnt,
      );
      return {
        dbDriver: this.driver,
        bookingsCount,
        customMoviesCount,
        walletBalance,
        activeHoldsCount,
        holdDurationSeconds: SEAT_HOLD_TTL_SECONDS,
      };
    });
  }

  async getOccupancyState(now: number = Date.now()): Promise<OccupancyStateSnapshot> {
    return this.inTransaction(() => {
      this.sweepExpiredTx(now);
      const { bookedByShowtime, heldByShowtime, activeHoldsCount } = this.readSeatMapsTx(now);
      const customMovies = (
        this.db.prepare('SELECT payload_json FROM custom_movies ORDER BY created_at DESC LIMIT 30').all() as Array<{
          payload_json: string;
        }>
      ).map((r) => JSON.parse(r.payload_json) as MovieOption);
      const reviewRows = this.db
        .prepare('SELECT movie_id, payload_json FROM movie_reviews ORDER BY created_at DESC')
        .all() as Array<{ movie_id: string; payload_json: string }>;
      const rawReviews: Record<string, MovieReview[]> = {};
      for (const r of reviewRows) {
        if (!rawReviews[r.movie_id]) rawReviews[r.movie_id] = [];
        if (rawReviews[r.movie_id].length < 50) {
          rawReviews[r.movie_id].push(JSON.parse(r.payload_json) as MovieReview);
        }
      }
      const watchlistMovieIds = (
        this.db.prepare('SELECT movie_id FROM watchlist ORDER BY created_at DESC LIMIT 30').all() as Array<{
          movie_id: string;
        }>
      ).map((r) => r.movie_id);

      return {
        bookedByShowtime,
        heldByShowtime,
        customMovies,
        reviewsByMovie: toPublicReviews(rawReviews),
        watchlistMovieIds,
        dbDriver: this.driver,
        holdDurationSeconds: SEAT_HOLD_TTL_SECONDS,
        activeHoldsCount,
      };
    });
  }

  async getBookedSeatsByShowtime(showtimeKey: string): Promise<string[]> {
    const rows = this.db
      .prepare("SELECT seat_id FROM seat_locks WHERE showtime_key = ? AND status = 'booked'")
      .all(showtimeKey) as Array<{ seat_id: string }>;
    return rows.map((r) => r.seat_id);
  }

  async getAllBookedByShowtime(): Promise<Record<string, string[]>> {
    const rows = this.db
      .prepare("SELECT showtime_key, seat_id FROM seat_locks WHERE status = 'booked'")
      .all() as Array<{ showtime_key: string; seat_id: string }>;
    const out: Record<string, string[]> = {};
    for (const r of rows) {
      if (!out[r.showtime_key]) out[r.showtime_key] = [];
      out[r.showtime_key].push(r.seat_id);
    }
    return out;
  }

  async getActiveHeldSeats(
    showtimeKey: string,
    excludeHoldId?: string | null,
    now: number = Date.now(),
  ): Promise<string[]> {
    return this.inTransaction(() => {
      this.sweepExpiredTx(now);
      const rows = excludeHoldId
        ? (this.db
            .prepare(
              "SELECT seat_id FROM seat_locks WHERE showtime_key = ? AND status = 'held' AND expires_at > ? AND (hold_id IS NULL OR hold_id != ?)",
            )
            .all(showtimeKey, now, excludeHoldId) as Array<{ seat_id: string }>)
        : (this.db
            .prepare(
              "SELECT seat_id FROM seat_locks WHERE showtime_key = ? AND status = 'held' AND expires_at > ?",
            )
            .all(showtimeKey, now) as Array<{ seat_id: string }>);
      return rows.map((r) => r.seat_id);
    });
  }

  async acquireSeatHold(params: {
    movieId: string;
    venueId: string;
    dateId: string;
    timeSlot: string;
    seatIds: string[];
    holdId?: string | null;
    cloudBookedSeatIds?: string[];
    now?: number;
  }): Promise<AcquireHoldOutcome> {
    const now = params.now ?? Date.now();
    const showtimeKey = getShowtimeKey(params.venueId, params.movieId, params.dateId, params.timeSlot);
    const holdId = params.holdId?.trim() || `hold_${crypto.randomBytes(8).toString('hex')}`;
    const expiresAt = now + SEAT_HOLD_TTL_MS;
    const cloudSet = new Set(params.cloudBookedSeatIds ?? []);

    return this.inTransaction(() => {
      this.sweepExpiredTx(now);

      const checkStmt = this.db.prepare(
        'SELECT status, hold_id, expires_at FROM seat_locks WHERE movie_id = ? AND venue_id = ? AND date_id = ? AND time_slot = ? AND seat_id = ?',
      );
      const conflicted: string[] = [];

      for (const seatId of params.seatIds) {
        if (cloudSet.has(seatId)) {
          conflicted.push(seatId);
          continue;
        }
        const existing = checkStmt.get(
          params.movieId,
          params.venueId,
          params.dateId,
          params.timeSlot,
          seatId,
        ) as { status: 'held' | 'booked'; hold_id: string | null; expires_at: number | null } | undefined;

        if (!existing) continue;
        if (existing.status === 'booked') {
          conflicted.push(seatId);
          continue;
        }
        if (existing.status === 'held' && existing.expires_at && existing.expires_at > now && existing.hold_id !== holdId) {
          conflicted.push(seatId);
        }
      }

      if (conflicted.length > 0) {
        return {
          ok: false as const,
          status: 409 as const,
          error: `Seats ${conflicted.join(', ')} are currently held or booked. Please choose different seats.`,
          conflictedSeats: conflicted,
        };
      }

      // Release any previously held seats under the same holdId that are no longer requested
      this.db
        .prepare("DELETE FROM seat_locks WHERE status = 'held' AND hold_id = ?")
        .run(holdId);

      const upsertStmt = this.db.prepare(`
        INSERT INTO seat_locks
          (movie_id, venue_id, date_id, time_slot, seat_id, showtime_key, status, hold_id, booking_code, expires_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'held', ?, NULL, ?, ?)
        ON CONFLICT (movie_id, venue_id, date_id, time_slot, seat_id) DO UPDATE SET
          showtime_key = excluded.showtime_key,
          status = 'held',
          hold_id = excluded.hold_id,
          booking_code = NULL,
          expires_at = excluded.expires_at,
          updated_at = excluded.updated_at
        WHERE seat_locks.status = 'held'
      `);

      for (const seatId of params.seatIds) {
        upsertStmt.run(
          params.movieId,
          params.venueId,
          params.dateId,
          params.timeSlot,
          seatId,
          showtimeKey,
          holdId,
          expiresAt,
          now,
        );
      }

      return {
        ok: true as const,
        holdId,
        showtimeKey,
        seatIds: params.seatIds,
        expiresAt,
        durationSeconds: SEAT_HOLD_TTL_SECONDS,
      };
    });
  }

  async releaseSeatHold(holdId: string): Promise<{ releasedCount: number }> {
    return this.inTransaction(() => {
      const res = this.db
        .prepare("DELETE FROM seat_locks WHERE status = 'held' AND hold_id = ?")
        .run(holdId);
      return { releasedCount: Number(res.changes ?? 0) };
    });
  }

  async expireHolds(now: number = Date.now()): Promise<ExpireHoldsOutcome> {
    return this.inTransaction(() => {
      const swept = this.sweepExpiredTx(now);
      const activeHolds = Number(
        (
          this.db
            .prepare(
              "SELECT COUNT(DISTINCT hold_id) AS cnt FROM seat_locks WHERE status = 'held' AND expires_at > ?",
            )
            .get(now) as { cnt: number }
        ).cnt,
      );
      return {
        expiredCount: swept.expiredHolds,
        activeHolds,
        expiredOrderCount: swept.expiredOrders,
      };
    });
  }

  async getIdempotencyRecord(
    scope: string,
    key: string,
    now: number = Date.now(),
  ): Promise<IdempotencyRecord | null> {
    this.db.prepare('DELETE FROM idempotency_keys WHERE expires_at <= ?').run(now);
    const row = this.db
      .prepare(
        'SELECT scope, idempotency_key, request_hash, response_status, response_json, created_at, expires_at FROM idempotency_keys WHERE scope = ? AND idempotency_key = ?',
      )
      .get(scope, key) as
      | {
          scope: string;
          idempotency_key: string;
          request_hash: string;
          response_status: number;
          response_json: string;
          created_at: number;
          expires_at: number;
        }
      | undefined;
    if (!row) return null;
    return {
      scope: row.scope,
      idempotencyKey: row.idempotency_key,
      requestHash: row.request_hash,
      responseStatus: Number(row.response_status),
      responseBody: JSON.parse(row.response_json) as Record<string, unknown>,
      createdAt: Number(row.created_at),
      expiresAt: Number(row.expires_at),
    };
  }

  async saveIdempotencyRecord(record: IdempotencyRecord): Promise<void> {
    this.db
      .prepare(`
        INSERT OR REPLACE INTO idempotency_keys
          (scope, idempotency_key, request_hash, response_status, response_json, created_at, expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        record.scope,
        record.idempotencyKey,
        record.requestHash,
        record.responseStatus,
        JSON.stringify(record.responseBody),
        record.createdAt,
        record.expiresAt,
      );
  }

  async savePendingOrder(order: PendingPaymentOrderRecord): Promise<void> {
    this.db
      .prepare(`
        INSERT OR REPLACE INTO payment_orders
          (order_id, idempotency_key, consumed, committed_booking_code, expires_at, payload_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        order.orderId,
        order.idempotencyKey ?? null,
        order.consumed ? 1 : 0,
        order.committedBookingCode ?? null,
        order.expiresAt,
        JSON.stringify(order),
        Date.now(),
      );
  }

  async getPendingOrder(
    orderId: string,
    now: number = Date.now(),
  ): Promise<PendingPaymentOrderRecord | null> {
    const row = this.db
      .prepare(
        'SELECT consumed, committed_booking_code, expires_at, payload_json FROM payment_orders WHERE order_id = ?',
      )
      .get(orderId) as
      | {
          consumed: number;
          committed_booking_code: string | null;
          expires_at: number;
          payload_json: string;
        }
      | undefined;
    if (!row) return null;
    if (!row.consumed && row.expires_at <= now) {
      this.db.prepare('DELETE FROM payment_orders WHERE order_id = ?').run(orderId);
      return null;
    }
    const parsed = JSON.parse(row.payload_json) as PendingPaymentOrderRecord;
    return {
      ...parsed,
      consumed: row.consumed === 1,
      committedBookingCode: row.committed_booking_code,
    };
  }

  async commitBookingTransaction(params: CommitBookingParams): Promise<CommitBookingOutcome> {
    const now = Date.now();
    const showtimeKey = getShowtimeKey(
      params.venueId,
      params.movieId,
      params.dateId,
      params.timeSlot,
    );
    const cloudSet = new Set(params.cloudBookedSeatIds ?? []);

    return this.inTransaction(() => {
      this.sweepExpiredTx(now);

      // Replay existing committed booking if this payment order was already finalized
      const orderRow = this.db
        .prepare('SELECT consumed, committed_booking_code, payload_json FROM payment_orders WHERE order_id = ?')
        .get(params.orderId) as
        | { consumed: number; committed_booking_code: string | null; payload_json: string }
        | undefined;
      if (orderRow && orderRow.consumed === 1 && orderRow.committed_booking_code) {
        const existingTicketRow = this.db
          .prepare('SELECT payload_json FROM bookings WHERE booking_code = ?')
          .get(orderRow.committed_booking_code) as { payload_json: string } | undefined;
        if (existingTicketRow) {
          const wallet = this.readWalletTx();
          const maps = this.readSeatMapsTx(now);
          return {
            ok: true as const,
            ticket: JSON.parse(existingTicketRow.payload_json) as ConfirmedTicket,
            idempotentReplay: true,
            walletBalance: wallet.walletBalance,
            walletTransactions: wallet.walletTransactions,
            bookedByShowtime: maps.bookedByShowtime,
          };
        }
      }

      // Check wallet balance atomically inside transaction
      const walletRow = this.db.prepare('SELECT balance FROM wallet_state WHERE id = 1').get() as {
        balance: number;
      };
      const walletApplied = Math.max(0, Math.round(params.walletApplied));
      if (walletApplied > Number(walletRow.balance)) {
        return {
          ok: false as const,
          status: 409 as const,
          error: `Insufficient CineVerse Cash Wallet balance (available ₹${walletRow.balance}). Please retry checkout.`,
        };
      }

      // Verify every seat row keyed by (movieId, venueId, dateId, timeSlot, seatId)
      const checkStmt = this.db.prepare(
        'SELECT status, hold_id, expires_at FROM seat_locks WHERE movie_id = ? AND venue_id = ? AND date_id = ? AND time_slot = ? AND seat_id = ?',
      );
      const conflictedSeats: string[] = [];
      for (const seatId of params.seatIds) {
        if (cloudSet.has(seatId)) {
          conflictedSeats.push(seatId);
          continue;
        }
        const existing = checkStmt.get(
          params.movieId,
          params.venueId,
          params.dateId,
          params.timeSlot,
          seatId,
        ) as { status: 'held' | 'booked'; hold_id: string | null; expires_at: number | null } | undefined;
        if (!existing) continue;
        if (existing.status === 'booked') {
          conflictedSeats.push(seatId);
          continue;
        }
        if (
          existing.status === 'held' &&
          existing.expires_at &&
          existing.expires_at > now &&
          existing.hold_id !== params.excludeHoldId
        ) {
          conflictedSeats.push(seatId);
        }
      }

      if (conflictedSeats.length > 0) {
        return {
          ok: false as const,
          status: 409 as const,
          error: `Seats ${conflictedSeats.join(', ')} were just booked or held by another guest. Please choose different seats.`,
          conflictedSeats,
        };
      }

      // Transition all requested seat rows to permanent booked state
      if (params.excludeHoldId) {
        this.db
          .prepare("DELETE FROM seat_locks WHERE status = 'held' AND hold_id = ?")
          .run(params.excludeHoldId);
      }

      const lockBookStmt = this.db.prepare(`
        INSERT INTO seat_locks
          (movie_id, venue_id, date_id, time_slot, seat_id, showtime_key, status, hold_id, booking_code, expires_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'booked', NULL, ?, NULL, ?)
        ON CONFLICT (movie_id, venue_id, date_id, time_slot, seat_id) DO UPDATE SET
          status = 'booked',
          hold_id = NULL,
          booking_code = excluded.booking_code,
          expires_at = NULL,
          updated_at = excluded.updated_at
      `);
      for (const seatId of params.seatIds) {
        lockBookStmt.run(
          params.movieId,
          params.venueId,
          params.dateId,
          params.timeSlot,
          seatId,
          showtimeKey,
          params.ticket.bookingCode,
          now,
        );
      }

      this.db
        .prepare(`
          INSERT INTO bookings
            (booking_code, showtime_key, movie_id, venue_id, date_id, time_slot, status, payload_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          params.ticket.bookingCode,
          showtimeKey,
          params.movieId,
          params.venueId,
          params.dateId,
          params.timeSlot,
          params.ticket.status ?? 'confirmed',
          JSON.stringify(params.ticket),
          params.ticket.issuedAt,
        );

      if (walletApplied > 0) {
        this.appendWalletTxnTx(
          'debit',
          walletApplied,
          `Applied to booking ${params.ticket.bookingCode}`,
          params.ticket.bookingCode,
        );
      }
      if (params.cashbackEarned > 0) {
        this.appendWalletTxnTx(
          'cashback',
          params.cashbackEarned,
          `5% CineVerse Cashback for ${params.ticket.bookingCode}`,
          params.ticket.bookingCode,
        );
      }

      if (orderRow) {
        const parsedOrder = JSON.parse(orderRow.payload_json) as PendingPaymentOrderRecord;
        parsedOrder.consumed = true;
        parsedOrder.committedBookingCode = params.ticket.bookingCode;
        this.db
          .prepare(
            'UPDATE payment_orders SET consumed = 1, committed_booking_code = ?, payload_json = ? WHERE order_id = ?',
          )
          .run(params.ticket.bookingCode, JSON.stringify(parsedOrder), params.orderId);
      }

      const wallet = this.readWalletTx();
      const maps = this.readSeatMapsTx(now);

      if (params.idempotencyKey && params.idempotencyScope && params.idempotencyHash) {
        const replayBody = {
          ticket: params.ticket,
          bookedByShowtime: maps.bookedByShowtime,
          walletBalance: wallet.walletBalance,
          walletTransactions: wallet.walletTransactions,
        };
        this.db
          .prepare(`
            INSERT OR REPLACE INTO idempotency_keys
              (scope, idempotency_key, request_hash, response_status, response_json, created_at, expires_at)
            VALUES (?, ?, ?, 201, ?, ?, ?)
          `)
          .run(
            params.idempotencyScope,
            params.idempotencyKey,
            params.idempotencyHash,
            JSON.stringify(replayBody),
            now,
            now + IDEMPOTENCY_TTL_MS,
          );
      }

      return {
        ok: true as const,
        ticket: params.ticket,
        idempotentReplay: false,
        walletBalance: wallet.walletBalance,
        walletTransactions: wallet.walletTransactions,
        bookedByShowtime: maps.bookedByShowtime,
      };
    });
  }

  async cancelBookingTransaction(params: CancelBookingParams) {
    const now = Date.now();
    return this.inTransaction(() => {
      const row = this.db
        .prepare('SELECT payload_json FROM bookings WHERE UPPER(booking_code) = UPPER(?)')
        .get(params.bookingCode) as { payload_json: string } | undefined;
      if (!row) {
        return { ok: false as const, status: 404 as const, error: `Booking "${params.bookingCode}" not found.` };
      }
      const ticket = JSON.parse(row.payload_json) as ConfirmedTicket;
      const updatedTicket: ConfirmedTicket = {
        ...ticket,
        status: 'cancelled',
        cancelledAt: params.cancelledAt,
        refundMethod: params.refundMethod,
        refundAmount: params.refundAmount,
        refundStatus: params.refundMethod === 'wallet' ? 'credited_to_wallet' : 'refund_initiated',
        transferCode: null,
        transferStatus: ticket.transferStatus === 'pending' ? 'revoked' : ticket.transferStatus,
      };

      const releaseStmt = this.db.prepare(
        "DELETE FROM seat_locks WHERE movie_id = ? AND venue_id = ? AND date_id = ? AND time_slot = ? AND seat_id = ? AND status = 'booked' AND booking_code = ?",
      );
      for (const seat of ticket.seats) {
        releaseStmt.run(
          ticket.movieId,
          ticket.venueId,
          ticket.dateId,
          ticket.showtime,
          seat.id,
          ticket.bookingCode,
        );
      }

      this.db
        .prepare('UPDATE bookings SET status = ?, payload_json = ? WHERE booking_code = ?')
        .run('cancelled', JSON.stringify(updatedTicket), ticket.bookingCode);

      if (params.refundMethod === 'wallet' && params.refundAmount > 0) {
        this.appendWalletTxnTx(
          'refund',
          params.refundAmount,
          `Instant refund for cancelled pass ${ticket.bookingCode}`,
          ticket.bookingCode,
        );
      }

      const wallet = this.readWalletTx();
      const maps = this.readSeatMapsTx(now);
      return {
        ok: true as const,
        ticket: updatedTicket,
        walletBalance: wallet.walletBalance,
        walletTransactions: wallet.walletTransactions,
        bookedByShowtime: maps.bookedByShowtime,
      };
    });
  }

  async listBookings(): Promise<ConfirmedTicket[]> {
    const rows = this.db
      .prepare('SELECT payload_json FROM bookings ORDER BY created_at DESC LIMIT 200')
      .all() as Array<{ payload_json: string }>;
    return rows.map((r) => JSON.parse(r.payload_json) as ConfirmedTicket);
  }

  async getBookingByCode(bookingCode: string): Promise<ConfirmedTicket | null> {
    const row = this.db
      .prepare('SELECT payload_json FROM bookings WHERE UPPER(booking_code) = UPPER(?)')
      .get(bookingCode) as { payload_json: string } | undefined;
    return row ? (JSON.parse(row.payload_json) as ConfirmedTicket) : null;
  }

  async updateBooking(ticket: ConfirmedTicket): Promise<ConfirmedTicket> {
    this.db
      .prepare('UPDATE bookings SET status = ?, payload_json = ? WHERE booking_code = ?')
      .run(ticket.status ?? 'confirmed', JSON.stringify(ticket), ticket.bookingCode);
    return ticket;
  }

  async getWalletState(): Promise<{ walletBalance: number; walletTransactions: WalletTransaction[] }> {
    return this.readWalletTx();
  }

  async listCustomMovies(): Promise<MovieOption[]> {
    const rows = this.db
      .prepare('SELECT payload_json FROM custom_movies ORDER BY created_at DESC LIMIT 30')
      .all() as Array<{ payload_json: string }>;
    return rows.map((r) => JSON.parse(r.payload_json) as MovieOption);
  }

  async saveCustomMovie(movie: MovieOption): Promise<MovieOption[]> {
    this.db
      .prepare('INSERT OR REPLACE INTO custom_movies (movie_id, payload_json, created_at) VALUES (?, ?, ?)')
      .run(movie.id, JSON.stringify(movie), Date.now());
    return this.listCustomMovies();
  }

  async getReviewsByMovie(): Promise<Record<string, MovieReview[]>> {
    const rows = this.db
      .prepare('SELECT movie_id, payload_json FROM movie_reviews ORDER BY created_at DESC')
      .all() as Array<{ movie_id: string; payload_json: string }>;
    const out: Record<string, MovieReview[]> = {};
    for (const r of rows) {
      if (!out[r.movie_id]) out[r.movie_id] = [];
      if (out[r.movie_id].length < 50) {
        out[r.movie_id].push(JSON.parse(r.payload_json) as MovieReview);
      }
    }
    return out;
  }

  async getReviewsForMovie(movieId: string): Promise<MovieReview[]> {
    const rows = this.db
      .prepare('SELECT payload_json FROM movie_reviews WHERE movie_id = ? ORDER BY created_at DESC LIMIT 50')
      .all(movieId) as Array<{ payload_json: string }>;
    return rows.map((r) => JSON.parse(r.payload_json) as MovieReview);
  }

  async saveMovieReview(review: MovieReview): Promise<Record<string, MovieReview[]>> {
    this.db
      .prepare('INSERT INTO movie_reviews (review_id, movie_id, payload_json, created_at) VALUES (?, ?, ?, ?)')
      .run(review.id, review.movieId, JSON.stringify(review), Date.now());
    return this.getReviewsByMovie();
  }

  async toggleWatchlist(movieId: string): Promise<{ saved: boolean; watchlistMovieIds: string[] }> {
    return this.inTransaction(() => {
      const existing = this.db
        .prepare('SELECT movie_id FROM watchlist WHERE movie_id = ?')
        .get(movieId) as { movie_id: string } | undefined;
      let saved: boolean;
      if (existing) {
        this.db.prepare('DELETE FROM watchlist WHERE movie_id = ?').run(movieId);
        saved = false;
      } else {
        this.db
          .prepare('INSERT INTO watchlist (movie_id, created_at) VALUES (?, ?)')
          .run(movieId, Date.now());
        saved = true;
      }
      const watchlistMovieIds = (
        this.db.prepare('SELECT movie_id FROM watchlist ORDER BY created_at DESC LIMIT 30').all() as Array<{
          movie_id: string;
        }>
      ).map((r) => r.movie_id);
      return { saved, watchlistMovieIds };
    });
  }

  async resetAll(): Promise<void> {
    this.inTransaction(() => {
      this.db.exec(`
        DELETE FROM seat_locks;
        DELETE FROM bookings;
        DELETE FROM payment_orders;
        DELETE FROM idempotency_keys;
        DELETE FROM wallet_transactions;
        UPDATE wallet_state SET balance = 0 WHERE id = 1;
        DELETE FROM custom_movies;
        DELETE FROM movie_reviews;
        DELETE FROM watchlist;
      `);
    });
  }

  async close(): Promise<void> {
    try {
      this.db.close();
    } catch {
      // Ignore already-closed handle
    }
  }
}

/**
 * Production PostgreSQL transactional adapter using parameterized `pg` queries and row-level locking (`FOR UPDATE`).
 * Enabled automatically when `DATABASE_URL` is configured (or `SEAT_STORE_DRIVER=postgres`).
 */
export class PostgresSeatStoreAdapter implements SeatStoreAdapter {
  readonly driver: SeatStoreDriver = 'postgres';
  private pool!: Pool;
  private readonly connectionString: string;

  constructor(connectionString: string) {
    this.connectionString = connectionString;
  }

  async init(): Promise<void> {
    const pgMod = await import('pg');
    this.pool = new pgMod.Pool({
      connectionString: this.connectionString,
      max: Number(process.env.PG_POOL_MAX) || 10,
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
    });

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS seat_locks (
        movie_id TEXT NOT NULL,
        venue_id TEXT NOT NULL,
        date_id TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        seat_id TEXT NOT NULL,
        showtime_key TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('held', 'booked')),
        hold_id TEXT,
        booking_code TEXT,
        expires_at BIGINT,
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (movie_id, venue_id, date_id, time_slot, seat_id)
      );
      CREATE INDEX IF NOT EXISTS idx_pg_seat_locks_showtime ON seat_locks (showtime_key, status);
      CREATE INDEX IF NOT EXISTS idx_pg_seat_locks_hold ON seat_locks (hold_id);
      CREATE INDEX IF NOT EXISTS idx_pg_seat_locks_expires ON seat_locks (status, expires_at);

      CREATE TABLE IF NOT EXISTS bookings (
        booking_code TEXT PRIMARY KEY,
        showtime_key TEXT NOT NULL,
        movie_id TEXT NOT NULL,
        venue_id TEXT NOT NULL,
        date_id TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        status TEXT NOT NULL,
        payload_json JSONB NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payment_orders (
        order_id TEXT PRIMARY KEY,
        idempotency_key TEXT,
        consumed BOOLEAN NOT NULL DEFAULT FALSE,
        committed_booking_code TEXT,
        expires_at BIGINT NOT NULL,
        payload_json JSONB NOT NULL,
        created_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS idempotency_keys (
        scope TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        response_status INTEGER NOT NULL,
        response_json JSONB NOT NULL,
        created_at BIGINT NOT NULL,
        expires_at BIGINT NOT NULL,
        PRIMARY KEY (scope, idempotency_key)
      );

      CREATE TABLE IF NOT EXISTS wallet_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        balance INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO wallet_state (id, balance) VALUES (1, 0) ON CONFLICT (id) DO NOTHING;

      CREATE TABLE IF NOT EXISTS wallet_transactions (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        balance_after INTEGER NOT NULL,
        description TEXT NOT NULL,
        booking_code TEXT,
        created_at TEXT NOT NULL,
        seq BIGSERIAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS custom_movies (
        movie_id TEXT PRIMARY KEY,
        payload_json JSONB NOT NULL,
        created_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS movie_reviews (
        review_id TEXT PRIMARY KEY,
        movie_id TEXT NOT NULL,
        payload_json JSONB NOT NULL,
        created_at BIGINT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS watchlist (
        movie_id TEXT PRIMARY KEY,
        created_at BIGINT NOT NULL
      );
    `);
  }

  private async inTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  private async sweepExpired(client: PoolClient, now: number) {
    const holdsRes = await client.query(
      "DELETE FROM seat_locks WHERE status = 'held' AND expires_at IS NOT NULL AND expires_at <= $1",
      [now],
    );
    const ordersRes = await client.query(
      'DELETE FROM payment_orders WHERE consumed = FALSE AND expires_at <= $1',
      [now],
    );
    await client.query('DELETE FROM idempotency_keys WHERE expires_at <= $1', [now]);
    return {
      expiredHolds: holdsRes.rowCount ?? 0,
      expiredOrders: ordersRes.rowCount ?? 0,
    };
  }

  private async readWallet(client: PoolClient) {
    const bal = await client.query<{ balance: number }>('SELECT balance FROM wallet_state WHERE id = 1');
    const tx = await client.query<{
      id: string;
      type: WalletTransaction['type'];
      amount: number;
      balance_after: number;
      description: string;
      booking_code: string | null;
      created_at: string;
    }>(
      'SELECT id, type, amount, balance_after, description, booking_code, created_at FROM wallet_transactions ORDER BY seq DESC LIMIT 100',
    );
    return {
      walletBalance: Math.max(0, Number(bal.rows[0]?.balance ?? 0)),
      walletTransactions: tx.rows.map((r) => ({
        id: r.id,
        type: r.type,
        amount: Number(r.amount),
        balanceAfter: Number(r.balance_after),
        description: r.description,
        bookingCode: r.booking_code ?? undefined,
        createdAt: r.created_at,
      })),
    };
  }

  private async appendWalletTxn(
    client: PoolClient,
    type: WalletTransaction['type'],
    amount: number,
    description: string,
    bookingCode?: string,
  ): Promise<number> {
    const rounded = Math.max(0, Math.round(amount));
    const current = await client.query<{ balance: number }>(
      'SELECT balance FROM wallet_state WHERE id = 1 FOR UPDATE',
    );
    const nextBalance =
      type === 'debit'
        ? Math.max(0, Number(current.rows[0]?.balance ?? 0) - rounded)
        : Math.max(0, Number(current.rows[0]?.balance ?? 0) + rounded);
    if (rounded <= 0) return nextBalance;
    await client.query('UPDATE wallet_state SET balance = $1 WHERE id = 1', [nextBalance]);
    await client.query(
      'INSERT INTO wallet_transactions (id, type, amount, balance_after, description, booking_code, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [
        `wt_${crypto.randomBytes(6).toString('hex')}`,
        type,
        rounded,
        nextBalance,
        description,
        bookingCode ?? null,
        new Date().toISOString(),
      ],
    );
    return nextBalance;
  }

  private async readSeatMaps(client: PoolClient, now: number) {
    const res = await client.query<{
      showtime_key: string;
      seat_id: string;
      status: 'held' | 'booked';
      hold_id: string | null;
    }>(
      "SELECT showtime_key, seat_id, status, hold_id FROM seat_locks WHERE status = 'booked' OR (status = 'held' AND expires_at > $1)",
      [now],
    );
    const bookedByShowtime: Record<string, string[]> = {};
    const heldByShowtime: Record<string, string[]> = {};
    const holdIds = new Set<string>();
    for (const r of res.rows) {
      if (r.status === 'booked') {
        (bookedByShowtime[r.showtime_key] ??= []).push(r.seat_id);
      } else {
        (heldByShowtime[r.showtime_key] ??= []).push(r.seat_id);
        if (r.hold_id) holdIds.add(r.hold_id);
      }
    }
    return { bookedByShowtime, heldByShowtime, activeHoldsCount: holdIds.size };
  }

  async getHealth(): Promise<SeatStoreHealthSnapshot> {
    const now = Date.now();
    return this.inTransaction(async (client) => {
      await this.sweepExpired(client, now);
      const b = await client.query<{ cnt: string }>('SELECT COUNT(*) AS cnt FROM bookings');
      const m = await client.query<{ cnt: string }>('SELECT COUNT(*) AS cnt FROM custom_movies');
      const w = await client.query<{ balance: number }>('SELECT balance FROM wallet_state WHERE id = 1');
      const h = await client.query<{ cnt: string }>(
        "SELECT COUNT(DISTINCT hold_id) AS cnt FROM seat_locks WHERE status = 'held' AND expires_at > $1",
        [now],
      );
      return {
        dbDriver: this.driver,
        bookingsCount: Number(b.rows[0]?.cnt ?? 0),
        customMoviesCount: Number(m.rows[0]?.cnt ?? 0),
        walletBalance: Number(w.rows[0]?.balance ?? 0),
        activeHoldsCount: Number(h.rows[0]?.cnt ?? 0),
        holdDurationSeconds: SEAT_HOLD_TTL_SECONDS,
      };
    });
  }

  async getOccupancyState(now: number = Date.now()): Promise<OccupancyStateSnapshot> {
    return this.inTransaction(async (client) => {
      await this.sweepExpired(client, now);
      const maps = await this.readSeatMaps(client, now);
      const movies = await client.query<{ payload_json: MovieOption }>(
        'SELECT payload_json FROM custom_movies ORDER BY created_at DESC LIMIT 30',
      );
      const revRows = await client.query<{ movie_id: string; payload_json: MovieReview }>(
        'SELECT movie_id, payload_json FROM movie_reviews ORDER BY created_at DESC',
      );
      const rawReviews: Record<string, MovieReview[]> = {};
      for (const r of revRows.rows) {
        (rawReviews[r.movie_id] ??= []).length < 50 && rawReviews[r.movie_id].push(r.payload_json);
      }
      const watch = await client.query<{ movie_id: string }>(
        'SELECT movie_id FROM watchlist ORDER BY created_at DESC LIMIT 30',
      );
      return {
        bookedByShowtime: maps.bookedByShowtime,
        heldByShowtime: maps.heldByShowtime,
        customMovies: movies.rows.map((r) => r.payload_json),
        reviewsByMovie: toPublicReviews(rawReviews),
        watchlistMovieIds: watch.rows.map((r) => r.movie_id),
        dbDriver: this.driver,
        holdDurationSeconds: SEAT_HOLD_TTL_SECONDS,
        activeHoldsCount: maps.activeHoldsCount,
      };
    });
  }

  async getBookedSeatsByShowtime(showtimeKey: string): Promise<string[]> {
    const res = await this.pool.query<{ seat_id: string }>(
      "SELECT seat_id FROM seat_locks WHERE showtime_key = $1 AND status = 'booked'",
      [showtimeKey],
    );
    return res.rows.map((r) => r.seat_id);
  }

  async getAllBookedByShowtime(): Promise<Record<string, string[]>> {
    const res = await this.pool.query<{ showtime_key: string; seat_id: string }>(
      "SELECT showtime_key, seat_id FROM seat_locks WHERE status = 'booked'",
    );
    const out: Record<string, string[]> = {};
    for (const r of res.rows) {
      (out[r.showtime_key] ??= []).push(r.seat_id);
    }
    return out;
  }

  async getActiveHeldSeats(showtimeKey: string, excludeHoldId?: string | null, now = Date.now()) {
    return this.inTransaction(async (client) => {
      await this.sweepExpired(client, now);
      const res = excludeHoldId
        ? await client.query<{ seat_id: string }>(
            "SELECT seat_id FROM seat_locks WHERE showtime_key = $1 AND status = 'held' AND expires_at > $2 AND (hold_id IS NULL OR hold_id != $3)",
            [showtimeKey, now, excludeHoldId],
          )
        : await client.query<{ seat_id: string }>(
            "SELECT seat_id FROM seat_locks WHERE showtime_key = $1 AND status = 'held' AND expires_at > $2",
            [showtimeKey, now],
          );
      return res.rows.map((r) => r.seat_id);
    });
  }

  async acquireSeatHold(params: {
    movieId: string;
    venueId: string;
    dateId: string;
    timeSlot: string;
    seatIds: string[];
    holdId?: string | null;
    cloudBookedSeatIds?: string[];
    now?: number;
  }): Promise<AcquireHoldOutcome> {
    const now = params.now ?? Date.now();
    const showtimeKey = getShowtimeKey(params.venueId, params.movieId, params.dateId, params.timeSlot);
    const holdId = params.holdId?.trim() || `hold_${crypto.randomBytes(8).toString('hex')}`;
    const expiresAt = now + SEAT_HOLD_TTL_MS;
    const cloudSet = new Set(params.cloudBookedSeatIds ?? []);

    return this.inTransaction(async (client) => {
      await this.sweepExpired(client, now);

      const lockRes = await client.query<{
        seat_id: string;
        status: 'held' | 'booked';
        hold_id: string | null;
        expires_at: string | null;
      }>(
        'SELECT seat_id, status, hold_id, expires_at FROM seat_locks WHERE movie_id = $1 AND venue_id = $2 AND date_id = $3 AND time_slot = $4 AND seat_id = ANY($5::text[]) FOR UPDATE',
        [params.movieId, params.venueId, params.dateId, params.timeSlot, params.seatIds],
      );
      const rowMap = new Map(lockRes.rows.map((r) => [r.seat_id, r]));
      const conflicted = params.seatIds.filter((seatId) => {
        if (cloudSet.has(seatId)) return true;
        const row = rowMap.get(seatId);
        if (!row) return false;
        if (row.status === 'booked') return true;
        return Number(row.expires_at ?? 0) > now && row.hold_id !== holdId;
      });
      if (conflicted.length > 0) {
        return {
          ok: false as const,
          status: 409 as const,
          error: `Seats ${conflicted.join(', ')} are currently held or booked. Please choose different seats.`,
          conflictedSeats: conflicted,
        };
      }

      await client.query("DELETE FROM seat_locks WHERE status = 'held' AND hold_id = $1", [holdId]);
      for (const seatId of params.seatIds) {
        await client.query(
          `INSERT INTO seat_locks (movie_id, venue_id, date_id, time_slot, seat_id, showtime_key, status, hold_id, booking_code, expires_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,'held',$7,NULL,$8,$9)
           ON CONFLICT (movie_id, venue_id, date_id, time_slot, seat_id) DO UPDATE SET
             status = 'held', hold_id = EXCLUDED.hold_id, booking_code = NULL, expires_at = EXCLUDED.expires_at, updated_at = EXCLUDED.updated_at
           WHERE seat_locks.status = 'held'`,
          [params.movieId, params.venueId, params.dateId, params.timeSlot, seatId, showtimeKey, holdId, expiresAt, now],
        );
      }
      return { ok: true as const, holdId, showtimeKey, seatIds: params.seatIds, expiresAt, durationSeconds: SEAT_HOLD_TTL_SECONDS };
    });
  }

  async releaseSeatHold(holdId: string): Promise<{ releasedCount: number }> {
    const res = await this.pool.query("DELETE FROM seat_locks WHERE status = 'held' AND hold_id = $1", [holdId]);
    return { releasedCount: res.rowCount ?? 0 };
  }

  async expireHolds(now: number = Date.now()): Promise<ExpireHoldsOutcome> {
    return this.inTransaction(async (client) => {
      const swept = await this.sweepExpired(client, now);
      const active = await client.query<{ cnt: string }>(
        "SELECT COUNT(DISTINCT hold_id) AS cnt FROM seat_locks WHERE status = 'held' AND expires_at > $1",
        [now],
      );
      return {
        expiredCount: swept.expiredHolds,
        activeHolds: Number(active.rows[0]?.cnt ?? 0),
        expiredOrderCount: swept.expiredOrders,
      };
    });
  }

  async getIdempotencyRecord(scope: string, key: string, now = Date.now()): Promise<IdempotencyRecord | null> {
    await this.pool.query('DELETE FROM idempotency_keys WHERE expires_at <= $1', [now]);
    const res = await this.pool.query<{
      scope: string;
      idempotency_key: string;
      request_hash: string;
      response_status: number;
      response_json: Record<string, unknown>;
      created_at: string;
      expires_at: string;
    }>('SELECT * FROM idempotency_keys WHERE scope = $1 AND idempotency_key = $2', [scope, key]);
    const r = res.rows[0];
    if (!r) return null;
    return {
      scope: r.scope,
      idempotencyKey: r.idempotency_key,
      requestHash: r.request_hash,
      responseStatus: r.response_status,
      responseBody: r.response_json,
      createdAt: Number(r.created_at),
      expiresAt: Number(r.expires_at),
    };
  }

  async saveIdempotencyRecord(record: IdempotencyRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO idempotency_keys (scope, idempotency_key, request_hash, response_status, response_json, created_at, expires_at)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)
       ON CONFLICT (scope, idempotency_key) DO UPDATE SET
         request_hash = EXCLUDED.request_hash, response_status = EXCLUDED.response_status, response_json = EXCLUDED.response_json, expires_at = EXCLUDED.expires_at`,
      [record.scope, record.idempotencyKey, record.requestHash, record.responseStatus, JSON.stringify(record.responseBody), record.createdAt, record.expiresAt],
    );
  }

  async savePendingOrder(order: PendingPaymentOrderRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO payment_orders (order_id, idempotency_key, consumed, committed_booking_code, expires_at, payload_json, created_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)
       ON CONFLICT (order_id) DO UPDATE SET consumed = EXCLUDED.consumed, committed_booking_code = EXCLUDED.committed_booking_code, payload_json = EXCLUDED.payload_json`,
      [order.orderId, order.idempotencyKey ?? null, order.consumed, order.committedBookingCode ?? null, order.expiresAt, JSON.stringify(order), Date.now()],
    );
  }

  async getPendingOrder(orderId: string, now = Date.now()): Promise<PendingPaymentOrderRecord | null> {
    const res = await this.pool.query<{
      consumed: boolean;
      committed_booking_code: string | null;
      expires_at: string;
      payload_json: PendingPaymentOrderRecord;
    }>('SELECT consumed, committed_booking_code, expires_at, payload_json FROM payment_orders WHERE order_id = $1', [orderId]);
    const r = res.rows[0];
    if (!r) return null;
    if (!r.consumed && Number(r.expires_at) <= now) {
      await this.pool.query('DELETE FROM payment_orders WHERE order_id = $1', [orderId]);
      return null;
    }
    return { ...r.payload_json, consumed: r.consumed, committedBookingCode: r.committed_booking_code };
  }

  async commitBookingTransaction(params: CommitBookingParams): Promise<CommitBookingOutcome> {
    const now = Date.now();
    const showtimeKey = getShowtimeKey(params.venueId, params.movieId, params.dateId, params.timeSlot);
    const cloudSet = new Set(params.cloudBookedSeatIds ?? []);

    return this.inTransaction(async (client) => {
      await this.sweepExpired(client, now);

      const orderRes = await client.query<{
        consumed: boolean;
        committed_booking_code: string | null;
        payload_json: PendingPaymentOrderRecord;
      }>('SELECT consumed, committed_booking_code, payload_json FROM payment_orders WHERE order_id = $1 FOR UPDATE', [params.orderId]);
      const orderRow = orderRes.rows[0];
      if (orderRow && orderRow.consumed && orderRow.committed_booking_code) {
        const bRes = await client.query<{ payload_json: ConfirmedTicket }>(
          'SELECT payload_json FROM bookings WHERE booking_code = $1',
          [orderRow.committed_booking_code],
        );
        if (bRes.rows[0]) {
          const wallet = await this.readWallet(client);
          const maps = await this.readSeatMaps(client, now);
          return {
            ok: true as const,
            ticket: bRes.rows[0].payload_json,
            idempotentReplay: true,
            walletBalance: wallet.walletBalance,
            walletTransactions: wallet.walletTransactions,
            bookedByShowtime: maps.bookedByShowtime,
          };
        }
      }

      const balRes = await client.query<{ balance: number }>('SELECT balance FROM wallet_state WHERE id = 1 FOR UPDATE');
      const walletApplied = Math.max(0, Math.round(params.walletApplied));
      if (walletApplied > Number(balRes.rows[0]?.balance ?? 0)) {
        return {
          ok: false as const,
          status: 409 as const,
          error: `Insufficient CineVerse Cash Wallet balance (available ₹${balRes.rows[0]?.balance ?? 0}). Please retry checkout.`,
        };
      }

      const lockRes = await client.query<{
        seat_id: string;
        status: 'held' | 'booked';
        hold_id: string | null;
        expires_at: string | null;
      }>(
        'SELECT seat_id, status, hold_id, expires_at FROM seat_locks WHERE movie_id = $1 AND venue_id = $2 AND date_id = $3 AND time_slot = $4 AND seat_id = ANY($5::text[]) FOR UPDATE',
        [params.movieId, params.venueId, params.dateId, params.timeSlot, params.seatIds],
      );
      const rowMap = new Map(lockRes.rows.map((r) => [r.seat_id, r]));
      const conflicted = params.seatIds.filter((seatId) => {
        if (cloudSet.has(seatId)) return true;
        const row = rowMap.get(seatId);
        if (!row) return false;
        if (row.status === 'booked') return true;
        return Number(row.expires_at ?? 0) > now && row.hold_id !== params.excludeHoldId;
      });
      if (conflicted.length > 0) {
        return {
          ok: false as const,
          status: 409 as const,
          error: `Seats ${conflicted.join(', ')} were just booked or held by another guest. Please choose different seats.`,
          conflictedSeats: conflicted,
        };
      }

      if (params.excludeHoldId) {
        await client.query("DELETE FROM seat_locks WHERE status = 'held' AND hold_id = $1", [params.excludeHoldId]);
      }
      for (const seatId of params.seatIds) {
        await client.query(
          `INSERT INTO seat_locks (movie_id, venue_id, date_id, time_slot, seat_id, showtime_key, status, hold_id, booking_code, expires_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,'booked',NULL,$7,NULL,$8)
           ON CONFLICT (movie_id, venue_id, date_id, time_slot, seat_id) DO UPDATE SET
             status = 'booked', hold_id = NULL, booking_code = EXCLUDED.booking_code, expires_at = NULL, updated_at = EXCLUDED.updated_at`,
          [params.movieId, params.venueId, params.dateId, params.timeSlot, seatId, showtimeKey, params.ticket.bookingCode, now],
        );
      }

      await client.query(
        'INSERT INTO bookings (booking_code, showtime_key, movie_id, venue_id, date_id, time_slot, status, payload_json, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)',
        [params.ticket.bookingCode, showtimeKey, params.movieId, params.venueId, params.dateId, params.timeSlot, params.ticket.status ?? 'confirmed', JSON.stringify(params.ticket), params.ticket.issuedAt],
      );

      if (walletApplied > 0) {
        await this.appendWalletTxn(client, 'debit', walletApplied, `Applied to booking ${params.ticket.bookingCode}`, params.ticket.bookingCode);
      }
      if (params.cashbackEarned > 0) {
        await this.appendWalletTxn(client, 'cashback', params.cashbackEarned, `5% CineVerse Cashback for ${params.ticket.bookingCode}`, params.ticket.bookingCode);
      }
      if (orderRow) {
        const updatedOrder = { ...orderRow.payload_json, consumed: true, committedBookingCode: params.ticket.bookingCode };
        await client.query('UPDATE payment_orders SET consumed = TRUE, committed_booking_code = $1, payload_json = $2::jsonb WHERE order_id = $3', [
          params.ticket.bookingCode,
          JSON.stringify(updatedOrder),
          params.orderId,
        ]);
      }

      const wallet = await this.readWallet(client);
      const maps = await this.readSeatMaps(client, now);

      if (params.idempotencyKey && params.idempotencyScope && params.idempotencyHash) {
        await client.query(
          `INSERT INTO idempotency_keys (scope, idempotency_key, request_hash, response_status, response_json, created_at, expires_at)
           VALUES ($1,$2,$3,201,$4::jsonb,$5,$6)
           ON CONFLICT (scope, idempotency_key) DO UPDATE SET response_json = EXCLUDED.response_json, expires_at = EXCLUDED.expires_at`,
          [
            params.idempotencyScope,
            params.idempotencyKey,
            params.idempotencyHash,
            JSON.stringify({
              ticket: params.ticket,
              bookedByShowtime: maps.bookedByShowtime,
              walletBalance: wallet.walletBalance,
              walletTransactions: wallet.walletTransactions,
            }),
            now,
            now + IDEMPOTENCY_TTL_MS,
          ],
        );
      }

      return {
        ok: true as const,
        ticket: params.ticket,
        idempotentReplay: false,
        walletBalance: wallet.walletBalance,
        walletTransactions: wallet.walletTransactions,
        bookedByShowtime: maps.bookedByShowtime,
      };
    });
  }

  async cancelBookingTransaction(params: CancelBookingParams) {
    const now = Date.now();
    return this.inTransaction(async (client) => {
      const res = await client.query<{ payload_json: ConfirmedTicket }>(
        'SELECT payload_json FROM bookings WHERE UPPER(booking_code) = UPPER($1) FOR UPDATE',
        [params.bookingCode],
      );
      const ticket = res.rows[0]?.payload_json;
      if (!ticket) {
        return { ok: false as const, status: 404 as const, error: `Booking "${params.bookingCode}" not found.` };
      }
      const updatedTicket: ConfirmedTicket = {
        ...ticket,
        status: 'cancelled',
        cancelledAt: params.cancelledAt,
        refundMethod: params.refundMethod,
        refundAmount: params.refundAmount,
        refundStatus: params.refundMethod === 'wallet' ? 'credited_to_wallet' : 'refund_initiated',
        transferCode: null,
        transferStatus: ticket.transferStatus === 'pending' ? 'revoked' : ticket.transferStatus,
      };
      for (const seat of ticket.seats) {
        await client.query(
          "DELETE FROM seat_locks WHERE movie_id = $1 AND venue_id = $2 AND date_id = $3 AND time_slot = $4 AND seat_id = $5 AND status = 'booked' AND booking_code = $6",
          [ticket.movieId, ticket.venueId, ticket.dateId, ticket.showtime, seat.id, ticket.bookingCode],
        );
      }
      await client.query('UPDATE bookings SET status = $1, payload_json = $2::jsonb WHERE booking_code = $3', [
        'cancelled',
        JSON.stringify(updatedTicket),
        ticket.bookingCode,
      ]);
      if (params.refundMethod === 'wallet' && params.refundAmount > 0) {
        await this.appendWalletTxn(client, 'refund', params.refundAmount, `Instant refund for cancelled pass ${ticket.bookingCode}`, ticket.bookingCode);
      }
      const wallet = await this.readWallet(client);
      const maps = await this.readSeatMaps(client, now);
      return { ok: true as const, ticket: updatedTicket, walletBalance: wallet.walletBalance, walletTransactions: wallet.walletTransactions, bookedByShowtime: maps.bookedByShowtime };
    });
  }

  async listBookings(): Promise<ConfirmedTicket[]> {
    const res = await this.pool.query<{ payload_json: ConfirmedTicket }>(
      'SELECT payload_json FROM bookings ORDER BY created_at DESC LIMIT 200',
    );
    return res.rows.map((r) => r.payload_json);
  }

  async getBookingByCode(bookingCode: string): Promise<ConfirmedTicket | null> {
    const res = await this.pool.query<{ payload_json: ConfirmedTicket }>(
      'SELECT payload_json FROM bookings WHERE UPPER(booking_code) = UPPER($1)',
      [bookingCode],
    );
    return res.rows[0]?.payload_json ?? null;
  }

  async updateBooking(ticket: ConfirmedTicket): Promise<ConfirmedTicket> {
    await this.pool.query('UPDATE bookings SET status = $1, payload_json = $2::jsonb WHERE booking_code = $3', [
      ticket.status ?? 'confirmed',
      JSON.stringify(ticket),
      ticket.bookingCode,
    ]);
    return ticket;
  }

  async getWalletState() {
    return this.inTransaction((client) => this.readWallet(client));
  }

  async listCustomMovies(): Promise<MovieOption[]> {
    const res = await this.pool.query<{ payload_json: MovieOption }>(
      'SELECT payload_json FROM custom_movies ORDER BY created_at DESC LIMIT 30',
    );
    return res.rows.map((r) => r.payload_json);
  }

  async saveCustomMovie(movie: MovieOption): Promise<MovieOption[]> {
    await this.pool.query(
      'INSERT INTO custom_movies (movie_id, payload_json, created_at) VALUES ($1,$2::jsonb,$3) ON CONFLICT (movie_id) DO UPDATE SET payload_json = EXCLUDED.payload_json',
      [movie.id, JSON.stringify(movie), Date.now()],
    );
    return this.listCustomMovies();
  }

  async getReviewsByMovie(): Promise<Record<string, MovieReview[]>> {
    const res = await this.pool.query<{ movie_id: string; payload_json: MovieReview }>(
      'SELECT movie_id, payload_json FROM movie_reviews ORDER BY created_at DESC',
    );
    const out: Record<string, MovieReview[]> = {};
    for (const r of res.rows) {
      if (!out[r.movie_id]) out[r.movie_id] = [];
      if (out[r.movie_id].length < 50) out[r.movie_id].push(r.payload_json);
    }
    return out;
  }

  async getReviewsForMovie(movieId: string): Promise<MovieReview[]> {
    const res = await this.pool.query<{ payload_json: MovieReview }>(
      'SELECT payload_json FROM movie_reviews WHERE movie_id = $1 ORDER BY created_at DESC LIMIT 50',
      [movieId],
    );
    return res.rows.map((r) => r.payload_json);
  }

  async saveMovieReview(review: MovieReview): Promise<Record<string, MovieReview[]>> {
    await this.pool.query(
      'INSERT INTO movie_reviews (review_id, movie_id, payload_json, created_at) VALUES ($1,$2,$3::jsonb,$4)',
      [review.id, review.movieId, JSON.stringify(review), Date.now()],
    );
    return this.getReviewsByMovie();
  }

  async toggleWatchlist(movieId: string) {
    return this.inTransaction(async (client) => {
      const existing = await client.query('SELECT movie_id FROM watchlist WHERE movie_id = $1', [movieId]);
      let saved: boolean;
      if ((existing.rowCount ?? 0) > 0) {
        await client.query('DELETE FROM watchlist WHERE movie_id = $1', [movieId]);
        saved = false;
      } else {
        await client.query('INSERT INTO watchlist (movie_id, created_at) VALUES ($1,$2)', [movieId, Date.now()]);
        saved = true;
      }
      const list = await client.query<{ movie_id: string }>(
        'SELECT movie_id FROM watchlist ORDER BY created_at DESC LIMIT 30',
      );
      return { saved, watchlistMovieIds: list.rows.map((r) => r.movie_id) };
    });
  }

  async resetAll(): Promise<void> {
    await this.pool.query(`
      TRUNCATE seat_locks, bookings, payment_orders, idempotency_keys, wallet_transactions, custom_movies, movie_reviews, watchlist;
      UPDATE wallet_state SET balance = 0 WHERE id = 1;
    `);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export async function createSeatStoreAdapter(
  env: NodeJS.ProcessEnv = process.env,
  defaultDataDir: string,
): Promise<SeatStoreAdapter> {
  const requested = (env.SEAT_STORE_DRIVER || '').trim().toLowerCase();
  const databaseUrl = (env.DATABASE_URL || '').trim();

  if (requested === 'postgres' || (!requested && databaseUrl)) {
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required when SEAT_STORE_DRIVER=postgres.');
    }
    const pgAdapter = new PostgresSeatStoreAdapter(databaseUrl);
    await pgAdapter.init();
    return pgAdapter;
  }

  if (requested === 'firestore') {
    throw new Error(
      'Server-side Firestore Admin transactions require a user-owned Firebase project with IAM access. Use SEAT_STORE_DRIVER=postgres (with DATABASE_URL) or sqlite for server-side ACID transactions; client-side Firestore per-seat transactions remain active automatically.',
    );
  }

  const configuredPath = (env.SEAT_LOCK_DB_PATH || '').trim();
  const dbPath =
    configuredPath === ':memory:'
      ? ':memory:'
      : configuredPath
        ? path.resolve(configuredPath)
        : path.resolve(defaultDataDir, 'cineverse.sqlite');

  const sqliteAdapter = new SqliteSeatStoreAdapter(dbPath);
  await sqliteAdapter.init();
  return sqliteAdapter;
}
