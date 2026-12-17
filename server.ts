import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MOVIES, SHOWTIMES, VENUES } from './src/data/movies.ts';
import type { ReclineMode } from './src/utils/cameraPresets.ts';
import {
  calculateBookingSummary,
  generateBookingCode,
  generateSeats,
  getShowtimeKey,
  resolveAddonSelections,
  validateGuestForm,
  type ConfirmedTicket,
  type GuestDetails,
} from './src/utils/seating.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '.cineverse-data');
const STORE_PATH = path.resolve(DATA_DIR, 'bookings-store.json');

interface PersistedStore {
  bookedByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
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
      return { bookedByShowtime: {}, bookings: [] };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedStore>;
    return {
      bookedByShowtime:
        parsed.bookedByShowtime && typeof parsed.bookedByShowtime === 'object'
          ? parsed.bookedByShowtime
          : {},
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
    };
  } catch {
    return { bookedByShowtime: {}, bookings: [] };
  }
}

function saveStore(store: PersistedStore): void {
  const filePath = ensureStorePath();
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempPath, filePath);
}

const VALID_RECLINES = new Set<ReclineMode>(['upright', 'lounge', 'full']);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  let store: PersistedStore = loadStore();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, bookingsCount: store.bookings.length });
  });

  app.get('/api/state', (_req, res) => {
    res.json({
      bookedByShowtime: store.bookedByShowtime,
      bookings: store.bookings,
    });
  });

  app.post('/api/bookings', (req, res) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid booking request payload.' });
      return;
    }

    const venueId = typeof body.venueId === 'string' ? body.venueId.trim() : '';
    const movieId = typeof body.movieId === 'string' ? body.movieId.trim() : '';
    const dateId = typeof body.dateId === 'string' ? body.dateId.trim() : '';
    const dateLabel = typeof body.dateLabel === 'string' ? body.dateLabel.trim().slice(0, 60) : '';
    const showtime = typeof body.showtime === 'string' ? body.showtime.trim() : '';
    const reclineMode =
      typeof body.reclineMode === 'string' && VALID_RECLINES.has(body.reclineMode as ReclineMode)
        ? (body.reclineMode as ReclineMode)
        : 'lounge';
    const paymentMethod =
      typeof body.paymentMethod === 'string'
        ? body.paymentMethod.trim().slice(0, 80)
        : '';
    const paymentDetailsLabel =
      typeof body.paymentDetailsLabel === 'string'
        ? body.paymentDetailsLabel.trim().slice(0, 80)
        : undefined;

    const venue = VENUES.find((v) => v.id === venueId);
    const movie = MOVIES.find((m) => m.id === movieId);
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

    const rawSeatIds = Array.isArray(body.seatIds) ? body.seatIds : [];
    const seatIds = Array.from(
      new Set(
        rawSeatIds.filter(
          (id): id is string => typeof id === 'string' && /^[A-L](?:[1-9]|1[0-8])$/.test(id),
        ),
      ),
    );
    if (seatIds.length === 0 || seatIds.length > 8) {
      res.status(400).json({ error: 'Please select between 1 and 8 valid seats.' });
      return;
    }

    const rawGuest =
      body.guest && typeof body.guest === 'object'
        ? (body.guest as Record<string, unknown>)
        : {};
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

    const rawAddons =
      body.addonQuantities && typeof body.addonQuantities === 'object'
        ? (body.addonQuantities as Record<string, unknown>)
        : {};
    const addonQuantities: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawAddons)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        addonQuantities[k] = Math.min(10, Math.floor(v));
      }
    }

    const cloudBooked = Array.isArray(body.cloudBookedSeatIds)
      ? body.cloudBookedSeatIds.filter((s): s is string => typeof s === 'string')
      : [];

    const showtimeKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);
    const existingExtra = new Set([
      ...(store.bookedByShowtime[showtimeKey] ?? []),
      ...cloudBooked,
    ]);

    const auditoriumSeats = generateSeats(
      venue.id,
      movie.id,
      dateId,
      showtime,
      existingExtra,
    );
    const seatLookup = new Map(auditoriumSeats.map((s) => [s.id, s]));

    const conflictedSeats = seatIds.filter((id) => {
      const seat = seatLookup.get(id);
      return !seat || seat.isBooked;
    });

    if (conflictedSeats.length > 0) {
      res.status(409).json({
        error: `Seats ${conflictedSeats.join(', ')} were just booked. Please pick different seats.`,
        conflictedSeats,
        bookedByShowtime: store.bookedByShowtime,
      });
      return;
    }

    const bookedSeats = seatIds.map((id) => seatLookup.get(id)!);
    const addons = resolveAddonSelections(addonQuantities);
    const summary = calculateBookingSummary(bookedSeats, addonQuantities);
    const bookingCode = generateBookingCode(venue.id, movie.id, showtime, seatIds);

    const ticket: ConfirmedTicket = {
      bookingCode,
      showtimeKey,
      venueId: venue.id,
      venueName: venue.name,
      hallName: venue.hallName,
      movieId: movie.id,
      movieTitle: movie.title,
      dateId,
      dateLabel: dateLabel || dateId,
      showtime,
      seats: bookedSeats,
      reclineMode,
      addons,
      summary,
      guest,
      paymentMethod,
      paymentDetailsLabel,
      issuedAt: new Date().toISOString(),
    };

    store = {
      bookedByShowtime: {
        ...store.bookedByShowtime,
        [showtimeKey]: Array.from(
          new Set([...(store.bookedByShowtime[showtimeKey] ?? []), ...seatIds]),
        ),
      },
      bookings: [ticket, ...store.bookings].slice(0, 100),
    };
    saveStore(store);

    res.status(201).json({
      ticket,
      bookedByShowtime: store.bookedByShowtime,
      bookings: store.bookings,
    });
  });

  app.post('/api/demo/reset', (_req, res) => {
    store = { bookedByShowtime: {}, bookings: [] };
    saveStore(store);
    res.json({
      ok: true,
      bookedByShowtime: {},
      bookings: [],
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
    console.log(`CineVerse 3D full-stack server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CineVerse 3D server:', err);
  process.exit(1);
});
