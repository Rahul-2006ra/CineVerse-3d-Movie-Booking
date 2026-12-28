import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IDEMPOTENCY_TTL_MS,
  SEAT_HOLD_TTL_MS,
  SEAT_HOLD_TTL_SECONDS,
  SqliteSeatStoreAdapter,
  buildCompositeSeatKey,
  hashIdempotencyPayload,
  sanitizeIdempotencyKey,
  toPublicReviews,
  type PendingPaymentOrderRecord,
} from './seatStoreAdapter.ts';
import { calculateBookingSummary, generateSeats, type ConfirmedTicket } from '../utils/seating.ts';

async function createMemoryStore() {
  const store = new SqliteSeatStoreAdapter(':memory:');
  await store.init();
  return store;
}

function makeOrder(overrides: Partial<PendingPaymentOrderRecord> = {}): PendingPaymentOrderRecord {
  return {
    orderId: 'order_test_001',
    idempotencyKey: 'ord_idem_0001',
    provider: 'sandbox_upi',
    mode: 'sandbox',
    orderToken: 'tok_abc',
    walletOnly: false,
    walletApplied: 0,
    showtimeKey: 'pvr-luxe::avengers-doomsday::2026-12-25::06:30 PM',
    venueId: 'pvr-luxe',
    venueName: 'PVR Luxe Lounge',
    cityName: 'Bengaluru',
    audiNumber: 'Audi 01',
    hallName: 'Audi 01 • Grand Laser Dome',
    movieId: 'avengers-doomsday',
    movieTitle: 'Avengers: Doomsday — IMAX 3D',
    dateId: '2026-12-25',
    dateLabel: 'Fri, Dec 25',
    showtime: '06:30 PM',
    seatIds: ['G9', 'G10'],
    reclineMode: 'lounge',
    addonQuantities: {},
    promoCode: null,
    refundShieldEnabled: false,
    guest: { fullName: 'Aarav Mehta', email: 'aarav@example.in', phone: '9845012345' },
    paymentMethod: 'UPI (Google Pay)',
    holdId: 'hold_1',
    amountInr: 683,
    amountPaise: 68300,
    totalOrderInr: 683,
    expiresAt: Date.now() + 600_000,
    consumed: false,
    ...overrides,
  };
}

function makeTicket(bookingCode: string, seatIds: string[] = ['G9', 'G10']): ConfirmedTicket {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-25', '06:30 PM');
  const picked = seats.filter((s) => seatIds.includes(s.id));
  return {
    bookingCode,
    showtimeKey: 'pvr-luxe::avengers-doomsday::2026-12-25::06:30 PM',
    venueId: 'pvr-luxe',
    venueName: 'PVR Luxe Lounge',
    movieId: 'avengers-doomsday',
    movieTitle: 'Avengers: Doomsday — IMAX 3D',
    hallName: 'Audi 01 • Grand Laser Dome',
    dateId: '2026-12-25',
    dateLabel: 'Fri, Dec 25',
    showtime: '06:30 PM',
    seats: picked,
    reclineMode: 'lounge',
    addons: [],
    summary: calculateBookingSummary(picked, {}, null, false),
    guest: { fullName: 'Aarav Mehta', email: 'aarav@example.in', phone: '9845012345' },
    paymentMethod: 'UPI (Google Pay)',
    issuedAt: new Date().toISOString(),
    status: 'confirmed',
  };
}

test('7-minute soft hold TTL constants and composite seat key builder', () => {
  assert.equal(SEAT_HOLD_TTL_MS, 7 * 60 * 1000);
  assert.equal(SEAT_HOLD_TTL_SECONDS, 420);
  const key = buildCompositeSeatKey({
    movieId: 'avengers-doomsday',
    venueId: 'pvr-luxe',
    dateId: '2026-12-25',
    timeSlot: '06:30 PM',
    seatId: 'g9',
  });
  assert.equal(key, 'avengers-doomsday__pvr-luxe__2026-12-25__06_30PM__G9');
});

test('composite seat lock prevents conflicting holds (409) and isolates across showtimes', async () => {
  const store = await createMemoryStore();
  try {
    const t0 = 1_700_000_000_000;
    const h1 = await store.acquireSeatHold({
      movieId: 'avengers-doomsday',
      venueId: 'pvr-luxe',
      dateId: '2026-12-25',
      timeSlot: '06:30 PM',
      seatIds: ['G9', 'G10'],
      holdId: 'hold_alpha',
      now: t0,
    });
    assert.equal(h1.ok, true);
    if (h1.ok) {
      assert.equal(h1.expiresAt - t0, SEAT_HOLD_TTL_MS);
      assert.equal(h1.durationSeconds, 420);
    }

    // Different hold trying to grab overlapping G10 in same showtime -> 409
    const conflict = await store.acquireSeatHold({
      movieId: 'avengers-doomsday',
      venueId: 'pvr-luxe',
      dateId: '2026-12-25',
      timeSlot: '06:30 PM',
      seatIds: ['G10', 'G11'],
      holdId: 'hold_beta',
      now: t0 + 10_000,
    });
    assert.equal(conflict.ok, false);
    if (!conflict.ok) {
      assert.equal(conflict.status, 409);
      assert.deepEqual(conflict.conflictedSeats, ['G10']);
    }

    // Same seat IDs in a different showtime slot -> allowed
    const otherSlot = await store.acquireSeatHold({
      movieId: 'avengers-doomsday',
      venueId: 'pvr-luxe',
      dateId: '2026-12-25',
      timeSlot: '10:00 PM',
      seatIds: ['G9', 'G10'],
      holdId: 'hold_gamma',
      now: t0 + 10_000,
    });
    assert.equal(otherSlot.ok, true);
  } finally {
    await store.close();
  }
});

test('expired 7-minute holds never block subsequent holds and explicit expireHolds sweeps cleanly', async () => {
  const store = await createMemoryStore();
  try {
    const t0 = 1_700_000_000_000;
    await store.acquireSeatHold({
      movieId: 'avengers-doomsday',
      venueId: 'pvr-luxe',
      dateId: '2026-12-25',
      timeSlot: '06:30 PM',
      seatIds: ['G9'],
      holdId: 'hold_expiring',
      now: t0,
    });
    await store.acquireSeatHold({
      movieId: 'avengers-doomsday',
      venueId: 'pvr-luxe',
      dateId: '2026-12-25',
      timeSlot: '10:00 PM',
      seatIds: ['G9'],
      holdId: 'hold_fresh',
      now: t0 + 6 * 60 * 1000,
    });

    // At t0 + 7m + 1s, hold_expiring is expired; hold_fresh still has 6m remaining
    const swept = await store.expireHolds(t0 + SEAT_HOLD_TTL_MS + 1000);
    assert.equal(swept.expiredCount, 1);
    assert.equal(swept.activeHolds, 1);

    const reclaimed = await store.acquireSeatHold({
      movieId: 'avengers-doomsday',
      venueId: 'pvr-luxe',
      dateId: '2026-12-25',
      timeSlot: '06:30 PM',
      seatIds: ['G9'],
      holdId: 'hold_new_guest',
      now: t0 + SEAT_HOLD_TTL_MS + 2000,
    });
    assert.equal(reclaimed.ok, true);
  } finally {
    await store.close();
  }
});

test('idempotency keys replay identically and detect mismatched request hashes', async () => {
  const store = await createMemoryStore();
  try {
    assert.equal(sanitizeIdempotencyKey('short'), null);
    assert.equal(sanitizeIdempotencyKey('bad key with spaces'), null);
    const validKey = sanitizeIdempotencyKey('ord_retry_key_12345');
    assert.equal(validKey, 'ord_retry_key_12345');

    const h1 = hashIdempotencyPayload({ seatIds: ['G9', 'G10'], amount: 683 });
    const h2 = hashIdempotencyPayload({ amount: 683, seatIds: ['G9', 'G10'] });
    const h3 = hashIdempotencyPayload({ seatIds: ['G9'], amount: 341 });
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);

    const now = Date.now();
    await store.saveIdempotencyRecord({
      scope: 'create_order',
      idempotencyKey: validKey!,
      requestHash: h1,
      responseStatus: 201,
      responseBody: { orderId: 'order_123', amountInr: 683 },
      createdAt: now,
      expiresAt: now + IDEMPOTENCY_TTL_MS,
    });

    const loaded = await store.getIdempotencyRecord('create_order', validKey!, now + 1000);
    assert.ok(loaded);
    assert.equal(loaded.responseBody.orderId, 'order_123');
    assert.equal(loaded.requestHash, h2);
  } finally {
    await store.close();
  }
});

test('commitBookingTransaction prevents double-booking, replays duplicate verify idempotently, and cancel releases seats', async () => {
  const store = await createMemoryStore();
  try {
    const order = makeOrder();
    await store.savePendingOrder(order);
    const hold = await store.acquireSeatHold({
      movieId: order.movieId,
      venueId: order.venueId,
      dateId: order.dateId,
      timeSlot: order.showtime,
      seatIds: order.seatIds,
      holdId: order.holdId,
    });
    assert.equal(hold.ok, true);

    const ticket = makeTicket('CV3D-TXTEST1', ['G9', 'G10']);
    const firstCommit = await store.commitBookingTransaction({
      orderId: order.orderId,
      ticket,
      movieId: order.movieId,
      venueId: order.venueId,
      dateId: order.dateId,
      timeSlot: order.showtime,
      seatIds: order.seatIds,
      excludeHoldId: order.holdId,
      walletApplied: 0,
      cashbackEarned: 34,
    });
    assert.equal(firstCommit.ok, true);
    if (firstCommit.ok) {
      assert.equal(firstCommit.idempotentReplay, false);
      assert.equal(firstCommit.walletBalance, 34);
    }

    // Replaying same payment order must return identical ticket without double cashback
    const replay = await store.commitBookingTransaction({
      orderId: order.orderId,
      ticket: makeTicket('CV3D-SHOULDNOTSAVE', ['G9', 'G10']),
      movieId: order.movieId,
      venueId: order.venueId,
      dateId: order.dateId,
      timeSlot: order.showtime,
      seatIds: order.seatIds,
      excludeHoldId: order.holdId,
      walletApplied: 0,
      cashbackEarned: 34,
    });
    assert.equal(replay.ok, true);
    if (replay.ok) {
      assert.equal(replay.idempotentReplay, true);
      assert.equal(replay.ticket.bookingCode, 'CV3D-TXTEST1');
      assert.equal(replay.walletBalance, 34); // NOT 68!
    }

    // Release hold must NEVER delete permanently booked seat locks
    await store.releaseSeatHold(order.holdId!);
    const bookedAfterRelease = await store.getBookedSeatsByShowtime(order.showtimeKey);
    assert.deepEqual(bookedAfterRelease.sort(), ['G10', 'G9']);

    // Different guest trying to hold booked seat G9 -> 409
    const blocked = await store.acquireSeatHold({
      movieId: order.movieId,
      venueId: order.venueId,
      dateId: order.dateId,
      timeSlot: order.showtime,
      seatIds: ['G9'],
      holdId: 'hold_other',
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.status, 409);

    // Cancel booking releases seats and credits refund atomically
    const cancelled = await store.cancelBookingTransaction({
      bookingCode: 'CV3D-TXTEST1',
      refundMethod: 'wallet',
      refundAmount: 600,
      cancelledAt: new Date().toISOString(),
    });
    assert.equal(cancelled.ok, true);
    if (cancelled.ok) {
      assert.equal(cancelled.walletBalance, 634);
      assert.deepEqual(cancelled.bookedByShowtime[order.showtimeKey] ?? [], []);
    }
  } finally {
    await store.close();
  }
});

test('occupancy-only state omits guest PII and strips bookingCode from public reviews', async () => {
  const store = await createMemoryStore();
  try {
    const order = makeOrder();
    await store.savePendingOrder(order);
    await store.commitBookingTransaction({
      orderId: order.orderId,
      ticket: makeTicket('CV3D-PII001', ['G9', 'G10']),
      movieId: order.movieId,
      venueId: order.venueId,
      dateId: order.dateId,
      timeSlot: order.showtime,
      seatIds: order.seatIds,
      walletApplied: 0,
      cashbackEarned: 20,
    });
    await store.saveMovieReview({
      id: 'rev_1',
      movieId: 'avengers-doomsday',
      reviewerName: 'Aarav',
      rating: 5,
      comment: 'Awesome screen!',
      isVerifiedBuyer: true,
      bookingCode: 'CV3D-PII001',
      createdAt: new Date().toISOString(),
    });

    const state = await store.getOccupancyState();
    const serialized = JSON.stringify(state);
    assert.equal(serialized.includes('aarav@example.in'), false);
    assert.equal(serialized.includes('9845012345'), false);
    assert.equal(serialized.includes('CV3D-PII001'), false);
    assert.equal('bookings' in state, false);
    assert.deepEqual(state.bookedByShowtime[order.showtimeKey]?.sort(), ['G10', 'G9']);

    const pubReviews = toPublicReviews(await store.getReviewsByMovie());
    assert.equal('bookingCode' in pubReviews['avengers-doomsday'][0], false);
  } finally {
    await store.close();
  }
});
