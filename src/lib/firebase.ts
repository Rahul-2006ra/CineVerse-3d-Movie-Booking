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
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  toShowtimeDocId,
  type ConfirmedTicket,
} from '../utils/seating';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

export async function syncBookingToFirestore(
  ticket: ConfirmedTicket,
  user: User,
): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Verified Google account required to sync to Cloud Firestore.');
  }

  const showtimeDocId = toShowtimeDocId(ticket.showtimeKey);
  const showtimeRef = doc(db, 'showtimes', showtimeDocId);
  const bookingRef = doc(db, 'bookings', ticket.bookingCode);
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
      const mergedSeats = Array.from(new Set([...existingSeats, ...newSeatIds]));

      tx.set(showtimeRef, {
        showtimeKey: ticket.showtimeKey,
        venueId: ticket.venueId,
        movieId: ticket.movieId,
        dateId: ticket.dateId,
        showtime: ticket.showtime,
        bookedSeatIds: mergedSeats,
        updatedAt: serverTimestamp(),
      });

      tx.set(bookingRef, {
        bookingCode: ticket.bookingCode,
        ownerUid: user.uid,
        showtimeKey: ticket.showtimeKey,
        venueId: ticket.venueId,
        venueName: ticket.venueName,
        hallName: ticket.hallName,
        movieId: ticket.movieId,
        movieTitle: ticket.movieTitle,
        dateId: ticket.dateId,
        dateLabel: ticket.dateLabel,
        showtime: ticket.showtime,
        seatIds: newSeatIds,
        seatSummary,
        reclineMode: ticket.reclineMode,
        addonsSummary,
        addonsSubtotal: ticket.summary.addonsSubtotal,
        ticketSubtotal: ticket.summary.ticketSubtotal,
        convenienceFee: ticket.summary.convenienceFee,
        gstAmount: ticket.summary.gstAmount,
        grandTotal: ticket.summary.total,
        paymentMethod: ticket.paymentMethod,
        guestName: ticket.guest.fullName.trim().slice(0, 100),
        guestEmail: ticket.guest.email.trim().slice(0, 160),
        guestPhone: ticket.guest.phone.trim().slice(0, 25),
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${ticket.bookingCode}`);
  }
}

export async function fetchCloudBookingCodesForUser(
  uid: string,
): Promise<string[]> {
  const path = 'bookings';
  try {
    const q = query(
      collection(db, 'bookings'),
      where('ownerUid', '==', uid),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
