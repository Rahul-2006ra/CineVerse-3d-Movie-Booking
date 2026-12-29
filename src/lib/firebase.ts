import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  FOOD_ADDONS,
  generateSeats,
  toShowtimeDocId,
  type AddonSelection,
  type ConfirmedTicket,
} from '../utils/seating';
import { VENUES } from '../data/movies';
import type { ReclineMode } from '../utils/cameraPresets';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export class CloudSeatConflictError extends Error {
  conflictedSeats: string[];

  constructor(message: string, conflictedSeats: string[]) {
    super(message);
    this.name = 'CloudSeatConflictError';
    this.conflictedSeats = conflictedSeats;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeToFirebaseAuth(
  callback: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogleCloud(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutFromCloud(): Promise<void> {
  await signOut(auth);
}

export async function fetchCloudShowtimeBookedSeats(
  showtimeKey: string,
): Promise<string[]> {
  const docId = toShowtimeDocId(showtimeKey);
  const path = `showtimes/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'showtimes', docId));
    if (!snap.exists()) return [];
    const data = snap.data();
    return Array.isArray(data.bookedSeatIds)
      ? data.bookedSeatIds.filter((s): s is string => typeof s === 'string')
      : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function getTicketPaymentStatus(ticket: ConfirmedTicket): string {
  if (ticket.paymentMode === 'live') {
    const providerName =
      ticket.paymentProvider === 'razorpay'
        ? 'Razorpay'
        : ticket.paymentProvider === 'cashfree'
          ? 'Cashfree'
          : ticket.paymentProvider === 'phonepe'
            ? 'PhonePe'
            : 'Gateway';
    return `${providerName} Verified Payment`.slice(0, 100);
  }
  return 'Demo Payment Successful – No Actual Money Charged.'.slice(0, 100);
}

export function buildTicketPassPayload(ticket: ConfirmedTicket, ownerUid: string) {
  const safeCode = ticket.bookingCode.trim().toUpperCase().slice(0, 24);
  const seatIds = ticket.seats.map((s) => s.id).slice(0, 8);
  const seatSummaryRaw = ticket.seats
    .map((s) => `${s.id} (${s.tierLabel})`)
    .join(', ');
  const seatSummary = (seatSummaryRaw.length >= 2 ? seatSummaryRaw : seatIds.join(', ')).slice(0, 400);
  const ticketCategoryRaw = Array.from(new Set(ticket.seats.map((s) => s.tierLabel))).join(', ');
  const ticketCategory = (ticketCategoryRaw || 'Standard Seat').slice(0, 120);
  const addonsSummary = ticket.addons
    .map((a) => `${a.name} x${a.quantity}`)
    .join(', ')
    .slice(0, 400);
  const reclineMode: ReclineMode =
    ticket.reclineMode === 'upright' || ticket.reclineMode === 'full'
      ? ticket.reclineMode
      : 'lounge';

  return {
    bookingCode: safeCode,
    ownerUid: ownerUid.slice(0, 128),
    showtimeKey: (ticket.showtimeKey || `${ticket.venueId}::${ticket.movieId}::${ticket.dateId}::${ticket.showtime}`).slice(0, 160),
    venueId: (ticket.venueId || 'pvr-luxe').slice(0, 80),
    venueName: (ticket.venueName || ticket.venueId || 'CineVerse Multiplex').slice(0, 120),
    audiNumber: (ticket.audiNumber ?? '').slice(0, 40),
    hallName: (ticket.hallName || 'IMAX Hall').slice(0, 120),
    movieId: (ticket.movieId || 'avengers-doomsday').slice(0, 80),
    movieTitle: (ticket.movieTitle || ticket.movieId || 'Feature Film').slice(0, 160),
    dateId: (ticket.dateId || '').slice(0, 20),
    dateLabel: (ticket.dateLabel || ticket.dateId || '').slice(0, 60),
    showtime: (ticket.showtime || '').slice(0, 20),
    seatIds,
    seatSummary,
    ticketCategory,
    reclineMode,
    addonsSummary,
    pickupCode: (ticket.pickupCode ?? '').slice(0, 32),
    ticketSubtotal: Math.max(0, Number(ticket.summary.ticketSubtotal) || 0),
    addonsSubtotal: Math.max(0, Number(ticket.summary.addonsSubtotal) || 0),
    promoDiscount: Math.max(0, Number(ticket.summary.promoDiscount) || 0),
    convenienceFee: Math.max(0, Number(ticket.summary.convenienceFee) || 0),
    gstAmount: Math.max(0, Number(ticket.summary.gstAmount) || 0),
    refundShieldFee: Math.max(0, Number(ticket.summary.refundShieldFee) || 0),
    grandTotal: Math.max(0, Number(ticket.summary.total) || 0),
    paymentStatus: getTicketPaymentStatus(ticket),
    status: 'confirmed' as const,
    createdAt: serverTimestamp(),
  };
}

/**
 * Persists a non-PII verification pass document to Cloud Firestore (`ticket_passes/{bookingCode}`)
 * so scanned QR codes verify accurately across browsers, mobile devices, and server restarts
 * for both signed-in and guest bookings.
 */
export async function saveTicketPassToFirestore(
  ticket: ConfirmedTicket,
  ownerUid: string = '',
): Promise<void> {
  const bookingCode = ticket.bookingCode.trim().toUpperCase();
  if (!bookingCode || !/^[A-Z0-9-]{6,24}$/.test(bookingCode)) {
    throw new Error(`Invalid booking reference "${ticket.bookingCode}" for cloud persistence.`);
  }
  const passRef = doc(db, 'ticket_passes', bookingCode);
  const path = `ticket_passes/${bookingCode}`;
  try {
    const existing = await getDoc(passRef);
    if (existing.exists()) return;
    const payload = buildTicketPassPayload({ ...ticket, bookingCode }, ownerUid);
    await setDoc(passRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Retrieves a non-PII verification pass directly from Cloud Firestore (`ticket_passes/{bookingCode}`).
 * Returns null only when the document genuinely does not exist.
 */
export async function fetchTicketPassFromFirestore(
  bookingCode: string,
): Promise<ConfirmedTicket | null> {
  const normalized = bookingCode.trim().toUpperCase();
  if (!normalized || !/^[A-Z0-9-]{4,32}$/.test(normalized)) return null;
  const path = `ticket_passes/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'ticket_passes', normalized));
    if (!snap.exists()) return null;
    const data = snap.data();
    const venueId = typeof data.venueId === 'string' ? data.venueId : 'pvr-luxe';
    const movieId = typeof data.movieId === 'string' ? data.movieId : 'avengers-doomsday';
    const dateId = typeof data.dateId === 'string' ? data.dateId : '';
    const showtime = typeof data.showtime === 'string' ? data.showtime : '06:30 PM';
    const seatIds = Array.isArray(data.seatIds)
      ? data.seatIds.filter((s): s is string => typeof s === 'string')
      : [];
    const seatCatalog = generateSeats(venueId, movieId, dateId, showtime);
    const seatMap = new Map(seatCatalog.map((s) => [s.id, s]));
    const fallbackCategory =
      typeof data.ticketCategory === 'string' && data.ticketCategory
        ? data.ticketCategory
        : 'Standard Seat';
    const seats = seatIds.map((id, idx) => {
      const matched = seatMap.get(id);
      if (matched) return matched;
      const row = id.replace(/[^A-Za-z]/g, '') || 'A';
      return {
        id,
        row,
        rowIndex: 0,
        number: Number(id.replace(/\D/g, '')) || idx + 1,
        tier: fallbackCategory.toLowerCase().includes('recliner')
          ? ('recliner' as const)
          : ('standard' as const),
        tierLabel: fallbackCategory,
        price: seatIds.length > 0 ? Math.round((Number(data.ticketSubtotal) || 0) / seatIds.length) : 0,
        position: [0, 0, 0] as [number, number, number],
        floorY: 0,
        rotationY: 0,
        instanceIndex: idx,
        isBooked: true,
        aisleBreakBefore: false,
        block: 'center' as const,
      };
    });
    const reclineRaw = data.reclineMode;
    const reclineMode: ReclineMode =
      reclineRaw === 'upright' || reclineRaw === 'lounge' || reclineRaw === 'full'
        ? reclineRaw
        : 'lounge';
    const createdAtTs = data.createdAt as { toDate?: () => Date } | undefined;
    const issuedAt =
      createdAtTs && typeof createdAtTs.toDate === 'function'
        ? createdAtTs.toDate().toISOString()
        : '';
    const statusRaw = data.status;
    const status: 'confirmed' | 'cancelled' = statusRaw === 'cancelled' ? 'cancelled' : 'confirmed';
    const paymentStatusStr = typeof data.paymentStatus === 'string' ? data.paymentStatus : '';

    return {
      bookingCode: typeof data.bookingCode === 'string' ? data.bookingCode : normalized,
      showtimeKey:
        typeof data.showtimeKey === 'string'
          ? data.showtimeKey
          : `${venueId}::${movieId}::${dateId}::${showtime}`,
      venueId,
      venueName: typeof data.venueName === 'string' ? data.venueName : venueId,
      cityName: VENUES.find((v) => v.id === venueId)?.cityName,
      audiNumber: typeof data.audiNumber === 'string' && data.audiNumber ? data.audiNumber : undefined,
      hallName: typeof data.hallName === 'string' ? data.hallName : '',
      movieId,
      movieTitle: typeof data.movieTitle === 'string' ? data.movieTitle : movieId,
      dateId,
      dateLabel: typeof data.dateLabel === 'string' ? data.dateLabel : dateId,
      showtime,
      seats,
      reclineMode,
      addons: parseAddonsSummary(typeof data.addonsSummary === 'string' ? data.addonsSummary : ''),
      pickupCode: typeof data.pickupCode === 'string' && data.pickupCode ? data.pickupCode : undefined,
      summary: {
        count: seatIds.length,
        ticketSubtotal: Number(data.ticketSubtotal) || 0,
        addonsSubtotal: Number(data.addonsSubtotal) || 0,
        promoCode: null,
        promoDiscount: Number(data.promoDiscount) || 0,
        convenienceFee: Number(data.convenienceFee) || 0,
        gstAmount: Number(data.gstAmount) || 0,
        refundShieldEnabled: (Number(data.refundShieldFee) || 0) > 0,
        refundShieldFee: Number(data.refundShieldFee) || 0,
        total: Number(data.grandTotal) || 0,
      },
      guest: {
        fullName: '',
        email: '',
        phone: '',
      },
      paymentMethod: paymentStatusStr || 'UPI',
      paymentMode: paymentStatusStr.toLowerCase().includes('demo') ? 'sandbox' : 'live',
      issuedAt,
      syncedToCloud: true,
      status,
      checkedInAt: statusRaw === 'checked_in' && issuedAt ? issuedAt : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncBookingToFirestore(
  ticket: ConfirmedTicket,
  user: User,
): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Verified Google account required to sync to Cloud Firestore.');
  }

  const bookingCode = ticket.bookingCode.trim().toUpperCase();
  const showtimeDocId = toShowtimeDocId(ticket.showtimeKey);
  const showtimeRef = doc(db, 'showtimes', showtimeDocId);
  const bookingRef = doc(db, 'bookings', bookingCode);
  const ticketPassRef = doc(db, 'ticket_passes', bookingCode);
  const newSeatIds = ticket.seats.map((s) => s.id);
  const seatSummary = ticket.seats
    .map((s) => `${s.id} (${s.tierLabel})`)
    .join(', ')
    .slice(0, 400);
  const addonsSummary = ticket.addons
    .map((a) => `${a.name} x${a.quantity}`)
    .join(', ')
    .slice(0, 400);

  try {
    await runTransaction(db, async (tx) => {
      const showtimeSnap = await tx.get(showtimeRef);
      const existingSeats: string[] = showtimeSnap.exists()
        ? ((showtimeSnap.data().bookedSeatIds as string[]) ?? [])
        : [];
      const existingSet = new Set(existingSeats);
      const conflicted = newSeatIds.filter((id) => existingSet.has(id));
      if (conflicted.length > 0) {
        throw new CloudSeatConflictError(
          `Seats ${conflicted.join(', ')} were just booked by another user. Please pick different seats.`,
          conflicted,
        );
      }

      const mergedSeats = Array.from(new Set([...existingSeats, ...newSeatIds]));

      tx.set(showtimeRef, {
        showtimeKey: ticket.showtimeKey.slice(0, 160),
        venueId: ticket.venueId.slice(0, 80),
        movieId: ticket.movieId.slice(0, 80),
        dateId: ticket.dateId.slice(0, 20),
        showtime: ticket.showtime.slice(0, 20),
        bookedSeatIds: mergedSeats,
        updatedAt: serverTimestamp(),
      });

      tx.set(bookingRef, {
        bookingCode: bookingCode.slice(0, 24),
        ownerUid: user.uid,
        showtimeKey: ticket.showtimeKey.slice(0, 160),
        venueId: ticket.venueId.slice(0, 80),
        venueName: ticket.venueName.slice(0, 120),
        hallName: ticket.hallName.slice(0, 120),
        movieId: ticket.movieId.slice(0, 80),
        movieTitle: ticket.movieTitle.slice(0, 160),
        dateId: ticket.dateId.slice(0, 20),
        dateLabel: ticket.dateLabel.slice(0, 60),
        showtime: ticket.showtime.slice(0, 20),
        seatIds: newSeatIds,
        seatSummary,
        reclineMode: ticket.reclineMode,
        addonsSummary,
        addonsSubtotal: ticket.summary.addonsSubtotal,
        ticketSubtotal: ticket.summary.ticketSubtotal,
        convenienceFee: ticket.summary.convenienceFee,
        gstAmount: ticket.summary.gstAmount,
        grandTotal: ticket.summary.total,
        paymentMethod: ticket.paymentMethod.slice(0, 80),
        guestName: ticket.guest.fullName.trim().slice(0, 100),
        guestEmail: ticket.guest.email.trim().slice(0, 160),
        guestPhone: ticket.guest.phone.trim().slice(0, 25),
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });

      tx.set(ticketPassRef, buildTicketPassPayload({ ...ticket, bookingCode }, user.uid));
    });
  } catch (error) {
    if (error instanceof CloudSeatConflictError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingCode}`);
  }
}

function parseAddonsSummary(summary: string): AddonSelection[] {
  if (!summary || !summary.trim()) return [];
  const items: AddonSelection[] = [];
  for (const part of summary.split(',')) {
    const match = part.trim().match(/^(.+?)\s+x(\d+)$/i);
    if (!match) continue;
    const name = match[1].trim();
    const quantity = Math.max(1, Math.min(10, Number(match[2]) || 1));
    const catalog = FOOD_ADDONS.find((f) => f.name.toLowerCase() === name.toLowerCase());
    const unitPrice = catalog?.price ?? 0;
    items.push({
      id: catalog?.id ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: catalog?.name ?? name,
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
    });
  }
  return items;
}

export async function fetchCloudBookingsForUser(
  uid: string,
): Promise<ConfirmedTicket[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, 'bookings'),
      where('ownerUid', '==', uid),
      limit(40),
    );
    const snap = await getDocs(q);
    const tickets: ConfirmedTicket[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      if (data.status === 'cancelled') continue;
      const venueId = typeof data.venueId === 'string' ? data.venueId : 'pvr-luxe';
      const movieId = typeof data.movieId === 'string' ? data.movieId : 'avengers-doomsday';
      const dateId = typeof data.dateId === 'string' ? data.dateId : '';
      const showtime = typeof data.showtime === 'string' ? data.showtime : '06:30 PM';
      const seatIds = Array.isArray(data.seatIds)
        ? data.seatIds.filter((s): s is string => typeof s === 'string')
        : [];
      const seatCatalog = generateSeats(venueId, movieId, dateId, showtime);
      const seatMap = new Map(seatCatalog.map((s) => [s.id, s]));
      const seats = seatIds
        .map((id) => seatMap.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
      const reclineRaw = data.reclineMode;
      const reclineMode: ReclineMode =
        reclineRaw === 'upright' || reclineRaw === 'lounge' || reclineRaw === 'full'
          ? reclineRaw
          : 'lounge';
      const createdAtTs = data.createdAt as { toDate?: () => Date } | undefined;
      const issuedAt =
        createdAtTs && typeof createdAtTs.toDate === 'function'
          ? createdAtTs.toDate().toISOString()
          : new Date().toISOString();

      tickets.push({
        bookingCode: typeof data.bookingCode === 'string' ? data.bookingCode : d.id,
        showtimeKey:
          typeof data.showtimeKey === 'string'
            ? data.showtimeKey
            : `${venueId}::${movieId}::${dateId}::${showtime}`,
        venueId,
        venueName: typeof data.venueName === 'string' ? data.venueName : venueId,
        hallName: typeof data.hallName === 'string' ? data.hallName : '',
        movieId,
        movieTitle: typeof data.movieTitle === 'string' ? data.movieTitle : movieId,
        dateId,
        dateLabel: typeof data.dateLabel === 'string' ? data.dateLabel : dateId,
        showtime,
        seats,
        reclineMode,
        addons: parseAddonsSummary(
          typeof data.addonsSummary === 'string' ? data.addonsSummary : '',
        ),
        summary: {
          count: seatIds.length,
          ticketSubtotal: Number(data.ticketSubtotal) || 0,
          addonsSubtotal: Number(data.addonsSubtotal) || 0,
          promoCode: typeof data.promoCode === 'string' ? data.promoCode : null,
          promoDiscount: Number(data.promoDiscount) || 0,
          convenienceFee: Number(data.convenienceFee) || 0,
          gstAmount: Number(data.gstAmount) || 0,
          total: Number(data.grandTotal) || 0,
        },
        guest: {
          fullName: typeof data.guestName === 'string' ? data.guestName : '',
          email: typeof data.guestEmail === 'string' ? data.guestEmail : '',
          phone: typeof data.guestPhone === 'string' ? data.guestPhone : '',
        },
        paymentMethod: typeof data.paymentMethod === 'string' ? data.paymentMethod : 'UPI',
        issuedAt,
        syncedToCloud: true,
      });
    }
    return tickets.sort(
      (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCloudBookingCodesForUser(
  uid: string,
): Promise<string[]> {
  const tickets = await fetchCloudBookingsForUser(uid);
  return tickets.map((t) => t.bookingCode);
}

/**
 * Atomically marks a booking as cancelled and removes its seats from the
 * Firestore showtime occupancy document when the user is signed in.
 */
export async function syncCancellationToFirestore(
  ticket: ConfirmedTicket,
  user: User,
): Promise<void> {
  if (!user.emailVerified) return;
  const bookingCode = ticket.bookingCode.trim().toUpperCase();
  const showtimeDocId = toShowtimeDocId(ticket.showtimeKey);
  const showtimeRef = doc(db, 'showtimes', showtimeDocId);
  const bookingRef = doc(db, 'bookings', bookingCode);
  const ticketPassRef = doc(db, 'ticket_passes', bookingCode);
  const releasedSeats = new Set(ticket.seats.map((s) => s.id));

  try {
    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (bookingSnap.exists()) {
        tx.update(bookingRef, { status: 'cancelled' });
      }
      const passSnap = await tx.get(ticketPassRef);
      if (passSnap.exists()) {
        tx.update(ticketPassRef, { status: 'cancelled' });
      }
      const showtimeSnap = await tx.get(showtimeRef);
      if (showtimeSnap.exists()) {
        const existingSeats: string[] = Array.isArray(showtimeSnap.data().bookedSeatIds)
          ? (showtimeSnap.data().bookedSeatIds as string[])
          : [];
        const remaining = existingSeats.filter((id) => !releasedSeats.has(id));
        tx.update(showtimeRef, {
          bookedSeatIds: remaining,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch {
    // Server store remains authoritative if cloud sync fails or lacks admin permission
  }
}
