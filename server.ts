import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { extractBookingCodeFromScanInput } from './src/config/appConfig.ts';
import {
  MOVIES,
  SHOWTIMES,
  VENUES,
  getLocalDateKey,
  type MovieOption,
  type ShowtimeOption,
} from './src/data/movies.ts';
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
  IDEMPOTENCY_TTL_MS,
  ORDER_TTL_MS,
  SEAT_HOLD_TTL_SECONDS,
  createSeatStoreAdapter,
  hashIdempotencyPayload,
  sanitizeIdempotencyKey,
  type PendingPaymentOrderRecord,
} from './src/lib/seatStoreAdapter.ts';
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

// Ephemeral CSPRNG fallback signing key used only when PAYMENT_SIGNING_SECRET is unset
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '.cineverse-data');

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

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractAdminToken(req: express.Request): string {
  const authHeader = String(req.headers.authorization ?? '').trim();
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return String(req.headers['x-admin-token'] ?? '').trim();
}

function extractIdempotencyKey(req: express.Request, body?: Record<string, unknown> | null): string | null {
  const headerVal = req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
  const raw = typeof headerVal === 'string' ? headerVal : body?.idempotencyKey;
  return sanitizeIdempotencyKey(raw);
}

function isDemoResetEnvAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== 'production' || env.ALLOW_DEMO_RESET === 'true';
}

function verifyAdminRequest(req: express.Request, env: NodeJS.ProcessEnv = process.env): {
  ok: true;
} | {
  ok: false;
  status: number;
  error: string;
} {
  const configuredToken = (env.ADMIN_API_TOKEN || '').trim();
  if (!configuredToken) {
    return {
      ok: false,
      status: 503,
      error: 'Admin authentication is not configured. Set ADMIN_API_TOKEN on the server to enable this endpoint.',
    };
  }
  const provided = extractAdminToken(req);
  if (!provided || !timingSafeStringEqual(provided, configuredToken)) {
    return {
      ok: false,
      status: 401,
      error: 'Valid admin credentials (Authorization: Bearer <token> or x-admin-token) are required.',
    };
  }
  return { ok: true };
}

function isValidShowDateId(dateId: string): { ok: true } | { ok: false; error: string } {
  const match = dateId.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { ok: false, error: 'Invalid show date format.' };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { ok: false, error: 'Invalid calendar show date.' };
  }
  // Allow a 1-day UTC grace window so global clients (UTC-12 to UTC+14) never hit false rejections
  const earliestAllowed = Date.now() - 36 * 60 * 60 * 1000;
  if (parsed.getTime() < earliestAllowed) {
    return { ok: false, error: 'Cannot book or hold seats for a past show date.' };
  }
  return { ok: true };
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
  const store = await createSeatStoreAdapter(process.env, DATA_DIR);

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

  const findMovieById = async (movieId: string): Promise<MovieOption | undefined> => {
    const builtIn = MOVIES.find((m) => m.id === movieId);
    if (builtIn) return builtIn;
    const customMovies = await store.listCustomMovies();
    return customMovies.find((m) => m.id === movieId);
  };

  const signWalletOrder = (
    orderId: string,
    txnRef: string,
    showtimeKey: string,
    walletApplied: number,
  ): string => {
    const payload = `wallet|${orderId}|${txnRef}|${showtimeKey}|${walletApplied}`;
    return crypto.createHmac('sha256', signingSecret).update(payload).digest('hex');
  };

  app.get('/api/health', async (_req, res) => {
    try {
      const health = await store.getHealth();
      res.json({
        ok: true,
        ...health,
        demoResetEnabled: isDemoResetEnvAllowed(process.env) && Boolean((process.env.ADMIN_API_TOKEN || '').trim()),
        paymentMode: paymentProvider.mode,
        paymentProvider: paymentProvider.id,
        paymentProviderLabel: paymentProvider.displayName,
      });
    } catch {
      res.status(503).json({ ok: false, error: 'Database health check failed.' });
    }
  });

  // Strict occupancy-only public state: ZERO guest PII, bookings, or wallet dumps
  app.get('/api/state', async (_req, res) => {
    try {
      const occupancy = await store.getOccupancyState();
      res.json({
        ...occupancy,
        paymentMode: paymentProvider.mode,
        paymentProvider: paymentProvider.id,
        paymentProviderLabel: paymentProvider.displayName,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load auditorium occupancy state.' });
    }
  });

  // Admin-authenticated full bookings listing (never exposed via /api/state)
  app.get('/api/bookings', async (req, res) => {
    const auth = verifyAdminRequest(req, process.env);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const bookings = await store.listBookings();
    res.json({ bookings });
  });

  // Fetch a single ticket by booking reference code
  app.get('/api/bookings/:bookingCode', async (req, res) => {
    const bookingCode = String(req.params.bookingCode ?? '').trim().toUpperCase();
    if (!bookingCode || !/^[A-Z0-9-]{4,32}$/.test(bookingCode)) {
      res.status(400).json({ error: 'Invalid booking code format.' });
      return;
    }
    const ticket = await store.getBookingByCode(bookingCode);
    if (!ticket) {
      res.status(404).json({ error: `Booking "${bookingCode}" not found.` });
      return;
    }
    const digits = (ticket.guest?.phone ?? '').replace(/\D/g, '');
    const maskedPhone = digits.length >= 4 ? `••••••${digits.slice(-4)}` : '';
    const publicTicket = {
      ...ticket,
      guest: {
        fullName: ticket.guest?.fullName ?? '',
        email: '',
        phone: maskedPhone,
      },
    };
    res.json({ ticket: publicTicket });
  });

  app.get('/api/wallet', async (_req, res) => {
    const wallet = await store.getWalletState();
    res.json(wallet);
  });

  app.get('/api/movies', async (_req, res) => {
    const customMovies = await store.listCustomMovies();
    res.json({ customMovies });
  });

  // Partner Programming: publish a new movie or special screening into live inventory
  app.post('/api/movies', async (req, res) => {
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
    const customMovies = await store.saveCustomMovie(movie);

    res.status(201).json({ movie, customMovies });
  });

  // Verified Viewer Ratings & Reviews (public responses exclude bookingCode)
  app.get('/api/movies/:movieId/reviews', async (req, res) => {
    const movieId = String(req.params.movieId ?? '').trim();
    const reviews = await store.getReviewsForMovie(movieId);
    res.json({
      movieId,
      reviews: reviews.map(({ bookingCode: _omit, ...pub }) => pub),
      summary: calculateReviewSummary(reviews),
    });
  });

  app.post('/api/movies/:movieId/reviews', async (req, res) => {
    const movieId = String(req.params.movieId ?? '').trim();
    const movie = await findMovieById(movieId);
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
    const allBookings = await store.listBookings();
    const matchedBooking = allBookings.find(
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

    const reviewsByMovie = await store.saveMovieReview(review);
    const updated = reviewsByMovie[movieId] ?? [review];
    const publicReviewsByMovie = Object.fromEntries(
      Object.entries(reviewsByMovie).map(([k, list]) => [
        k,
        list.map(({ bookingCode: _omit, ...pub }) => pub),
      ]),
    );

    res.status(201).json({
      review: {
        id: review.id,
        movieId: review.movieId,
        reviewerName: review.reviewerName,
        rating: review.rating,
        comment: review.comment,
        isVerifiedBuyer: review.isVerifiedBuyer,
        createdAt: review.createdAt,
      },
      reviews: updated.map(({ bookingCode: _omit, ...pub }) => pub),
      reviewsByMovie: publicReviewsByMovie,
      summary: calculateReviewSummary(updated),
    });
  });

  // Watchlist / Remind Me toggle
  app.post('/api/watchlist/toggle', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const movieId = typeof body.movieId === 'string' ? body.movieId.trim() : '';
    if (!movieId || !(await findMovieById(movieId))) {
      res.status(400).json({ error: 'Invalid movie ID for watchlist.' });
      return;
    }
    const result = await store.toggleWatchlist(movieId);
    res.json({ movieId, saved: result.saved, watchlistMovieIds: result.watchlistMovieIds });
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

    const customMovies = await store.listCustomMovies();
    const bookedByShowtime = await store.getAllBookedByShowtime();
    const allMovies = [...customMovies, ...MOVIES];
    const smartFallback = buildSmartConciergeRecommendations({
      query,
      movies: allMovies,
      dateId,
      defaultCityId,
      bookedByShowtime,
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
        const heldSeats = await store.getActiveHeldSeats(showKey);
        const unavailable = new Set([...(bookedByShowtime[showKey] ?? []), ...heldSeats]);
        const seats = generateSeats(venue.id, movie.id, dateId, showtime, unavailable);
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
          reason:
            matchingCandidate?.reason && addonsLabel === matchingCandidate.addonsLabel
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
      const replyHasStalePrice =
        /₹[\d,]+/.test(replyText) && !verifiedPrices.some((p) => replyText.includes(p));

      res.json({
        reply: replyHasStalePrice ? smartFallback.reply : replyText,
        source: 'gemini',
        recommendations: validatedRecs,
      });
    } catch {
      res.json(smartFallback);
    }
  });

  app.get('/api/analytics', async (_req, res) => {
    const [bookings, bookedByShowtime] = await Promise.all([
      store.listBookings(),
      store.getAllBookedByShowtime(),
    ]);
    res.json(calculateBoxOfficeAnalytics(bookings, bookedByShowtime));
  });

  // 7-minute transactional soft seat-hold TTL endpoints (create / release / expire)
  app.post('/api/holds', async (req, res) => {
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
    const cloudBookedSeatIds = sanitizeSeatIds(body.cloudBookedSeatIds).slice(0, 204);

    const venue = VENUES.find((v) => v.id === venueId);
    const movie = await findMovieById(movieId);
    if (!venue || !movie || !SHOWTIMES.includes(showtime as (typeof SHOWTIMES)[number])) {
      res.status(400).json({ error: 'Selected venue, movie, or showtime is invalid.' });
      return;
    }
    const holdDateCheck = isValidShowDateId(dateId);
    if (!holdDateCheck.ok) {
      res.status(400).json({ error: holdDateCheck.error });
      return;
    }
    if (seatIds.length === 0 || seatIds.length > 8) {
      res.status(400).json({ error: 'Select between 1 and 8 seats to hold.' });
      return;
    }

    // Validate seat IDs exist in the auditorium layout (static pre-seeded booked seats)
    const staticLayout = generateSeats(venue.id, movie.id, dateId, showtime, new Set());
    const staticMap = new Map(staticLayout.map((s) => [s.id, s]));
    const staticConflict = seatIds.filter((id) => !staticMap.get(id) || staticMap.get(id)!.isBooked);
    if (staticConflict.length > 0) {
      res.status(409).json({
        error: `Seats ${staticConflict.join(', ')} are currently unavailable.`,
        conflictedSeats: staticConflict,
      });
      return;
    }

    const result = await store.acquireSeatHold({
      movieId: movie.id,
      venueId: venue.id,
      dateId,
      timeSlot: showtime,
      seatIds,
      holdId: existingHoldId,
      cloudBookedSeatIds,
    });

    if (!result.ok) {
      res.status(result.status).json({
        error: result.error,
        conflictedSeats: result.conflictedSeats,
      });
      return;
    }

    res.status(201).json({
      holdId: result.holdId,
      showtimeKey: result.showtimeKey,
      seatIds: result.seatIds,
      expiresAt: result.expiresAt,
      durationSeconds: result.durationSeconds,
    });
  });

  app.post('/api/holds/expire', async (_req, res) => {
    const result = await store.expireHolds();
    res.json({ ok: true, ...result, holdDurationSeconds: SEAT_HOLD_TTL_SECONDS });
  });

  app.delete('/api/holds/:holdId', async (req, res) => {
    const holdId = String(req.params.holdId ?? '').trim();
    const result = holdId ? await store.releaseSeatHold(holdId) : { releasedCount: 0 };
    res.json({ ok: true, ...result });
  });

  // Step 1: Server-validated order creation with Idempotency-Key protection
  app.post('/api/payments/create-order', async (req, res) => {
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
    const movie = await findMovieById(movieId);
    if (!venue || !movie || !SHOWTIMES.includes(showtime as (typeof SHOWTIMES)[number])) {
      res.status(400).json({ error: 'Selected movie, venue, or showtime is invalid.' });
      return;
    }
    const orderDateCheck = isValidShowDateId(dateId);
    if (!orderDateCheck.ok) {
      res.status(400).json({ error: orderDateCheck.error });
      return;
    }
    if (!paymentMethod) {
      res.status(400).json({ error: 'Please select a payment method.' });
      return;
    }

    const seatIds = sanitizeSeatIds(body.seatIds).sort();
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

    // Check idempotency key before acquiring holds or calling payment providers
    const idempotencyKey = extractIdempotencyKey(req, body);
    const requestHash = hashIdempotencyPayload({
      venueId,
      movieId,
      dateId,
      showtime,
      seatIds,
      addonQuantities,
      promoCode: rawPromo.toUpperCase(),
      refundShieldEnabled,
      useWallet,
      walletAmountRequested: walletAmountRequested ?? null,
      paymentMethod,
      guestEmail: guest.email.toLowerCase(),
    });

    if (idempotencyKey) {
      const existingIdem = await store.getIdempotencyRecord('create_order', idempotencyKey);
      if (existingIdem) {
        if (existingIdem.requestHash !== requestHash) {
          res.status(409).json({
            error: 'Idempotency-Key was already used with different order parameters.',
          });
          return;
        }
        res.setHeader('Idempotency-Replayed', 'true');
        res.status(existingIdem.responseStatus).json({
          ...existingIdem.responseBody,
          idempotentReplay: true,
        });
        return;
      }
    }

    const showtimeKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);
    const staticLayout = generateSeats(venue.id, movie.id, dateId, showtime, new Set());
    const staticMap = new Map(staticLayout.map((s) => [s.id, s]));
    const staticConflict = seatIds.filter((id) => !staticMap.get(id) || staticMap.get(id)!.isBooked);
    if (staticConflict.length > 0) {
      res.status(409).json({
        error: `Seats ${staticConflict.join(', ')} are unavailable.`,
        conflictedSeats: staticConflict,
        bookedByShowtime: await store.getAllBookedByShowtime(),
      });
      return;
    }

    // Acquire/refresh the 7-minute soft hold transactionally keyed by (movieId, venueId, dateId, timeSlot, seatId)
    const holdOutcome = await store.acquireSeatHold({
      movieId: movie.id,
      venueId: venue.id,
      dateId,
      timeSlot: showtime,
      seatIds,
      holdId,
      cloudBookedSeatIds: cloudBooked,
    });
    if (!holdOutcome.ok) {
      res.status(409).json({
        error: holdOutcome.error,
        conflictedSeats: holdOutcome.conflictedSeats,
        bookedByShowtime: await store.getAllBookedByShowtime(),
      });
      return;
    }

    const selectedSeats = seatIds.map((id) => staticMap.get(id)!);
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

    const wallet = await store.getWalletState();
    const summary = calculateBookingSummary(
      selectedSeats,
      addonQuantities,
      promoCheck.code,
      refundShieldEnabled,
    );
    const walletCalc = computeWalletApplication(
      summary.total,
      wallet.walletBalance,
      useWallet,
      walletAmountRequested,
    );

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

      const pendingOrder: PendingPaymentOrderRecord = {
        orderId,
        idempotencyKey,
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
        holdId: holdOutcome.holdId,
        amountInr: 0,
        amountPaise: 0,
        totalOrderInr: summary.total,
        expiresAt,
        consumed: false,
      };
      await store.savePendingOrder(pendingOrder);

      const responseBody = {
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
        holdId: holdOutcome.holdId,
        holdExpiresAt: holdOutcome.expiresAt,
        holdDurationSeconds: holdOutcome.durationSeconds,
        sandboxPaymentId: txnRef,
        sandboxSignature: signature,
      };

      if (idempotencyKey) {
        await store.saveIdempotencyRecord({
          scope: 'create_order',
          idempotencyKey,
          requestHash,
          responseStatus: 201,
          responseBody,
          createdAt: Date.now(),
          expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
        });
      }

      res.status(201).json(responseBody);
      return;
    }

    // Case B: Full or split payment via active payment provider adapter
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

    const pendingOrder: PendingPaymentOrderRecord = {
      orderId: orderResult.orderId,
      idempotencyKey,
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
      holdId: holdOutcome.holdId,
      amountInr: walletCalc.remainingPayable,
      amountPaise: remainingPaise,
      totalOrderInr: summary.total,
      expiresAt: orderResult.expiresAt,
      consumed: false,
    };
    await store.savePendingOrder(pendingOrder);

    const responseBody = {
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
      holdId: holdOutcome.holdId,
      holdExpiresAt: holdOutcome.expiresAt,
      holdDurationSeconds: holdOutcome.durationSeconds,
      sandboxPaymentId: orderResult.sandboxPaymentId,
      sandboxSignature: orderResult.sandboxSignature,
    };

    if (idempotencyKey) {
      await store.saveIdempotencyRecord({
        scope: 'create_order',
        idempotencyKey,
        requestHash,
        responseStatus: 201,
        responseBody,
        createdAt: Date.now(),
        expiresAt: Date.now() + IDEMPOTENCY_TTL_MS,
      });
    }

    res.status(201).json(responseBody);
  });

  // Step 2: Verify signed order + idempotent transactional commit + atomic wallet debit & 5% cashback
  app.post('/api/payments/verify', async (req, res) => {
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

    const idemKey = extractIdempotencyKey(req, body) || `verify:${orderId}`;
    const idemHash = hashIdempotencyPayload({ orderId, paymentId });
    const existingVerifyIdem = await store.getIdempotencyRecord('verify_payment', idemKey);
    if (existingVerifyIdem) {
      if (existingVerifyIdem.requestHash !== idemHash) {
        res.status(409).json({ error: 'Idempotency-Key already used for a different payment order.' });
        return;
      }
      res.setHeader('Idempotency-Replayed', 'true');
      res.status(200).json({
        ...existingVerifyIdem.responseBody,
        idempotentReplay: true,
      });
      return;
    }

    const order = await store.getPendingOrder(orderId);
    if (!order) {
      res.status(404).json({ error: 'Payment order expired or not found. Please try again.' });
      return;
    }

    // If order was already consumed by an earlier retry, replay the exact committed ticket
    if (order.consumed && order.committedBookingCode) {
      const existingTicket = await store.getBookingByCode(order.committedBookingCode);
      if (existingTicket) {
        const wallet = await store.getWalletState();
        const bookedByShowtime = await store.getAllBookedByShowtime();
        res.setHeader('Idempotency-Replayed', 'true');
        res.status(200).json({
          ticket: existingTicket,
          bookedByShowtime,
          walletBalance: wallet.walletBalance,
          walletTransactions: wallet.walletTransactions,
          idempotentReplay: true,
        });
        return;
      }
    }

    if (order.expiresAt <= Date.now()) {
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
        !timingSafeStringEqual(orderToken, expectedToken) ||
        !timingSafeStringEqual(signature, expectedSig)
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

    const venue = VENUES.find((v) => v.id === order.venueId);
    const movie = await findMovieById(order.movieId);
    if (!venue || !movie) {
      res.status(400).json({ error: 'Selected venue or movie is no longer available.' });
      return;
    }

    const auditoriumSeats = generateSeats(venue.id, movie.id, order.dateId, order.showtime, new Set());
    const seatLookup = new Map(auditoriumSeats.map((s) => [s.id, s]));
    const bookedSeats = order.seatIds.map((id) => seatLookup.get(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));
    if (bookedSeats.length !== order.seatIds.length) {
      res.status(409).json({ error: 'One or more requested seats are no longer valid.' });
      return;
    }

    const addons = resolveAddonSelections(order.addonQuantities);
    const summary = calculateBookingSummary(
      bookedSeats,
      order.addonQuantities,
      order.promoCode,
      Boolean(order.refundShieldEnabled),
    );
    const bookingCode = generateBookingCode(venue.id, movie.id, order.showtime, order.seatIds);
    const pickupCode = addons.length > 0 ? generatePickupCode(bookingCode) : undefined;
    const cashbackEarned = calculateWalletCashback(summary);

    const ticket: ConfirmedTicket = {
      bookingCode,
      showtimeKey: order.showtimeKey,
      venueId: venue.id,
      venueName: venue.name,
      cityName: venue.cityName,
      audiNumber: venue.audiNumber,
      hallName: venue.hallName,
      movieId: movie.id,
      movieTitle: movie.title,
      dateId: order.dateId,
      dateLabel: order.dateLabel || order.dateId,
      showtime: order.showtime,
      seats: bookedSeats,
      reclineMode: order.reclineMode,
      addons,
      pickupCode,
      summary,
      guest: order.guest,
      paymentMethod: order.paymentMethod,
      paymentDetailsLabel: order.paymentDetailsLabel,
      paymentOrderId: orderId,
      paymentId: verifiedTxnRef,
      paymentProvider: verifiedProvider,
      paymentMode: verifiedMode,
      issuedAt: new Date().toISOString(),
      status: 'confirmed',
      walletAmountUsed: order.walletApplied,
      cashbackEarned,
      transferStatus: 'none',
      refundShieldEnabled: Boolean(summary.refundShieldEnabled),
      refundShieldFee: summary.refundShieldFee ?? 0,
    };

    const committed = await store.commitBookingTransaction({
      orderId,
      ticket,
      movieId: movie.id,
      venueId: venue.id,
      dateId: order.dateId,
      timeSlot: order.showtime,
      seatIds: order.seatIds,
      excludeHoldId: order.holdId,
      walletApplied: order.walletApplied,
      cashbackEarned,
      cloudBookedSeatIds: cloudBooked,
      idempotencyScope: 'verify_payment',
      idempotencyKey: idemKey,
      idempotencyHash: idemHash,
    });

    if (!committed.ok) {
      res.status(committed.status).json({
        error: committed.error,
        conflictedSeats: committed.conflictedSeats,
        bookedByShowtime: await store.getAllBookedByShowtime(),
      });
      return;
    }

    if (committed.idempotentReplay) {
      res.setHeader('Idempotency-Replayed', 'true');
    }

    res.status(committed.idempotentReplay ? 200 : 201).json({
      ticket: committed.ticket,
      bookedByShowtime: committed.bookedByShowtime,
      walletBalance: committed.walletBalance,
      walletTransactions: committed.walletTransactions,
      idempotentReplay: committed.idempotentReplay,
    });
  });

  // Self-serve Cancel & Refund Engine (atomic seat release + optional instant wallet refund)
  app.post('/api/bookings/:bookingCode/cancel', async (req, res) => {
    const bookingCode = String(req.params.bookingCode ?? '').trim().toUpperCase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const refundMethod = body.refundMethod === 'original' ? 'original' : 'wallet';

    const ticket = await store.getBookingByCode(bookingCode);
    if (!ticket) {
      res.status(404).json({ error: `Booking "${bookingCode}" not found.` });
      return;
    }

    const eligibility = checkCancellationEligibility(ticket, new Date());
    if (!eligibility.eligible) {
      res.status(409).json({ error: eligibility.reason || 'Booking is not eligible for cancellation.' });
      return;
    }

    const refund = calculateRefundBreakdown(ticket.summary);
    const cancelledAt = new Date().toISOString();
    const cancelled = await store.cancelBookingTransaction({
      bookingCode: ticket.bookingCode,
      refundMethod,
      refundAmount: refund.refundableAmount,
      cancelledAt,
    });
    if (!cancelled.ok) {
      res.status(cancelled.status).json({ error: cancelled.error });
      return;
    }

    res.json({
      ticket: cancelled.ticket,
      refund,
      bookedByShowtime: cancelled.bookedByShowtime,
      walletBalance: cancelled.walletBalance,
      walletTransactions: cancelled.walletTransactions,
    });
  });

  // Ticket Transfer: generate or revoke a one-time transfer code
  app.post('/api/bookings/:bookingCode/transfer', async (req, res) => {
    const bookingCode = String(req.params.bookingCode ?? '').trim().toUpperCase();
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action === 'revoke' ? 'revoke' : 'create';

    const ticket = await store.getBookingByCode(bookingCode);
    if (!ticket) {
      res.status(404).json({ error: `Booking "${bookingCode}" not found.` });
      return;
    }
    if (ticket.status === 'cancelled') {
      res.status(409).json({ error: 'Cancelled tickets cannot be transferred.' });
      return;
    }
    if (ticket.checkedInAt) {
      res.status(409).json({ error: 'Tickets already scanned at the gate cannot be transferred.' });
      return;
    }

    const updatedTicket: ConfirmedTicket =
      action === 'revoke'
        ? { ...ticket, transferCode: null, transferStatus: 'revoked' }
        : {
            ...ticket,
            transferCode: generateTransferCode(crypto.randomBytes(6).toString('hex')),
            transferStatus: 'pending',
            transferCreatedAt: new Date().toISOString(),
          };

    await store.updateBooking(updatedTicket);
    res.json({ ticket: updatedTicket, transferCode: updatedTicket.transferCode });
  });

  // Ticket Transfer: claim a pending one-time transfer code cleanly
  app.post('/api/transfers/claim', async (req, res) => {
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

    const allBookings = await store.listBookings();
    const ticket = allBookings.find(
      (b) => b.transferCode?.toUpperCase() === code && b.transferStatus === 'pending',
    );
    if (!ticket) {
      res.status(404).json({
        error: 'Transfer code is invalid, already claimed, or revoked by the original holder.',
      });
      return;
    }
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

    await store.updateBooking(updatedTicket);
    res.json({ ticket: updatedTicket });
  });

  // Cinema Gate QR Scanner (Staff Mode) — real-time validation + duplicate scan prevention
  app.post('/api/gate/scan', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawCode = typeof body.bookingCode === 'string' ? body.bookingCode.trim() : '';
    const extractedCode = extractBookingCodeFromScanInput(rawCode);

    const ticket = extractedCode ? await store.getBookingByCode(extractedCode) : null;
    const nowIso = new Date().toISOString();
    const evaluation = evaluateGateScan(ticket, extractedCode, nowIso);

    if (evaluation.status === 'VALID_ENTRY' && ticket) {
      const checkedInTicket: ConfirmedTicket = { ...ticket, checkedInAt: nowIso };
      await store.updateBooking(checkedInTicket);
      res.json({ ...evaluation, ticket: checkedInTicket });
      return;
    }

    res.status(evaluation.status === 'NOT_FOUND' ? 404 : 200).json(evaluation);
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

  // Strictly gated Admin/Developer demo reset: requires non-production OR ALLOW_DEMO_RESET=true + ADMIN_API_TOKEN + confirmReset: "RESET"
  app.post('/api/demo/reset', async (req, res) => {
    if (!isDemoResetEnvAllowed(process.env)) {
      res.status(403).json({
        error: 'Demo reset is disabled in production. Set ALLOW_DEMO_RESET=true explicitly to allow it.',
      });
      return;
    }

    const auth = verifyAdminRequest(req, process.env);
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const confirmReset = typeof body.confirmReset === 'string' ? body.confirmReset.trim() : '';
    if (confirmReset !== 'RESET') {
      res.status(403).json({
        error: 'Admin confirmation token required. Pass confirmReset: "RESET".',
      });
      return;
    }

    await store.resetAll();
    res.json({
      ok: true,
      bookedByShowtime: {},
      heldByShowtime: {},
      customMovies: [],
      reviewsByMovie: {},
      watchlistMovieIds: [],
    });
  });

  app.get('/download/report.pdf', (_req, res) => {
    const filePath = path.resolve(__dirname, 'CineVerse_3D_OpenVerse26_Report.pdf');
    res.download(filePath, 'CineVerse_3D_OpenVerse26_Report.pdf', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'Report PDF not found on server.' });
      }
    });
  });

  app.get('/download/report.docx', (_req, res) => {
    const filePath = path.resolve(__dirname, 'CineVerse_3D_OpenVerse26_Report.docx');
    res.download(filePath, 'CineVerse_3D_OpenVerse26_Report.docx', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'Report DOCX not found on server.' });
      }
    });
  });

  app.get('/download/user-guide.pdf', (_req, res) => {
    const filePath = path.resolve(__dirname, 'CineVerse_3D_User_Guide.pdf');
    res.download(filePath, 'CineVerse_3D_User_Guide.pdf', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'User Guide PDF not found on server.' });
      }
    });
  });

  app.get('/download/user-guide.docx', (_req, res) => {
    const filePath = path.resolve(__dirname, 'CineVerse_3D_User_Guide.docx');
    res.download(filePath, 'CineVerse_3D_User_Guide.docx', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'User Guide DOCX not found on server.' });
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : undefined,
      },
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
      `CineVerse 3D full-stack server running on http://0.0.0.0:${port} (dbDriver=${store.driver}, holdTtl=${SEAT_HOLD_TTL_SECONDS}s, paymentProvider=${paymentProvider.id}, mode=${paymentProvider.mode})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start CineVerse 3D server:', err);
  process.exit(1);
});
