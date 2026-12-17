import type { User } from 'firebase/auth';
import type { ReclineMode } from '../utils/cameraPresets';
import {
  calculateBookingSummary,
  generateBookingCode,
  generateSeats,
  getShowtimeKey,
  resolveAddonSelections,
  type ConfirmedTicket,
  type GuestDetails,
  type SeatData,
} from '../utils/seating';
import {
  fetchCloudShowtimeBookedSeats,
  syncBookingToFirestore,
} from './firebase';

const STORAGE_BOOKED_KEY = 'cineverse3d_booked_seats_in_v1';
const STORAGE_TICKETS_KEY = 'cineverse3d_booking_history_v1';

export interface PersistedBookingState {
  bookedByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
}

export interface CreateBookingInput {
  venueId: string;
  venueName: string;
  hallName: string;
  movieId: string;
  movieTitle: string;
  dateId: string;
  dateLabel: string;
  showtime: string;
  seatIds: string[];
  reclineMode: ReclineMode;
  addonQuantities: Record<string, number>;
  guest: GuestDetails;
  paymentMethod: string;
  paymentDetailsLabel?: string;
}

export class SeatConflictError extends Error {
  conflictedSeats: string[];

  constructor(message: string, conflictedSeats: string[]) {
    super(message);
    this.name = 'SeatConflictError';
    this.conflictedSeats = conflictedSeats;
  }
}

export function loadLocalState(): PersistedBookingState {
  let bookedByShowtime: Record<string, string[]> = {};
  let bookings: ConfirmedTicket[] = [];
  try {
    const rawBooked = localStorage.getItem(STORAGE_BOOKED_KEY);
    if (rawBooked) {
      const parsed = JSON.parse(rawBooked);
      if (parsed && typeof parsed === 'object') {
        bookedByShowtime = parsed;
      }
    }
    const rawTickets = localStorage.getItem(STORAGE_TICKETS_KEY);
    if (rawTickets) {
      const parsed = JSON.parse(rawTickets);
      if (Array.isArray(parsed)) {
        bookings = parsed;
      }
    }
  } catch {
    // Ignore malformed local storage
  }
  return { bookedByShowtime, bookings };
}

export function saveLocalState(state: PersistedBookingState): void {
  try {
    localStorage.setItem(STORAGE_BOOKED_KEY, JSON.stringify(state.bookedByShowtime));
    localStorage.setItem(STORAGE_TICKETS_KEY, JSON.stringify(state.bookings.slice(0, 50)));
  } catch {
    // Ignore storage quota issues
  }
}

export async function loadInitialBookingState(): Promise<PersistedBookingState> {
  const local = loadLocalState();
  try {
    const res = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (!res.ok) return local;
    const data = (await res.json()) as PersistedBookingState;
    const mergedBooked: Record<string, string[]> = { ...local.bookedByShowtime };
    for (const [k, ids] of Object.entries(data.bookedByShowtime ?? {})) {
      mergedBooked[k] = Array.from(new Set([...(mergedBooked[k] ?? []), ...ids]));
    }
    const seenCodes = new Set<string>();
    const mergedBookings: ConfirmedTicket[] = [];
    for (const item of [...(data.bookings ?? []), ...local.bookings]) {
      if (!seenCodes.has(item.bookingCode)) {
        seenCodes.add(item.bookingCode);
        mergedBookings.push(item);
      }
    }
    mergedBookings.sort(
      (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
    );
    const merged = { bookedByShowtime: mergedBooked, bookings: mergedBookings };
    saveLocalState(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function refreshShowtimeFromCloud(
  showtimeKey: string,
): Promise<string[]> {
  try {
    return await fetchCloudShowtimeBookedSeats(showtimeKey);
  } catch {
    return [];
  }
}

export async function submitBookingTransaction(
  input: CreateBookingInput,
  currentBookedByShowtime: Record<string, string[]>,
  firebaseUser: User | null,
): Promise<{
  ticket: ConfirmedTicket;
  bookedByShowtime: Record<string, string[]>;
  bookings: ConfirmedTicket[];
  storageMode: 'server-and-cloud' | 'server' | 'local-fallback';
}> {
  const showtimeKey = getShowtimeKey(
    input.venueId,
    input.movieId,
    input.dateId,
    input.showtime,
  );

  // Check cloud occupancy before final payment confirmation if online
  let cloudExtra: string[] = [];
  try {
    cloudExtra = await fetchCloudShowtimeBookedSeats(showtimeKey);
  } catch {
    cloudExtra = [];
  }

  let serverTicket: ConfirmedTicket | null = null;
  let serverBookedByShowtime: Record<string, string[]> | null = null;
  let serverBookings: ConfirmedTicket[] | null = null;
  let storageMode: 'server-and-cloud' | 'server' | 'local-fallback' = 'server';

  try {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...input,
        cloudBookedSeatIds: cloudExtra,
      }),
    });

    if (response.status === 409) {
      const conflictData = (await response.json()) as {
        error?: string;
        conflictedSeats?: string[];
        bookedByShowtime?: Record<string, string[]>;
      };
      throw new SeatConflictError(
        conflictData.error || 'One or more selected seats were just taken.',
        conflictData.conflictedSeats ?? [],
      );
    }

    if (!response.ok) {
      const errBody = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Unable to complete booking.');
    }

    const data = (await response.json()) as {
      ticket: ConfirmedTicket;
      bookedByShowtime: Record<string, string[]>;
      bookings: ConfirmedTicket[];
    };
    serverTicket = data.ticket;
    serverBookedByShowtime = data.bookedByShowtime;
    serverBookings = data.bookings;
  } catch (err) {
    if (err instanceof SeatConflictError) {
      throw err;
    }
    // Offline/network fallback when backend server is unreachable
    storageMode = 'local-fallback';
    const existingExtra = new Set([
      ...(currentBookedByShowtime[showtimeKey] ?? []),
      ...cloudExtra,
    ]);
    const allSeats = generateSeats(
      input.venueId,
      input.movieId,
      input.dateId,
      input.showtime,
      existingExtra,
    );
    const seatMap = new Map<string, SeatData>(allSeats.map((s) => [s.id, s]));
    const conflictedSeats = input.seatIds.filter((id) => {
      const seat = seatMap.get(id);
      return !seat || seat.isBooked;
    });
    if (conflictedSeats.length > 0) {
      throw new SeatConflictError(
        `Seats ${conflictedSeats.join(', ')} are already booked.`,
        conflictedSeats,
      );
    }

    const bookedSeats = input.seatIds
      .map((id) => seatMap.get(id)!)
      .filter(Boolean);
    const addons = resolveAddonSelections(input.addonQuantities);
    const summary = calculateBookingSummary(bookedSeats, input.addonQuantities);
    const bookingCode = generateBookingCode(
      input.venueId,
      input.movieId,
      input.showtime,
      input.seatIds,
    );

    serverTicket = {
      bookingCode,
      showtimeKey,
      venueId: input.venueId,
      venueName: input.venueName,
      hallName: input.hallName,
      movieId: input.movieId,
      movieTitle: input.movieTitle,
      dateId: input.dateId,
      dateLabel: input.dateLabel,
      showtime: input.showtime,
      seats: bookedSeats,
      reclineMode: input.reclineMode,
      addons,
      summary,
      guest: input.guest,
      paymentMethod: input.paymentMethod,
      paymentDetailsLabel: input.paymentDetailsLabel,
      issuedAt: new Date().toISOString(),
    };

    const local = loadLocalState();
    serverBookedByShowtime = {
      ...local.bookedByShowtime,
      [showtimeKey]: Array.from(
        new Set([...(local.bookedByShowtime[showtimeKey] ?? []), ...input.seatIds]),
      ),
    };
    serverBookings = [serverTicket, ...local.bookings];
  }

  // Optional Cloud Firestore atomic transaction when signed in with verified Google account
  if (firebaseUser && firebaseUser.emailVerified && serverTicket) {
    try {
      await syncBookingToFirestore(serverTicket, firebaseUser);
      serverTicket = { ...serverTicket, syncedToCloud: true };
      serverBookings = serverBookings!.map((b) =>
        b.bookingCode === serverTicket!.bookingCode ? serverTicket! : b,
      );
      if (storageMode === 'server') {
        storageMode = 'server-and-cloud';
      }
    } catch {
      // Server + local cache remain valid even if Firestore write is skipped/offline
    }
  }

  const nextState: PersistedBookingState = {
    bookedByShowtime: serverBookedByShowtime!,
    bookings: serverBookings!,
  };
  saveLocalState(nextState);

  return {
    ticket: serverTicket!,
    bookedByShowtime: nextState.bookedByShowtime,
    bookings: nextState.bookings,
    storageMode,
  };
}

export async function resetDemoSeatsPersistence(): Promise<PersistedBookingState> {
  try {
    await fetch('/api/demo/reset', { method: 'POST' });
  } catch {
    // Proceed with local reset even if offline
  }
  const emptyState: PersistedBookingState = {
    bookedByShowtime: {},
    bookings: [],
  };
  saveLocalState(emptyState);
  return emptyState;
}
