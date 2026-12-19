import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProgrammedMovieOption,
  calculateRefundBreakdown,
  calculateWalletCashback,
  checkCancellationEligibility,
  computeWalletApplication,
  evaluateGateScan,
  generateTransferCode,
  validateProgrammedMovie,
  validateTransferClaimRecipient,
} from './operations';
import { generateSeats, calculateBookingSummary, type ConfirmedTicket } from './seating';

function makeSampleTicket(overrides: Partial<ConfirmedTicket> = {}): ConfirmedTicket {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-25', '06:30 PM');
  const g9 = seats.find((s) => s.id === 'G9')!;
  const g10 = seats.find((s) => s.id === 'G10')!;
  const summary = calculateBookingSummary([g9, g10], { 'salted-popcorn': 1 }, 'WELCOME100');
  return {
    bookingCode: 'CV3D-OPTEST',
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
    pickupCode: 'FB-4321',
    summary,
    guest: { fullName: 'Vikram Rao', email: 'vikram@example.in', phone: '+91 98450 11223' },
    paymentMethod: 'UPI (Google Pay)',
    issuedAt: '2026-12-19T10:00:00.000Z',
    status: 'confirmed',
    ...overrides,
  };
}

test('calculateWalletCashback returns 5% rounded INR credit', () => {
  assert.equal(calculateWalletCashback({ total: 1000 }), 50);
  assert.equal(calculateWalletCashback({ total: 803 }), 40);
  assert.equal(calculateWalletCashback({ total: 0 }), 0);
  assert.equal(calculateWalletCashback({ total: 12 }), 1);
});

test('checkCancellationEligibility enforces cutoff, cancelled, and checked-in checks', () => {
  const ticket = makeSampleTicket({ dateId: '2026-12-25', showtime: '06:30 PM' });

  const early = new Date(2026, 11, 25, 16, 0, 0); // 150 min before
  assert.equal(checkCancellationEligibility(ticket, early).eligible, true);
  assert.equal(checkCancellationEligibility(ticket, early).minutesUntilShow, 150);

  const tooLate = new Date(2026, 11, 25, 18, 15, 0); // 15 min before (<30 cutoff)
  assert.equal(checkCancellationEligibility(ticket, tooLate).eligible, false);
  assert.match(checkCancellationEligibility(ticket, tooLate).reason || '', /30 minutes/);

  const alreadyCancelled = makeSampleTicket({ status: 'cancelled' });
  assert.equal(checkCancellationEligibility(alreadyCancelled, early).eligible, false);

  const checkedIn = makeSampleTicket({ checkedInAt: '2026-12-25T12:30:00.000Z' });
  assert.equal(checkCancellationEligibility(checkedIn, early).eligible, false);
});

test('calculateRefundBreakdown retains convenience fee & GST while refunding ticket + F&B', () => {
  const ticket = makeSampleTicket();
  // 600 tickets + 220 popcorn - 100 promo + 70 fee + 13 GST = 803 paid -> refund 720
  const breakdown = calculateRefundBreakdown(ticket.summary);
  assert.equal(breakdown.ticketSubtotal, 600);
  assert.equal(breakdown.addonsSubtotal, 220);
  assert.equal(breakdown.promoDiscount, 100);
  assert.equal(breakdown.convenienceFeeRetained, 70);
  assert.equal(breakdown.gstRetained, 13);
  assert.equal(breakdown.refundableAmount, 720);
});

test('computeWalletApplication supports disabled, partial, and full coverage cleanly', () => {
  const off = computeWalletApplication(1000, 500, false);
  assert.equal(off.walletApplied, 0);
  assert.equal(off.remainingPayable, 1000);
  assert.equal(off.isFullyCovered, false);

  const partial = computeWalletApplication(1000, 420, true);
  assert.equal(partial.walletApplied, 420);
  assert.equal(partial.remainingPayable, 580);
  assert.equal(partial.isFullyCovered, false);

  const full = computeWalletApplication(600, 950, true);
  assert.equal(full.walletApplied, 600);
  assert.equal(full.remainingPayable, 0);
  assert.equal(full.isFullyCovered, true);

  const capped = computeWalletApplication(1000, 900, true, 300);
  assert.equal(capped.walletApplied, 300);
  assert.equal(capped.remainingPayable, 700);
});

test('evaluateGateScan handles valid entry, duplicate rejection, cancelled, and missing IDs', () => {
  const notFound = evaluateGateScan(null, 'CV3D-NOPE');
  assert.equal(notFound.status, 'NOT_FOUND');

  const ticket = makeSampleTicket();
  const valid = evaluateGateScan(ticket, ticket.bookingCode, '2026-12-25T12:45:00.000Z');
  assert.equal(valid.status, 'VALID_ENTRY');
  assert.equal(valid.headline, 'VALID ENTRY');

  const scannedTicket = makeSampleTicket({ checkedInAt: '2026-12-25T12:45:00.000Z' });
  const duplicate = evaluateGateScan(scannedTicket, ticket.bookingCode);
  assert.equal(duplicate.status, 'ALREADY_SCANNED');
  assert.match(duplicate.headline, /^ALREADY SCANNED AT /);

  const cancelled = makeSampleTicket({ status: 'cancelled' });
  const denied = evaluateGateScan(cancelled, ticket.bookingCode);
  assert.equal(denied.status, 'CANCELLED');
});

test('transfer code generation & recipient claim validation work cleanly', () => {
  const code = generateTransferCode('ab12cd34ef56');
  assert.equal(code, 'TR-AB12-CD34');

  const bad = validateTransferClaimRecipient({ fullName: 'A', email: 'bad', phone: '123' });
  assert.ok(bad.fullName);
  assert.ok(bad.email);
  assert.ok(bad.phone);

  const ok = validateTransferClaimRecipient({
    fullName: 'Priya Nair',
    email: 'priya@example.in',
    phone: '+91 98111 22334',
  });
  assert.deepEqual(ok, {});
});

test('validateProgrammedMovie and buildProgrammedMovieOption produce valid catalog entries', () => {
  const invalid = validateProgrammedMovie({
    title: 'X',
    language: '',
    format: 'IMAX 3D',
    rating: 'PG-13',
    venueTier: 'Luxury Mall Lounge',
    showtime: 'bad',
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.rating);
  assert.ok(invalid.errors.showtime);

  const validInput = {
    title: 'Kantara Chapter 2',
    language: 'Kannada',
    format: 'IMAX 3D',
    rating: 'UA 16+',
    venueTier: 'Luxury Mall Lounge' as const,
    showtime: '06:30 PM',
    runtime: '2h 35m',
    genre: 'Action / Folklore',
    synopsis: 'Mythic prequel set in coastal Karnataka forests.',
  };
  assert.equal(validateProgrammedMovie(validInput).ok, true);

  const built = buildProgrammedMovieOption(validInput, '9901');
  assert.equal(built.id, 'custom-kantara-chapter-2-9901');
  assert.equal(built.posterCode, 'custom');
  assert.equal(built.isPartnerProgrammed, true);
  assert.equal(built.languages[0], 'Kannada');
  assert.equal(built.rating, 'UA 16+');
});
