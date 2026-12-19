import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REFUND_SHIELD_PER_TICKET_INR,
  calculateBookingSummary,
  evaluatePromoCode,
  generateSeats,
  type ConfirmedTicket,
} from './seating';
import {
  buildWhatsappSplitMessage,
  calculateRefundBreakdown,
  calculateReviewSummary,
  calculateSplitBill,
  validateMovieReviewInput,
  type MovieReview,
} from './operations';
import {
  PLATFORM_TICKET_COMMISSION_RATE,
  THEATER_FNB_SHARE_RATE,
  calculateBoxOfficeAnalytics,
} from './analytics';
import {
  buildSmartConciergeRecommendations,
  parseConciergeQuery,
} from './concierge';
import { MOVIES } from '../data/movies';

function makeTicket(overrides: Partial<ConfirmedTicket> = {}): ConfirmedTicket {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-25', '06:30 PM');
  const g9 = seats.find((s) => s.id === 'G9')!;
  const g10 = seats.find((s) => s.id === 'G10')!;
  const summary = calculateBookingSummary(
    [g9, g10],
    { 'salted-popcorn': 1 },
    'HDFC15',
    true,
  );
  return {
    bookingCode: 'CV3D-SPRINT4',
    showtimeKey: 'pvr-luxe::avengers-doomsday::2026-12-25::06:30 PM',
    venueId: 'pvr-luxe',
    venueName: 'PVR Luxe Lounge (Koramangala)',
    movieId: 'avengers-doomsday',
    movieTitle: 'Avengers: Doomsday — IMAX 3D',
    hallName: 'Audi 01 • Grand Laser Dome',
    dateId: '2026-12-25',
    dateLabel: 'Fri, Dec 25',
    showtime: '06:30 PM',
    seats: [g9, g10],
    reclineMode: 'lounge',
    addons: [
      {
        id: 'salted-popcorn',
        name: 'Classic Salted Popcorn',
        unitPrice: 220,
        quantity: 1,
        lineTotal: 220,
      },
    ],
    pickupCode: 'FB-9001',
    summary,
    guest: { fullName: 'Aarav Mehta', email: 'aarav@example.in', phone: '+91 98450 12345' },
    paymentMethod: 'UPI (Google Pay)',
    issuedAt: '2026-12-19T12:00:00.000Z',
    status: 'confirmed',
    ...overrides,
  };
}

test('HDFC15 percentage bank promo caps at ₹150 and RUPAY50 applies flat ₹50', () => {
  const capped = evaluatePromoCode('hdfc15', 1400, 0);
  assert.equal(capped.error, null);
  assert.equal(capped.code, 'HDFC15');
  assert.equal(capped.discount, 150);

  const uncapped = evaluatePromoCode('HDFC15', 600, 0);
  assert.equal(uncapped.error, null);
  assert.equal(uncapped.discount, 90);

  const rupay = evaluatePromoCode('rupay50', 300, 0);
  assert.equal(rupay.error, null);
  assert.equal(rupay.code, 'RUPAY50');
  assert.equal(rupay.discount, 50);
});

test('calculateBookingSummary adds Refund Shield fee (+₹49/ticket) cleanly', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-25', '06:30 PM');
  const pair = [seats.find((s) => s.id === 'G9')!, seats.find((s) => s.id === 'G10')!];
  const withoutShield = calculateBookingSummary(pair, {}, '', false);
  const withShield = calculateBookingSummary(pair, {}, '', true);
  const expectedShield = pair.length * REFUND_SHIELD_PER_TICKET_INR;

  assert.equal(withoutShield.refundShieldEnabled, false);
  assert.equal(withoutShield.refundShieldFee, 0);
  assert.equal(withShield.refundShieldEnabled, true);
  assert.equal(withShield.refundShieldFee, expectedShield);
  assert.equal(withShield.total - withoutShield.total, expectedShield);
});

test('calculateRefundBreakdown refunds 100% with zero deductions when Refund Shield is enabled', () => {
  const ticket = makeTicket();
  const breakdown = calculateRefundBreakdown(ticket.summary);
  assert.equal(breakdown.refundShieldEnabled, true);
  assert.equal(breakdown.convenienceFeeRetained, 0);
  assert.equal(breakdown.gstRetained, 0);
  assert.equal(breakdown.refundableAmount, ticket.summary.total);
  assert.equal(breakdown.refundShieldFee, 98);
});

test('calculateSplitBill reconciles exact rupees across 2..8 friends and builds WhatsApp invite', () => {
  const ticket = makeTicket();
  for (const people of [2, 3, 5, 7, 8]) {
    const split = calculateSplitBill(ticket.summary, people);
    assert.equal(split.peopleCount, people);
    const sum = split.shares.reduce((acc, s) => acc + s.amount, 0);
    assert.equal(sum, ticket.summary.total);
    assert.equal(split.shares[0].label, 'You');
  }
  const split3 = calculateSplitBill(ticket.summary, 3);
  const msg = buildWhatsappSplitMessage(ticket, split3);
  assert.match(msg, /Split Bill \(3 ways\)/);
  assert.match(msg, /₹/);
  assert.doesNotMatch(msg, /\$/);
  assert.match(msg, /CV3D-SPRINT4/);
});

test('validateMovieReviewInput and calculateReviewSummary handle validation and averages', () => {
  assert.equal(validateMovieReviewInput({ reviewerName: 'A', rating: 5, comment: 'Awesome!' }).ok, false);
  assert.equal(validateMovieReviewInput({ reviewerName: 'Aarav', rating: 6, comment: 'Awesome!' }).ok, false);
  assert.equal(validateMovieReviewInput({ reviewerName: 'Aarav', rating: 5, comment: 'Hi' }).ok, false);
  assert.equal(
    validateMovieReviewInput({ reviewerName: 'Aarav', rating: 5, comment: 'Incredible IMAX laser sound!' }).ok,
    true,
  );

  const reviews: MovieReview[] = [
    {
      id: 'r1',
      movieId: 'avengers-doomsday',
      reviewerName: 'Aarav',
      rating: 5,
      comment: 'Loved it',
      isVerifiedBuyer: true,
      createdAt: '2026-12-19T12:00:00.000Z',
    },
    {
      id: 'r2',
      movieId: 'avengers-doomsday',
      reviewerName: 'Maya',
      rating: 4,
      comment: 'Great visuals',
      isVerifiedBuyer: false,
      createdAt: '2026-12-19T12:10:00.000Z',
    },
  ];
  const summary = calculateReviewSummary(reviews);
  assert.equal(summary.count, 2);
  assert.equal(summary.averageRating, 4.5);
  assert.equal(summary.verifiedCount, 1);
});

test('calculateBoxOfficeAnalytics computes settlement shares and retains ₹0 on shield cancellations', () => {
  const active = makeTicket({ bookingCode: 'CV3D-ACT1' });
  const shieldCancelled = makeTicket({
    bookingCode: 'CV3D-SHC1',
    status: 'cancelled',
    refundAmount: active.summary.total,
  });

  const stats = calculateBoxOfficeAnalytics([active, shieldCancelled]);
  const expectedTicketComm = Math.round(active.summary.ticketSubtotal * PLATFORM_TICKET_COMMISSION_RATE);
  const expectedFnbShare = Math.round(active.summary.addonsSubtotal * THEATER_FNB_SHARE_RATE);

  assert.equal(stats.totalBookings, 1);
  assert.equal(stats.cancelledBookings, 1);
  assert.equal(stats.refundShieldRevenue, active.summary.refundShieldFee);
  // Shield cancellation retains ₹0 fee and ₹0 GST, so totals match active booking exactly
  assert.equal(stats.platformConvenienceFees, active.summary.convenienceFee);
  assert.equal(stats.gstCollected, active.summary.gstAmount);
  assert.equal(stats.fnbTheaterShare, expectedFnbShare);
  assert.equal(
    stats.netTheaterPayout,
    Math.round(active.summary.ticketSubtotal - expectedTicketComm + expectedFnbShare),
  );
  assert.equal(stats.venueSettlements.length, 1);
  assert.equal(stats.venueSettlements[0].netTheaterPayout, stats.netTheaterPayout);
});

test('parseConciergeQuery and buildSmartConciergeRecommendations match budget, group, and snacks', () => {
  const intent = parseConciergeQuery('Plan a 2-ticket + snacks combo under ₹1,500 in Bangalore');
  assert.equal(intent.cityId, 'bengaluru');
  assert.equal(intent.groupSize, 2);
  assert.equal(intent.wantsSnacks, true);
  assert.equal(intent.maxBudget, 1500);

  const response = buildSmartConciergeRecommendations({
    query: 'Plan a 2-ticket + snacks combo under ₹1,500',
    movies: MOVIES,
    dateId: '2026-12-25',
    defaultCityId: 'bengaluru',
  });
  assert.equal(response.source, 'smart_matchmaker');
  assert.ok(response.recommendations.length > 0);
  const top = response.recommendations[0];
  assert.equal(top.seatIds.length, 2);
  assert.equal(top.promoCode, 'POPCORN50');
  assert.ok(top.estimatedTotal > 0);
});
