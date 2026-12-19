import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { MOVIES, SHOWTIMES, VENUES, getLocalDateKey, type MovieOption, type ShowtimeOption } from './src/data/movies.ts';
import { calculateBoxOfficeAnalytics } from './src/utils/analytics.ts';
import type { ReclineMode } from './src/utils/cameraPresets.ts';
import {
  buildSmartConciergeRecommendations,
  type ConciergeRecommendation,
} from './src/utils/concierge.ts';
import {
  resolvePaymentProvider,
  type PaymentProviderId,
} from './src/lib/paymentAdapter.ts';
import {
  buildProgrammedMovieOption,
  calculateRefundBreakdown,
  calculateReviewSummary,
  calculateWalletCashback,
  checkCancellationEligibility,
  computeWalletApplication,
  evaluateGateScan,
  generateTransferCode,
  validateMovieReviewInput,
  validateProgrammedMovie,
  validateTransferClaimRecipient,
  type CustomMovieInput,
  type MovieReview,
  type WalletTransaction,
} from './src/utils/operations.ts';
import {
  FOOD_ADDONS,
  calculateBookingSummary,
  evaluatePromoCode,
  generateBookingCode,
  generatePickupCode,
  generateSeats,
  getShowtimeKey,
  resolveAddonSelections,
  validateGuestForm,
  type ConfirmedTicket,
  type GuestDetails,
} from './src/utils/seating.ts';

const VALID_SEAT_ID_RE = /^[A-L](?:[1-9]|1[0-8])$/;
const VALID_ADDON_IDS = new Set(FOOD_ADDONS.map((a) => a.id));
const VALID_RECLINES = new Set<ReclineMode>(['upright', 'lounge', 'full']);
const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes
const ORDER_TTL_MS = 15 * 60 * 1000; // 15 minutes

// Ephemeral CSPRNG fallback signing key used only when PAYMENT_SIGNING_SECRET is unset
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '.cineverse-data');
const STORE_PATH = path.resolve(DATA_DIR, 'bookings-store.json');

interface PersistedStore {
  bookedByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  customMovies: MovieOption[];
  reviewsByMovie: Record<string, MovieReview[]>;
  watchlistMovieIds: string[];
}

interface SeatHoldRecord {
  holdId: string;
  showtimeKey: string;
  seatIds: string[];
  expiresAt: number;
}

interface PendingPaymentOrder {
  orderId: string;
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
}

function emptyStore(): PersistedStore {
  return {
    bookedByShowtime: {},
    bookings: [],
    walletBalance: 0,
    walletTransactions: [],
    customMovies: [],
    reviewsByMovie: {},
    watchlistMovieIds: [],
  };
}

function ensureStorePath(): string {
  if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid persistence directory path');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return STORE_PATH;
}

function loadStore(): PersistedStore {
  try {
    const filePath = ensureStorePath();
    if (!fs.existsSync(filePath)) {
      return emptyStore();
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    return {
      bookedByShowtime:
        parsed.bookedByShowtime && typeof parsed.bookedByShowtime === 'object'
          ? parsed.bookedByShowtime
          : {},
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      walletBalance:
        typeof parsed.walletBalance === 'number' && Number.isFinite(parsed.walletBalance)
          ? Math.max(0, Math.round(parsed.walletBalance))
          : 0,
      walletTransactions: Array.isArray(parsed.walletTransactions)
        ? parsed.walletTransactions
        : [],
      customMovies: Array.isArray(parsed.customMovies) ? parsed.customMovies : [],
      reviewsByMovie:
        parsed.reviewsByMovie && typeof parsed.reviewsByMovie === 'object'
          ? parsed.reviewsByMovie
          : {},
      watchlistMovieIds: Array.isArray(parsed.watchlistMovieIds)
        ? parsed.watchlistMovieIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(store: PersistedStore): void {
  const filePath = ensureStorePath();
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempPath, filePath);
}

function sanitizeSeatIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(raw.filter((id): id is string => typeof id === 'string' && VALID_SEAT_ID_RE.test(id))),
  );
}

function sanitizeAddons(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (VALID_ADDON_IDS.has(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[k] = Math.min(10, Math.floor(v));
    }
  }
  return out;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '64kb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf-8');
      },
    }),
  );

  const signingSecret = (process.env.PAYMENT_SIGNING_SECRET || '').trim() || EPHEMERAL_SIGNING_SECRET;
  const paymentProvider = resolvePaymentProvider(process.env, EPHEMERAL_SIGNING_SECRET);

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ error: 'Malformed JSON request body.' });
        return;
      }
      next(err);
    },
  );

  let store: PersistedStore = loadStore();
  const seatHolds = new Map<string, SeatHoldRecord>();
  const pendingOrders = new Map<string, PendingPaymentOrder>();

  const findMovieById = (movieId: string): MovieOption | undefined =>
    MOVIES.find((m) => m.id === movieId) ?? store.customMovies.find((m) => m.id === movieId);

  const pruneExpired = () => {
    const now = Date.now();
    for (const [holdId, hold] of seatHolds.entries()) {
      if (hold.expiresAt <= now) seatHolds.delete(holdId);
    }
    for (const [orderId, order] of pendingOrders.entries()) {
      if (order.expiresAt <= now) {
        pendingOrders.delete(orderId);
      }
    }
  };

  const getHeldSeatsExcluding = (showtimeKey: string, excludeHoldId?: string | null): string[] => {
    pruneExpired();
    const out = new Set<string>();
    for (const hold of seatHolds.values()) {
      if (hold.showtimeKey === showtimeKey && hold.holdId !== excludeHoldId) {
        for (const id of hold.seatIds) out.add(id);
      }
    }
    return Array.from(out);
  };

  const appendWalletTxn = (
    type: WalletTransaction['type'],
    amount: number,
    description: string,
    bookingCode?: string,
  ): void => {
    const rounded = Math.max(0, Math.round(amount));
    if (rounded <= 0) return;
    if (type === 'debit') {
      store.walletBalance = Math.max(0, store.walletBalance - rounded);
    } else {
      store.walletBalance = Math.max(0, store.walletBalance + rounded);
    }
    const txn: WalletTransaction = {
      id: `wt_${crypto.randomBytes(6).toString('hex')}`,
      type,
      amount: rounded,
      balanceAfter: store.walletBalance,
      description,
      bookingCode,
      createdAt: new Date().toISOString(),
    };
    store.walletTransactions = [txn, ...store.walletTransactions].slice(0, 100);
  };

  const signWalletOrder = (orderId: string, txnRef: string, showtimeKey: string, walletApplied: number): string => {
    const payload = `wallet|${orderId}|${txnRef}|${showtimeKey}|${walletApplied}`;
    return crypto.createHmac('sha256', signingSecret).update(payload).digest('hex');
  };

  const commitTicket = (input: {
    venueId: string;
    movieId: string;
    dateId: string;
    dateLabel: string;
    showtime: string;
    seatIds: string[];
    reclineMode: ReclineMode;
    addonQuantities: Record<string, number>;
    promoCode?: string | null;
    refundShieldEnabled?: boolean;
    guest: GuestDetails;
    paymentMethod: string;
    paymentDetailsLabel?: string;
    paymentOrderId?: string;
    paymentId?: string;
    paymentProvider?: PaymentProviderId | 'cineverse_wallet';
    paymentMode?: 'live' | 'sandbox';
    walletApplied?: number;
    cloudBookedSeatIds?: string[];
    excludeHoldId?: string | null;
  }):
    | { ok: true; ticket: ConfirmedTicket }
    | { ok: false; status: number; error: string; conflictedSeats?: string[] } => {
    const venue = VENUES.find((v) => v.id === input.venueId);
    const movie = findMovieById(input.movieId);
    if (!venue || !movie) {
      return { ok: false, status: 400, error: 'Selected venue or movie is invalid.' };
    }

    const walletApplied = Math.max(0, Math.round(input.walletApplied ?? 0));
    if (walletApplied > store.walletBalance) {
      return {
        ok: false,
        status: 409,
        error: `Insufficient CineVerse Cash Wallet balance (available ₹${store.walletBalance}). Please retry checkout.`,
      };
    }

    const showtimeKey = getShowtimeKey(venue.id, movie.id, input.dateId, input.showtime);
    const heldByOthers = getHeldSeatsExcluding(showtimeKey, input.excludeHoldId);
    const existingExtra = new Set([
      ...(store.bookedByShowtime[showtimeKey] ?? []),
      ...(input.cloudBookedSeatIds ?? []),
      ...heldByOthers,
    ]);

    const auditoriumSeats = generateSeats(
      venue.id,
      movie.id,
      input.dateId,
      input.showtime,
      existingExtra,
    );
    const seatLookup = new Map(auditoriumSeats.map((s) => [s.id, s]));
    const conflictedSeats = input.seatIds.filter((id) => {
      const seat = seatLookup.get(id);
      return !seat || seat.isBooked;
    });

    if (conflictedSeats.length > 0) {
      return {
        ok: false,
        status: 409,
        error: `Seats ${conflictedSeats.join(', ')} were just booked or held by another guest. Please choose different seats.`,
        conflictedSeats,
      };
    }

    const bookedSeats = input.seatIds.map((id) => seatLookup.get(id)!);
    const addons = resolveAddonSelections(input.addonQuantities);
    const summary = calculateBookingSummary(
      bookedSeats,
      input.addonQuantities,
      input.promoCode,
      Boolean(input.refundShieldEnabled),
    );
    const bookingCode = generateBookingCode(venue.id, movie.id, input.showtime, input.seatIds);
    const pickupCode = addons.length > 0 ? generatePickupCode(bookingCode) : undefined;
    const cashbackEarned = calculateWalletCashback(summary);

    const ticket: ConfirmedTicket = {
      bookingCode,
      showtimeKey,
      venueId: venue.id,
      venueName: venue.name,
      cityName: venue.cityName,
      audiNumber: venue.audiNumber,
      hallName: venue.hallName,
      movieId: movie.id,
      movieTitle: movie.title,
      dateId: input.dateId,
      dateLabel: input.dateLabel || input.dateId,
      showtime: input.showtime,
      seats: bookedSeats,
      reclineMode: input.reclineMode,
      addons,
      pickupCode,
      summary,
      guest: input.guest,
      paymentMethod: input.paymentMethod,
      paymentDetailsLabel: input.paymentDetailsLabel,
      paymentOrderId: input.paymentOrderId,
      paymentId: input.paymentId,
      paymentProvider: input.paymentProvider,
      paymentMode: input.paymentMode,
      issuedAt: new Date().toISOString(),
      status: 'confirmed',
      walletAmountUsed: walletApplied,
      cashbackEarned,
      transferStatus: 'none',
      refundShieldEnabled: Boolean(summary.refundShieldEnabled),
      refundShieldFee: summary.refundShieldFee ?? 0,
    };

    if (input.excludeHoldId) {
      seatHolds.delete(input.excludeHoldId);
    }

    store.bookedByShowtime = {
      ...store.bookedByShowtime,
      [showtimeKey]: Array.from(
        new Set([...(store.bookedByShowtime[showtimeKey] ?? []), ...input.seatIds]),
      ),
    };
    store.bookings = [ticket, ...store.bookings].slice(0, 200);

    if (walletApplied > 0) {
      appendWalletTxn('debit', walletApplied, `Applied to booking ${bookingCode}`, bookingCode);
    }
    if (cashbackEarned > 0) {
      appendWalletTxn(
        'cashback',
        cashbackEarned,
        `5% CineVerse Cashback for ${bookingCode}`,
        bookingCode,
      );
    }

    saveStore(store);

    return { ok: true, ticket };
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      bookingsCount: store.bookings.length,
      customMoviesCount: store.customMovies.length,
      walletBalance: store.walletBalance,
      paymentMode: paymentProvider.mode,
      paymentProvider: paymentProvider.id,
      paymentProviderLabel: paymentProvider.displayName,
    });
  });

  app.get('/api/state', (_req, res) => {
    pruneExpired();
    res.json({
      bookedByShowtime: store.bookedByShowtime,
      bookings: store.bookings,
      walletBalance: store.walletBalance,
      walletTransactions: store.walletTransactions,
      customMovies: store.customMovies,
      reviewsByMovie: store.reviewsByMovie,
      watchlistMovieIds: store.watchlistMovieIds,
      paymentMode: paymentProvider.mode,
      paymentProvider: paymentProvider.id,
      paymentProviderLabel: paymentProvider.displayName,
    });
  });

  app.get('/api/wallet', (_req, res) => {
    res.json({
      walletBalance: store.walletBalance,
      walletTransactions: store.walletTransactions,
    });
  });

  app.get('/api/movies', (_req, res) => {
    res.json({ customMovies: store.customMovies });
  });

  // Partner Programming: publish a new movie or special screening into live inventory
  app.post('/api/movies', (req, res) => {
    const body = (req.body ?? {}) as Partial<CustomMovieInput>;
    const input: CustomMovieInput = {
      title: typeof body.title === 'string' ? body.title.trim() : '',
      language: typeof body.language === 'string' ? body.language.trim() : '',
      format: typeof body.format === 'string' ? body.format.trim() : '',
      rating: typeof body.rating === 'string' ? body.rating.trim() : '',
      venueTier:
        body.venueTier === 'Local Multiplex' ||
        body.venueTier === 'Premium Recliner' ||
        body.venueTier === 'Luxury Mall Lounge' ||
        body.venueTier === 'All Tiers'
          ? body.venueTier
          : 'All Tiers',
      showtime: typeof body.showtime === 'string' ? body.showtime.trim() : '',
      runtime: typeof body.runtime === 'string' ? body.runtime.trim() : undefined,
      genre: typeof body.genre === 'string' ? body.genre.trim() : undefined,
      synopsis: typeof body.synopsis === 'string' ? body.synopsis.trim() : undefined,
    };

    const validation = validateProgrammedMovie(input);
    if (!validation.ok) {
      res.status(400).json({ error: Object.values(validation.errors)[0], errors: validation.errors });
      return;
    }

    const movie = buildProgrammedMovieOption(input, crypto.randomBytes(2).toString('hex'));
    store.customMovies = [movie, ...store.customMovies].slice(0, 30);
    saveStore(store);

    res.status(201).json({ movie, customMovies: store.customMovies });
  });

  // Verified Viewer Ratings & Reviews
  app.get('/api/movies/:movieId/reviews', (req, res) => {
    const movieId = String(req.params.movieId ?? '').trim();
    const reviews = store.reviewsByMovie[movieId] ?? [];
    res.json({ movieId, reviews, summary: calculateReviewSummary(reviews) });
  });

  app.post('/api/movies/:movieId/reviews', (req, res) => {
    const movieId = String(req.params.movieId ?? '').trim();
    const movie = findMovieById(movieId);
    if (!movie) {
      res.status(404).json({ error: 'Movie not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const reviewerName = typeof body.reviewerName === 'string' ? body.reviewerName.trim().slice(0, 60) : '';
    const rating = Number(body.rating);
    const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 300) : '';
    const bookingCodeInput =
      typeof body.bookingCode === 'string' ? body.bookingCode.trim().toUpperCase() : '';

    const check = validateMovieReviewInput({ reviewerName, rating, comment });
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    // Server-side verification: grant Verified Ticket Buyer badge ONLY if an active/checked-in booking exists
    const matchedBooking = store.bookings.find(
      (b) =>
        b.movieId === movieId &&
        b.status !== 'cancelled' &&
        (bookingCodeInput
          ? b.bookingCode.toUpperCase() === bookingCodeInput
          : b.guest.fullName.trim().toLowerCase() === reviewerName.toLowerCase()),
    );

    const review: MovieReview = {
      id: `rev_${crypto.randomBytes(6).toString('hex')}`,
      movieId,
      reviewerName,
      rating: Math.round(rating),
      comment,
      isVerifiedBuyer: Boolean(matchedBooking),
      bookingCode: matchedBooking?.bookingCode,
      createdAt: new Date().toISOString(),
    };

    const existing = store.reviewsByMovie[movieId] ?? [];
    const updated = [review, ...existing].slice(0, 50);
    store.reviewsByMovie = {
      ...store.reviewsByMovie,
      [movieId]: updated,
    };
    saveStore(store);

    res.status(201).json({
      review,
      reviews: updated,
      reviewsByMovie: store.reviewsByMovie,
      summary: calculateReviewSummary(updated),
    });
  });

  // Watchlist / Remind Me toggle
  app.post('/api/watchlist/toggle', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const movieId = typeof body.movieId === 'string' ? body.movieId.trim() : '';
    if (!movieId || !findMovieById(movieId)) {
      res.status(400).json({ error: 'Invalid movie ID for watchlist.' });
      return;
    }
    const exists = store.watchlistMovieIds.includes(movieId);
    store.watchlistMovieIds = exists
      ? store.watchlistMovieIds.filter((id) => id !== movieId)
      : [movieId, ...store.watchlistMovieIds].slice(0, 30);
    saveStore(store);
    res.json({
      movieId,
      saved: !exists,
      watchlistMovieIds: store.watchlistMovieIds,
    });
  });

  // Server-side AI Cinema Concierge & Smart Seat Matchmaker (@google/genai)
  app.post('/api/ai/concierge', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 400) : '';
    const defaultCityId =
      typeof body.cityId === 'string' && body.cityId.trim() ? body.cityId.trim() : 'bengaluru';
    const dateId =
      typeof body.dateId === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateId.trim())
        ? body.dateId.trim()
        : getLocalDateKey(new Date());

    if (!query || query.length < 2) {
      res.status(400).json({ error: 'Ask the concierge a question about movies, budget, or seats.' });
      return;
    }

    const allMovies = [...store.customMovies, ...MOVIES];
    const smartFallback = buildSmartConciergeRecommendations({
      query,
      movies: allMovies,
      dateId,
      defaultCityId,
      bookedByShowtime: store.bookedByShowtime,
    });

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const hasRealKey = apiKey.length > 0 && apiKey !== 'MY_GEMINI_API_KEY';

    if (!hasRealKey) {
      res.json(smartFallback);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const catalogSummary = allMovies.map((m) => ({
        id: m.id,
        title: m.title,
        genre: m.genre,
        format: m.format,
        languages: m.languages,
        rating: m.rating,
      }));
      const venuesSummary = VENUES.map((v) => ({
        id: v.id,
        cityId: v.cityId,
        cityName: v.cityName,
        name: v.shortName,
        tier: v.tierBadge,
        stdPrice: v.pricing.frontStandardPrice,
        reclinerPrice: v.pricing.reclinerRowLPrice,
      }));

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are CineVerse AI Concierge for an Indian 3D multiplex booking platform. Use only INR (₹), never $. Pick up to 3 real movieId/venueId/showtime combinations from the provided catalog and verified candidate options that best match the user request. Keep explanations concise and enthusiastic.',
        input: JSON.stringify({
          userQuery: query,
          defaultCityId,
          dateId,
          showtimes: SHOWTIMES,
          movies: catalogSummary,
          venues: venuesSummary,
          availableAddons: FOOD_ADDONS.map((a) => ({ id: a.id, name: a.name, price: a.price })),
          verifiedCandidatePlans: smartFallback.recommendations,
        }),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: { type: 'string' },
              recommendations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    movieId: { type: 'string' },
                    venueId: { type: 'string' },
                    showtime: { type: 'string' },
                    reason: { type: 'string' },
                    sightlineTip: { type: 'string' },
                    includeSnacks: { type: 'boolean' },
                    groupSize: { type: 'integer' },
                  },
                  required: ['movieId', 'venueId', 'showtime', 'reason', 'sightlineTip'],
                },
              },
            },
            required: ['reply', 'recommendations'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.json(smartFallback);
        return;
      }

      const parsed = JSON.parse(rawJson) as {
        reply?: string;
        recommendations?: Array<{
          movieId?: string;
          venueId?: string;
          showtime?: string;
          reason?: string;
          sightlineTip?: string;
          includeSnacks?: boolean;
          groupSize?: number;
        }>;
      };

      const validatedRecs: ConciergeRecommendation[] = [];
      for (const item of parsed.recommendations ?? []) {
        if (validatedRecs.length >= 3) break;
        const movie = allMovies.find((m) => m.id === item.movieId);
        const venue = VENUES.find((v) => v.id === item.venueId);
        const showtime = SHOWTIMES.find((s) => s === item.showtime) ?? '06:30 PM';
        if (!movie || !venue) continue;

        const groupSize = Math.max(1, Math.min(4, Math.round(item.groupSize ?? 2)));
        const showKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);
        const seats = generateSeats(
          venue.id,
          movie.id,
          dateId,
          showtime,
          new Set(store.bookedByShowtime[showKey] ?? []),
        );
        const centerSeats = seats
          .filter((s) => !s.isBooked && s.block === 'center' && s.rowIndex >= 5 && s.rowIndex <= 9)
          .slice(0, groupSize);
        const pickedSeats =
          centerSeats.length >= groupSize
            ? centerSeats
            : seats.filter((s) => !s.isBooked).slice(0, groupSize);
        if (pickedSeats.length === 0) continue;

        const addonQuantities: Record<string, number> = item.includeSnacks
          ? { 'salted-popcorn': 1 }
          : {};
        const promoCode = item.includeSnacks ? 'POPCORN50' : null;
        const summary = calculateBookingSummary(pickedSeats, addonQuantities, promoCode);

        const matchingCandidate = smartFallback.recommendations.find(
          (c) => c.movieId === movie.id && c.venueId === venue.id && c.showtime === showtime,
        );
        const seatIds = pickedSeats.map((s) => s.id);
        const addonsLabel = item.includeSnacks ? 'Classic Salted Popcorn × 1' : null;
        const verifiedReason = `${movie.genre} in ${movie.format} (${movie.languages[0]}) at ₹${summary.total.toLocaleString('en-IN')}${addonsLabel ? ` with ${addonsLabel} & ${promoCode}` : ''}.`;
        const verifiedSightline = `Center-block Row ${pickedSeats[0].row} (${seatIds.join(', ')}) aligns squarely with the acoustic & laser sweet spot.`;

        validatedRecs.push({
          id: `gem_${movie.id}_${venue.id}_${showtime.replace(/\s+/g, '')}`,
          movieId: movie.id,
          movieTitle: movie.title,
          movieFormat: movie.format,
          cityId: venue.cityId,
          cityName: venue.cityName,
          venueId: venue.id,
          venueName: venue.shortName,
          venueTier: venue.tierBadge,
          dateId,
          showtime: showtime as ShowtimeOption,
          seatIds,
          addonQuantities,
          addonsLabel,
          promoCode,
          estimatedTotal: summary.total,
          reason: matchingCandidate?.reason && addonsLabel === matchingCandidate.addonsLabel
            ? `${movie.genre} in ${movie.format} (${movie.languages[0]}) — ${addonsLabel ? `${addonsLabel} + ${promoCode} at ` : ''}₹${summary.total.toLocaleString('en-IN')} total.`
            : verifiedReason,
          sightlineTip: verifiedSightline,
        });
      }

      if (validatedRecs.length === 0) {
        res.json(smartFallback);
        return;
      }

      const verifiedPrices = validatedRecs.map((r) => `₹${r.estimatedTotal.toLocaleString('en-IN')}`);
      const replyText = String(parsed.reply || smartFallback.reply)
        .replace(/\$/g, '₹')
        .slice(0, 260);
      const replyHasStalePrice = /₹[\d,]+/.test(replyText) && !verifiedPrices.some((p) => replyText.includes(p));

      res.json({
        reply: replyHasStalePrice ? smartFallback.reply : replyText,
        source: 'gemini',
        recommendations: validatedRecs,
      });
    } catch {
      res.json(smartFallback);
    }
  });

  app.get('/api/analytics', (_req, res) => {
    res.json(calculateBoxOfficeAnalytics(store.bookings, store.bookedByShowtime));
  });

  // 10-minute atomic seat hold lock
  app.post('/api/holds', (req, res) => {
    pruneExpired();
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid hold payload.' });
      return;
    }

    const venueId = typeof body.venueId === 'string' ? body.venueId.trim() : '';
    const movieId = typeof body.movieId === 'string' ? body.movieId.trim() : '';
    const dateId = typeof body.dateId === 'string' ? body.dateId.trim() : '';
    const showtime = typeof body.showtime === 'string' ? body.showtime.trim() : '';
    const seatIds = sanitizeSeatIds(body.seatIds);
    const existingHoldId =
      typeof body.holdId === 'string' && body.holdId.trim().length > 0 ? body.holdId.trim() : null;

    const venue = VENUES.find((v) => v.id === venueId);
    const movie = findMovieById(movieId);
    if (!venue || !movie || !SHOWTIMES.includes(showtime as (typeof SHOWTIMES)[number])) {
      res.status(400).json({ error: 'Selected venue, movie, or showtime is invalid.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateId)) {
      res.status(400).json({ error: 'Invalid show date.' });
      return;
    }
    if (seatIds.length === 0 || seatIds.length > 8) {
      res.status(400).json({ error: 'Select between 1 and 8 seats to hold.' });
      return;
    }

    const showtimeKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);
    const heldByOthers = getHeldSeatsExcluding(showtimeKey, existingHoldId);
    const bookedOrHeld = new Set([
      ...(store.bookedByShowtime[showtimeKey] ?? []),
      ...heldByOthers,
    ]);
    const seats = generateSeats(venue.id, movie.id, dateId, showtime, bookedOrHeld);
    const seatMap = new Map(seats.map((s) => [s.id, s]));
    const conflicted = seatIds.filter((id) => !seatMap.get(id) || seatMap.get(id)!.isBooked);

    if (conflicted.length > 0) {
      res.status(409).json({
        error: `Seats ${conflicted.join(', ')} are currently unavailable.`,
        conflictedSeats: conflicted,
      });
      return;
    }

    const holdId = existingHoldId || `hold_${crypto.randomBytes(8).toString('hex')}`;
    const expiresAt = Date.now() + HOLD_DURATION_MS;
    seatHolds.set(holdId, { holdId, showtimeKey, seatIds, expiresAt });

    res.status(201).json({
      holdId,
      showtimeKey,
      seatIds,
      expiresAt,
      durationSeconds: Math.round(HOLD_DURATION_MS / 1000),
    });
  });

  app.delete('/api/holds/:holdId', (req, res) => {
    const holdId = String(req.params.holdId ?? '').trim();
    if (holdId) seatHolds.delete(holdId);
    res.json({ ok: true });
  });

  // Step 1: Server-validated order creation (supports full/partial CineVerse Cash Wallet + UPI/Card)
  app.post('/api/payments/create-order', async (req, res) => {
    pruneExpired();
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }

    const venueId = typeof body.venueId === 'string' ? body.venueId.trim() : '';
    const movieId = typeof body.movieId === 'string' ? body.movieId.trim() : '';
    const dateId = typeof body.dateId === 'string' ? body.dateId.trim() : '';
    const dateLabel = typeof body.dateLabel === 'string' ? body.dateLabel.trim().slice(0, 60) : '';
    const showtime = typeof body.showtime === 'string' ? body.showtime.trim() : '';
    const reclineMode: ReclineMode =
      typeof body.reclineMode === 'string' && VALID_RECLINES.has(body.reclineMode as ReclineMode)
        ? (body.reclineMode as ReclineMode)
        : 'lounge';
    const paymentMethod =
      typeof body.paymentMethod === 'string' ? body.paymentMethod.trim().slice(0, 80) : '';
    const paymentDetailsLabel =
      typeof body.paymentDetailsLabel === 'string'
        ? body.paymentDetailsLabel.trim().slice(0, 80)
        : undefined;
    const holdId =
      typeof body.holdId === 'string' && body.holdId.trim().length > 0 ? body.holdId.trim() : null;
    const rawPromo = typeof body.promoCode === 'string' ? body.promoCode.trim().slice(0, 32) : '';
    const refundShieldEnabled = body.refundShieldEnabled === true;
    const useWallet = body.useWallet === true;
    const walletAmountRequested =
      typeof body.walletAmountRequested === 'number' && Number.isFinite(body.walletAmountRequested)
        ? Math.max(0, Math.round(body.walletAmountRequested))
        : undefined;

    const venue = VENUES.find((v) => v.id === venueId);
    const movie = findMovieById(movieId);
    if (!venue || !movie || !SHOWTIMES.includes(showtime as (typeof SHOWTIMES)[number])) {
      res.status(400).json({ error: 'Selected movie, venue, or showtime is invalid.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateId)) {
      res.status(400).json({ error: 'Invalid show date format.' });
      return;
    }
    if (!paymentMethod) {
      res.status(400).json({ error: 'Please select a payment method.' });
      return;
    }

    const seatIds = sanitizeSeatIds(body.seatIds);
    if (seatIds.length === 0 || seatIds.length > 8) {
      res.status(400).json({ error: 'Please select between 1 and 8 valid seats.' });
      return;
    }

    const rawGuest =
      body.guest && typeof body.guest === 'object' ? (body.guest as Record<string, unknown>) : {};
    const guest: GuestDetails = {
      fullName: typeof rawGuest.fullName === 'string' ? rawGuest.fullName.trim().slice(0, 100) : '',
      email: typeof rawGuest.email === 'string' ? rawGuest.email.trim().slice(0, 160) : '',
      phone: typeof rawGuest.phone === 'string' ? rawGuest.phone.trim().slice(0, 25) : '',
    };
    const guestErrors = validateGuestForm(guest);
    if (Object.keys(guestErrors).length > 0) {
      res.status(400).json({ error: Object.values(guestErrors)[0] });
      return;
    }

    const addonQuantities = sanitizeAddons(body.addonQuantities);
    const cloudBooked = sanitizeSeatIds(body.cloudBookedSeatIds).slice(0, 204);
    const showtimeKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);

    const heldByOthers = getHeldSeatsExcluding(showtimeKey, holdId);
    const unavailable = new Set([
      ...(store.bookedByShowtime[showtimeKey] ?? []),
      ...cloudBooked,
      ...heldByOthers,
    ]);
    const auditoriumSeats = generateSeats(venue.id, movie.id, dateId, showtime, unavailable);
    const seatLookup = new Map(auditoriumSeats.map((s) => [s.id, s]));
    const conflicted = seatIds.filter((id) => !seatLookup.get(id) || seatLookup.get(id)!.isBooked);

    if (conflicted.length > 0) {
      res.status(409).json({
        error: `Seats ${conflicted.join(', ')} were just booked or held. Please pick different seats.`,
        conflictedSeats: conflicted,
        bookedByShowtime: store.bookedByShowtime,
      });
      return;
    }

    const selectedSeats = seatIds.map((id) => seatLookup.get(id)!);
    const ticketSubtotal = selectedSeats.reduce((sum, s) => sum + s.price, 0);
    const addonsSubtotal = resolveAddonSelections(addonQuantities).reduce(
      (sum, a) => sum + a.lineTotal,
      0,
    );

    const promoCheck = evaluatePromoCode(rawPromo, ticketSubtotal, addonsSubtotal);
    if (rawPromo && promoCheck.error) {
      res.status(400).json({ error: promoCheck.error });
      return;
    }

    const summary = calculateBookingSummary(
      selectedSeats,
      addonQuantities,
      promoCheck.code,
      refundShieldEnabled,
    );
    const walletCalc = computeWalletApplication(
      summary.total,
      store.walletBalance,
      useWallet,
      walletAmountRequested,
    );

    // Refresh/create hold for checkout session
    const activeHoldId = holdId || `hold_${crypto.randomBytes(8).toString('hex')}`;
    const holdExpiresAt = Date.now() + HOLD_DURATION_MS;
    seatHolds.set(activeHoldId, {
      holdId: activeHoldId,
      showtimeKey,
      seatIds,
      expiresAt: holdExpiresAt,
    });

    const expiresAt = Date.now() + ORDER_TTL_MS;

    // Case A: Full payment covered by CineVerse Cash Wallet
    if (walletCalc.isFullyCovered) {
      const orderId = `order_wlt_${crypto.randomBytes(6).toString('hex')}`;
      const txnRef = `txn_wlt_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      const signature = signWalletOrder(orderId, txnRef, showtimeKey, walletCalc.walletApplied);
      const orderToken = crypto
        .createHmac('sha256', signingSecret)
        .update(`token|${orderId}|${showtimeKey}|${walletCalc.walletApplied}|${expiresAt}`)
        .digest('hex');

      const pendingOrder: PendingPaymentOrder = {
        orderId,
        provider: 'cineverse_wallet',
        mode: 'sandbox',
        orderToken,
        walletOnly: true,
        walletApplied: walletCalc.walletApplied,
        walletTxnRef: txnRef,
        walletSignature: signature,
        showtimeKey,
        venueId: venue.id,
        venueName: venue.name,
        cityName: venue.cityName,
        audiNumber: venue.audiNumber,
        hallName: venue.hallName,
        movieId: movie.id,
        movieTitle: movie.title,
        dateId,
        dateLabel: dateLabel || dateId,
        showtime,
        seatIds,
        reclineMode,
        addonQuantities,
        promoCode: promoCheck.code,
        refundShieldEnabled,
        guest,
        paymentMethod: 'CineVerse Cash Wallet',
        paymentDetailsLabel: `CineVerse Cash (₹${walletCalc.walletApplied})`,
        holdId: activeHoldId,
        amountInr: 0,
        amountPaise: 0,
        totalOrderInr: summary.total,
        expiresAt,
        consumed: false,
      };
      pendingOrders.set(orderId, pendingOrder);

      res.status(201).json({
        orderId,
        provider: 'cineverse_wallet',
        mode: 'sandbox',
        displayName: 'CineVerse Cash Wallet',
        currency: 'INR',
        amountInr: 0,
        amountPaise: 0,
        walletApplied: walletCalc.walletApplied,
        walletOnly: true,
        totalOrderInr: summary.total,
        expiresAt,
        orderToken,
        summary,
        promoApplied: promoCheck.code,
        holdId: activeHoldId,
        holdExpiresAt,
        sandboxPaymentId: txnRef,
        sandboxSignature: signature,
      });
      return;
    }

    // Case B: Full or split payment via active payment provider adapter (sandbox_upi / razorpay / cashfree / phonepe)
    const remainingPaise = Math.max(100, Math.round(walletCalc.remainingPayable * 100));
    const effectivePaymentMethod =
      walletCalc.walletApplied > 0 ? `${paymentMethod} + Wallet` : paymentMethod;
    const effectiveDetailsLabel =
      walletCalc.walletApplied > 0
        ? `${paymentDetailsLabel || paymentMethod} + Wallet ₹${walletCalc.walletApplied}`
        : paymentDetailsLabel;

    let orderResult;
    try {
      orderResult = await paymentProvider.createOrder({
        amountInr: walletCalc.remainingPayable,
        amountPaise: remainingPaise,
        currency: 'INR',
        receipt: `cv3d_${Date.now()}`,
        showtimeKey,
        seatIds,
        venueId: venue.id,
        movieId: movie.id,
        dateId,
        showtime,
        paymentMethod: effectivePaymentMethod,
        paymentDetailsLabel: effectiveDetailsLabel,
        expiresAt,
        guestEmail: guest.email,
        guestPhone: guest.phone,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to initialize payment order.',
      });
      return;
    }

    const pendingOrder: PendingPaymentOrder = {
      orderId: orderResult.orderId,
      provider: orderResult.provider,
      mode: orderResult.mode,
      orderToken: orderResult.orderToken,
      walletOnly: false,
      walletApplied: walletCalc.walletApplied,
      upiIntentUri: orderResult.upiIntentUri,
      showtimeKey,
      venueId: venue.id,
      venueName: venue.name,
      cityName: venue.cityName,
      audiNumber: venue.audiNumber,
      hallName: venue.hallName,
      movieId: movie.id,
      movieTitle: movie.title,
      dateId,
      dateLabel: dateLabel || dateId,
      showtime,
      seatIds,
      reclineMode,
      addonQuantities,
      promoCode: promoCheck.code,
      refundShieldEnabled,
      guest,
      paymentMethod: effectivePaymentMethod,
      paymentDetailsLabel: effectiveDetailsLabel,
      holdId: activeHoldId,
      amountInr: walletCalc.remainingPayable,
      amountPaise: remainingPaise,
      totalOrderInr: summary.total,
      expiresAt: orderResult.expiresAt,
      consumed: false,
    };
    pendingOrders.set(orderResult.orderId, pendingOrder);

    res.status(201).json({
      orderId: orderResult.orderId,
      provider: orderResult.provider,
      mode: orderResult.mode,
      displayName: orderResult.displayName,
      keyId: orderResult.keyId,
      currency: orderResult.currency,
      amountInr: orderResult.amountInr,
      amountPaise: orderResult.amountPaise,
      walletApplied: walletCalc.walletApplied,
      walletOnly: false,
      totalOrderInr: summary.total,
      expiresAt: orderResult.expiresAt,
      orderToken: orderResult.orderToken,
      upiIntentUri: orderResult.upiIntentUri,
      upiQrData: orderResult.upiQrData,
      summary,
      promoApplied: promoCheck.code,
      holdId: activeHoldId,
      holdExpiresAt,
      sandboxPaymentId: orderResult.sandboxPaymentId,
      sandboxSignature: orderResult.sandboxSignature,
    });
  });

  // Step 2: Verify signed order + commit ticket + atomic wallet debit & 5% cashback credit
  app.post('/api/payments/verify', async (req, res) => {
    pruneExpired();
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid verification payload.' });
      return;
    }

    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const orderToken = typeof body.orderToken === 'string' ? body.orderToken.trim() : '';
    const paymentId =
      typeof body.paymentId === 'string'
        ? body.paymentId.trim()
        : typeof body.transactionRef === 'string'
          ? body.transactionRef.trim()
          : '';
    const signature = typeof body.signature === 'string' ? body.signature.trim() : '';
    const cloudBooked = sanitizeSeatIds(body.cloudBookedSeatIds).slice(0, 204);

    if (!orderId || !orderToken || !paymentId || !signature) {
      res.status(400).json({
        error: 'Missing required payment verification proof (orderId, orderToken, paymentId, signature).',
      });
      return;
    }

    const order = pendingOrders.get(orderId);
    if (!order) {
      res.status(404).json({ error: 'Payment order expired or not found. Please try again.' });
      return;
    }
    if (order.consumed) {
      res.status(409).json({ error: 'Payment order has already been processed.' });
      return;
    }
    if (order.expiresAt <= Date.now()) {
      pendingOrders.delete(orderId);
      res.status(410).json({ error: 'Payment order expired. Please start checkout again.' });
      return;
    }

    let verifiedTxnRef = paymentId;
    let verifiedProvider: PaymentProviderId | 'cineverse_wallet' = order.provider;
    let verifiedMode: 'live' | 'sandbox' = order.mode;

    if (order.walletOnly) {
      const expectedToken = crypto
        .createHmac('sha256', signingSecret)
        .update(`token|${orderId}|${order.showtimeKey}|${order.walletApplied}|${order.expiresAt}`)
        .digest('hex');
      const expectedSig = signWalletOrder(orderId, paymentId, order.showtimeKey, order.walletApplied);
      if (
        !timingSafeHexEqual(orderToken, expectedToken) ||
        !timingSafeHexEqual(signature, expectedSig)
      ) {
        res.status(400).json({ error: 'Invalid wallet order signature.' });
        return;
      }
      verifiedProvider = 'cineverse_wallet';
      verifiedMode = 'sandbox';
    } else {
      const verification = await paymentProvider.verifyPayment({
        orderId,
        orderToken,
        paymentId,
        signature,
        expectedAmountPaise: order.amountPaise,
        expectedShowtimeKey: order.showtimeKey,
        expectedSeatIds: order.seatIds,
      });

      if (!verification.ok) {
        res.status(400).json({ error: verification.error || 'Payment verification failed.' });
        return;
      }
      verifiedTxnRef = verification.transactionRef;
      verifiedProvider = verification.provider;
      verifiedMode = verification.mode;
    }

    const committed = commitTicket({
      venueId: order.venueId,
      movieId: order.movieId,
      dateId: order.dateId,
      dateLabel: order.dateLabel,
      showtime: order.showtime,
      seatIds: order.seatIds,
      reclineMode: order.reclineMode,
      addonQuantities: order.addonQuantities,
      promoCode: order.promoCode,
      refundShieldEnabled: order.refundShieldEnabled,
      guest: order.guest,
      paymentMethod: order.paymentMethod,
      paymentDetailsLabel: order.paymentDetailsLabel,
      paymentOrderId: orderId,
      paymentId: verifiedTxnRef,
      paymentProvider: verifiedProvider,
      paymentMode: verifiedMode,
      walletApplied: order.walletApplied,
      cloudBookedSeatIds: cloudBooked,
      excludeHoldId: order.holdId,
    });

    if (!committed.ok) {
      res.status(committed.status).json({
        error: committed.error,
        conflictedSeats: committed.conflictedSeats,
        bookedByShowtime: store.bookedByShowtime,
      });
      return;
    }

    order.consumed = true;
    res.status(201).json({
      ticket: committed.ticket,
      bookedByShowtime: store.bookedByShowtime,
      bookings: store.bookings,
      walletBalance: store.walletBalance,
      walletTransactions: store.walletTransactions,
    });
  });

  // Self-serve Cancel & Refund Engine (atomic seat release + optional instant wallet refund)
  app.post('/api/bookings/:bookingCode/cancel', (req, res) => {
    const bookingCode = String(req.params.bookingCode ?? '').trim().toUpperCase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const refundMethod = body.refundMethod === 'original' ? 'original' : 'wallet';

    const idx = store.bookings.findIndex((b) => b.bookingCode.toUpperCase() === bookingCode);
    if (idx === -1) {
      res.status(404).json({ error: `Booking "${bookingCode}" not found.` });
      return;
    }

    const ticket = store.bookings[idx];
    const eligibility = checkCancellationEligibility(ticket, new Date());
    if (!eligibility.eligible) {
      res.status(409).json({ error: eligibility.reason || 'Booking is not eligible for cancellation.' });
      return;
    }

    const refund = calculateRefundBreakdown(ticket.summary);
    const cancelledAt = new Date().toISOString();
    const seatIdsToRelease = new Set(ticket.seats.map((s) => s.id));

    // Atomically release seats back into showtime inventory
    const currentLocked = store.bookedByShowtime[ticket.showtimeKey] ?? [];
    const remainingLocked = currentLocked.filter((id) => !seatIdsToRelease.has(id));
    if (remainingLocked.length > 0) {
      store.bookedByShowtime = {
        ...store.bookedByShowtime,
        [ticket.showtimeKey]: remainingLocked,
      };
    } else {
      const nextBooked = { ...store.bookedByShowtime };
      delete nextBooked[ticket.showtimeKey];
      store.bookedByShowtime = nextBooked;
    }

    const updatedTicket: ConfirmedTicket = {
      ...ticket,
      status: 'cancelled',
      cancelledAt,
      refundMethod,
      refundAmount: refund.refundableAmount,
      refundStatus: refundMethod === 'wallet' ? 'credited_to_wallet' : 'refund_initiated',
      transferCode: null,
      transferStatus: ticket.transferStatus === 'pending' ? 'revoked' : ticket.transferStatus,
    };

    store.bookings = store.bookings.map((b, i) => (i === idx ? updatedTicket : b));

    if (refundMethod === 'wallet' && refund.refundableAmount > 0) {
      appendWalletTxn(
        'refund',
        refund.refundableAmount,
        `Instant refund for cancelled pass ${ticket.bookingCode}`,
        ticket.bookingCode,
      );
    }

    saveStore(store);

    res.json({
      ticket: updatedTicket,
      refund,
      bookedByShowtime: store.bookedByShowtime,
      bookings: store.bookings,
      walletBalance: store.walletBalance,
      walletTransactions: store.walletTransactions,
    });
  });

  // Ticket Transfer: generate or revoke a one-time transfer code
  app.post('/api/bookings/:bookingCode/transfer', (req, res) => {
    const bookingCode = String(req.params.bookingCode ?? '').trim().toUpperCase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action === 'revoke' ? 'revoke' : 'create';

    const idx = store.bookings.findIndex((b) => b.bookingCode.toUpperCase() === bookingCode);
    if (idx === -1) {
      res.status(404).json({ error: `Booking "${bookingCode}" not found.` });
      return;
    }

    const ticket = store.bookings[idx];
    if (ticket.status === 'cancelled') {
      res.status(409).json({ error: 'Cancelled tickets cannot be transferred.' });
      return;
    }
    if (ticket.checkedInAt) {
      res.status(409).json({ error: 'Tickets already scanned at the gate cannot be transferred.' });
      return;
    }

    let updatedTicket: ConfirmedTicket;
    if (action === 'revoke') {
      updatedTicket = {
        ...ticket,
        transferCode: null,
        transferStatus: 'revoked',
      };
    } else {
      const code = generateTransferCode(crypto.randomBytes(6).toString('hex'));
      updatedTicket = {
        ...ticket,
        transferCode: code,
        transferStatus: 'pending',
        transferCreatedAt: new Date().toISOString(),
      };
    }

    store.bookings = store.bookings.map((b, i) => (i === idx ? updatedTicket : b));
    saveStore(store);

    res.json({
      ticket: updatedTicket,
      transferCode: updatedTicket.transferCode,
      bookings: store.bookings,
    });
  });

  // Ticket Transfer: claim a pending one-time transfer code cleanly
  app.post('/api/transfers/claim', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const code = typeof body.transferCode === 'string' ? body.transferCode.trim().toUpperCase() : '';
    const rawRecipient =
      body.recipient && typeof body.recipient === 'object'
        ? (body.recipient as Record<string, unknown>)
        : {};
    const recipient: GuestDetails = {
      fullName:
        typeof rawRecipient.fullName === 'string' ? rawRecipient.fullName.trim().slice(0, 100) : '',
      email: typeof rawRecipient.email === 'string' ? rawRecipient.email.trim().slice(0, 160) : '',
      phone: typeof rawRecipient.phone === 'string' ? rawRecipient.phone.trim().slice(0, 25) : '',
    };

    if (!code) {
      res.status(400).json({ error: 'Enter a valid transfer code (e.g., TR-XXXX-XXXX).' });
      return;
    }
    const validationErrors = validateTransferClaimRecipient(recipient);
    if (Object.keys(validationErrors).length > 0) {
      res.status(400).json({ error: Object.values(validationErrors)[0] });
      return;
    }

    const idx = store.bookings.findIndex(
      (b) => b.transferCode?.toUpperCase() === code && b.transferStatus === 'pending',
    );
    if (idx === -1) {
      res.status(404).json({
        error: 'Transfer code is invalid, already claimed, or revoked by the original holder.',
      });
      return;
    }

    const ticket = store.bookings[idx];
    if (ticket.status === 'cancelled' || ticket.checkedInAt) {
      res.status(409).json({ error: 'This ticket is no longer eligible for transfer.' });
      return;
    }

    const updatedTicket: ConfirmedTicket = {
      ...ticket,
      transferredFrom: ticket.guest.fullName,
      transferredAt: new Date().toISOString(),
      guest: recipient,
      transferCode: null,
      transferStatus: 'claimed',
    };

    store.bookings = store.bookings.map((b, i) => (i === idx ? updatedTicket : b));
    saveStore(store);

    res.json({
      ticket: updatedTicket,
      bookings: store.bookings,
    });
  });

  // Cinema Gate QR Scanner (Staff Mode) — real-time validation + duplicate scan prevention
  app.post('/api/gate/scan', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawCode = typeof body.bookingCode === 'string' ? body.bookingCode.trim() : '';
    // Support pasting full QR payload string "CV3D|CV3D-XXXXXX|..." or plain booking code
    const extractedCode = rawCode.includes('|')
      ? (rawCode.split('|')[1] || rawCode).trim().toUpperCase()
      : rawCode.toUpperCase();

    const idx = store.bookings.findIndex((b) => b.bookingCode.toUpperCase() === extractedCode);
    const ticket = idx >= 0 ? store.bookings[idx] : null;
    const nowIso = new Date().toISOString();
    const evaluation = evaluateGateScan(ticket, extractedCode, nowIso);

    if (evaluation.status === 'VALID_ENTRY' && idx >= 0) {
      const checkedInTicket: ConfirmedTicket = {
        ...store.bookings[idx],
        checkedInAt: nowIso,
      };
      store.bookings = store.bookings.map((b, i) => (i === idx ? checkedInTicket : b));
      saveStore(store);
      res.json({
        ...evaluation,
        ticket: checkedInTicket,
        bookings: store.bookings,
      });
      return;
    }

    res.status(evaluation.status === 'NOT_FOUND' ? 404 : 200).json({
      ...evaluation,
      bookings: store.bookings,
    });
  });

  // Gateway-agnostic webhook endpoint for live gateways
  app.post('/api/payments/webhook', async (req, res) => {
    const rawBody =
      (req as express.Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});
    const parsedBody =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await paymentProvider.handleWebhook({
      headers: req.headers,
      rawBody,
      parsedBody,
    });
    if (!result.ok) {
      res.status(401).json({ error: result.error || 'Invalid webhook signature.' });
      return;
    }
    res.json({ ok: true, provider: result.provider, event: result.event, status: result.status });
  });

  // Direct unverified bookings are strictly disabled
  app.post('/api/bookings', (_req, res) => {
    res.status(403).json({
      error:
        'Direct unverified booking is disabled. Complete payment through /api/payments/create-order and /api/payments/verify.',
    });
  });

  // Gated Admin/Developer demo reset requiring explicit confirmation token
  app.post('/api/demo/reset', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const confirmReset = typeof body.confirmReset === 'string' ? body.confirmReset.trim() : '';
    if (confirmReset !== 'RESET') {
      res.status(403).json({
        error: 'Admin confirmation token required. Pass confirmReset: "RESET".',
      });
      return;
    }
    store = emptyStore();
    seatHolds.clear();
    pendingOrders.clear();
    saveStore(store);
    res.json({
      ok: true,
      bookedByShowtime: {},
      bookings: [],
      walletBalance: 0,
      walletTransactions: [],
      customMovies: [],
      reviewsByMovie: {},
      watchlistMovieIds: [],
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `CineVerse 3D full-stack server running on http://0.0.0.0:${port} (paymentProvider=${paymentProvider.id}, mode=${paymentProvider.mode})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start CineVerse 3D server:', err);
  process.exit(1);
});
