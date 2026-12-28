import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITIES,
  MOVIES,
  SHOWTIMES,
  VENUES,
  generateRollingShowDates,
  getFirstAvailableShowtime,
  isShowtimeInPast,
} from '../data/movies';
import { calculateBoxOfficeAnalytics } from './analytics';
import {
  CAMERA_BOUNDS,
  CAMERA_PRESETS,
  RECLINE_CONFIGS,
  computeSeatInspectionPose,
  computeSeatPovPose,
  computeSeatViewingStats,
  findBestAvailableSeats,
  getMinSafeCameraY,
  orbitCameraSpherical,
} from './cameraPresets';
import {
  AUDITORIUM_ROWS,
  FOOD_ADDONS,
  calculateBookingSummary,
  evaluatePromoCode,
  formatCurrency,
  generatePickupCode,
  generateSeats,
  getShowtimeKey,
  toShowtimeDocId,
  toggleSeatSelection,
  validateGuestForm,
  type ConfirmedTicket,
} from './seating';

test('generates 204 seats across rows A-L with venue-specific INR pricing', () => {
  // City Classic Cinema
  const classicSeats = generateSeats('city-classic', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  assert.equal(classicSeats.length, 204);
  assert.equal(classicSeats.find((s) => s.id === 'B4')?.price, 250);
  assert.equal(classicSeats.find((s) => s.id === 'G9')?.price, 300);
  assert.equal(classicSeats.find((s) => s.id === 'L10')?.price, 500);

  // PVR Luxe Lounge
  const pvrSeats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  assert.equal(pvrSeats.find((s) => s.id === 'B4')?.price, 300);
  assert.equal(pvrSeats.find((s) => s.id === 'K8')?.price, 550);
  assert.equal(pvrSeats.find((s) => s.id === 'L10')?.price, 600);

  // Orion Mall IMAX & Gold Class
  const orionSeats = generateSeats('orion-imax-gold', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  assert.equal(orionSeats.find((s) => s.id === 'G9')?.price, 800);
  assert.equal(orionSeats.find((s) => s.id === 'L10')?.price, 1000);
});

test('formatCurrency formats INR with Indian grouping and zero dollar symbols', () => {
  assert.equal(formatCurrency(250), '₹250');
  assert.equal(formatCurrency(1000), '₹1,000');
  assert.equal(formatCurrency(1450), '₹1,450');
  assert.equal(formatCurrency(125000), '₹1,25,000');
});

test('rows step upward from front to back with no overlapping coordinates', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  for (let i = 1; i < AUDITORIUM_ROWS.length; i++) {
    const prevRowSeat = seats.find((s) => s.row === AUDITORIUM_ROWS[i - 1])!;
    const currRowSeat = seats.find((s) => s.row === AUDITORIUM_ROWS[i])!;
    assert.ok(currRowSeat.floorY > prevRowSeat.floorY);
    assert.ok(currRowSeat.position[2] > prevRowSeat.position[2]);
  }
});

test('toggleSeatSelection rejects booked seats and enforces max selection cap', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const bookedSeat = seats.find((s) => s.isBooked)!;
  const availableSeats = seats.filter((s) => !s.isBooked);

  const rejected = toggleSeatSelection([], bookedSeat);
  assert.deepEqual(rejected.nextSelectedIds, []);
  assert.equal(rejected.limitReached, false);

  let selected: string[] = [];
  for (let i = 0; i < 8; i++) {
    const res = toggleSeatSelection(selected, availableSeats[i], 8);
    selected = res.nextSelectedIds;
  }
  assert.equal(selected.length, 8);

  const ninth = toggleSeatSelection(selected, availableSeats[8], 8);
  assert.equal(ninth.limitReached, true);
});

test('calculateBookingSummary computes INR subtotal, ₹35/ticket convenience fee, 18% GST, and grand total', () => {
  const pvrSeats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const l10 = pvrSeats.find((s) => s.id === 'L10')!; // 600
  const g9 = pvrSeats.find((s) => s.id === 'G9')!; // 300

  const empty = calculateBookingSummary([]);
  assert.equal(empty.total, 0);

  // 1 ticket: ₹600 + ₹35 fee + Math.round(35 * 0.18 = 6.3 -> 6) GST = ₹641
  const single = calculateBookingSummary([l10]);
  assert.equal(single.ticketSubtotal, 600);
  assert.equal(single.convenienceFee, 35);
  assert.equal(single.gstAmount, 6);
  assert.equal(single.total, 641);

  // 2 tickets: ₹900 + ₹70 fee + Math.round(70 * 0.18 = 12.6 -> 13) GST = ₹983
  const pair = calculateBookingSummary([l10, g9]);
  assert.equal(pair.count, 2);
  assert.equal(pair.ticketSubtotal, 900);
  assert.equal(pair.convenienceFee, 70);
  assert.equal(pair.gstAmount, 13);
  assert.equal(pair.total, 983);
});

test('validateGuestForm validates Indian 10-digit mobile numbers cleanly', () => {
  const bad = validateGuestForm({ fullName: 'A', email: 'not-email', phone: '98765' });
  assert.ok(bad.fullName);
  assert.ok(bad.email);
  assert.ok(bad.phone);

  const good = validateGuestForm({
    fullName: 'Aarav Sharma',
    email: 'aarav@example.in',
    phone: '+91 98765 43210',
  });
  assert.deepEqual(good, {});
});

test('generateRollingShowDates produces 15 consecutive days crossing month/year boundaries and shifts forward daily', () => {
  const dec25 = new Date(2026, 11, 25, 14, 30, 0); // Dec 25, 2026 local
  const window1 = generateRollingShowDates(dec25);
  assert.equal(window1.length, 15);
  assert.equal(window1[0].id, '2026-12-25');
  assert.equal(window1[0].isToday, true);
  assert.equal(window1[7].id, '2027-01-01');
  assert.equal(window1[14].id, '2027-01-08');
  assert.equal(window1[14].isToday, false);

  // Next day shifts forward automatically: Dec 25 drops off, Jan 9 appears at Day 14
  const dec26 = new Date(2026, 11, 26, 0, 5, 0);
  const window2 = generateRollingShowDates(dec26);
  assert.equal(window2.length, 15);
  assert.equal(window2[0].id, '2026-12-26');
  assert.equal(window2[0].isToday, true);
  assert.equal(window2[14].id, '2027-01-09');
});

test('catalog contains all 8 requested movies with unique verified official trailers running across all 15 days with 4 showtimes', () => {
  const expectedSubtitles = [
    'Avengers: Doomsday',
    'Avatar: Fire and Ash',
    'The Fantastic Four: First Steps',
    'Thunderbolts*',
    'Captain America: Brave New World',
    'Deadpool & Wolverine',
    'Inside Out 2',
    'Moana 2',
  ];
  assert.equal(MOVIES.length, 8);
  const seenTrailerIds = new Set<string>();
  for (const name of expectedSubtitles) {
    const movie = MOVIES.find((m) => m.subtitle === name);
    assert.ok(movie, `Missing movie: ${name}`);
    assert.ok(movie.trailer?.youtubeId, `Missing official YouTube trailer ID for ${name}`);
    assert.ok(!seenTrailerIds.has(movie.trailer.youtubeId), `Duplicate trailer ID reused on ${name}`);
    seenTrailerIds.add(movie.trailer.youtubeId);
    assert.ok(movie.trailer.officialChannel.length > 0, `Missing official channel for ${name}`);
    assert.ok(movie.trailer.watchUrl.startsWith('https://www.youtube.com/watch?v='), `Invalid watch URL for ${name}`);
  }
  assert.deepEqual([...SHOWTIMES], ['10:15 AM', '01:45 PM', '06:30 PM', '10:00 PM']);

  const dates = generateRollingShowDates(new Date(2026, 11, 17));
  // Verify Day 0 and Day 14 both return live seat availability for every movie and showtime
  for (const d of [dates[0], dates[14]]) {
    for (const movie of MOVIES) {
      for (const time of SHOWTIMES) {
        const seats = generateSeats('pvr-luxe', movie.id, d.id, time);
        const openCount = seats.filter((s) => !s.isBooked).length;
        assert.ok(openCount > 0 && openCount <= 204);
      }
    }
  }
});

test('all 360-degree camera presets and close-up seat inspection poses stay strictly inside auditorium interior bounds', () => {
  for (const [id, pose] of Object.entries(CAMERA_PRESETS)) {
    const [cx, cy, cz] = pose.position;
    const [tx, ty, tz] = pose.target;
    assert.ok(cx >= CAMERA_BOUNDS.camMinX && cx <= CAMERA_BOUNDS.camMaxX, `${id} camX out of bounds`);
    assert.ok(cy >= CAMERA_BOUNDS.camMinY && cy <= CAMERA_BOUNDS.camMaxY, `${id} camY out of bounds`);
    assert.ok(cz >= CAMERA_BOUNDS.camMinZ && cz <= CAMERA_BOUNDS.camMaxZ, `${id} camZ out of bounds`);
    assert.ok(tx >= CAMERA_BOUNDS.targetMinX && tx <= CAMERA_BOUNDS.targetMaxX, `${id} targetX out of bounds`);
    assert.ok(ty >= CAMERA_BOUNDS.targetMinY && ty <= CAMERA_BOUNDS.targetMaxY, `${id} targetY out of bounds`);
    assert.ok(tz >= CAMERA_BOUNDS.targetMinZ && tz <= CAMERA_BOUNDS.targetMaxZ, `${id} targetZ out of bounds`);
  }

  // Test close-up seat inspection across all 204 seats (including edge seats A1, A18, L1, L12)
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  for (const seat of seats) {
    const pose = computeSeatInspectionPose(seat);
    const [cx, cy, cz] = pose.position;
    const [tx, ty, tz] = pose.target;
    const dx = cx - tx;
    const dy = cy - ty;
    const dz = cz - tz;
    const dist = Math.hypot(dx, dy, dz);
    assert.ok(dist >= 2.5 && dist <= 5.0, `Unexpected inspection distance ${dist} for ${seat.id}`);
    assert.ok(cx >= CAMERA_BOUNDS.camMinX && cx <= CAMERA_BOUNDS.camMaxX);
    assert.ok(cy >= getMinSafeCameraY(cz) && cy <= CAMERA_BOUNDS.camMaxY, `${seat.id} camY ${cy} < minSafeY ${getMinSafeCameraY(cz)}`);
    assert.ok(cz >= CAMERA_BOUNDS.camMinZ && cz <= CAMERA_BOUNDS.camMaxZ);
  }
});

test('orbitCameraSpherical traverses full 360 degrees across all quadrants while staying inside auditorium bounds', () => {
  const target = CAMERA_PRESETS.overview.target;
  let pos: [number, number, number] = [...CAMERA_PRESETS.overview.position];

  let sawPosX = false;
  let sawNegX = false;
  let sawNegZ = false;
  let sawPosZ = false;

  // Step 360 degrees in 24 increments (~15 deg each)
  const step = (Math.PI * 2) / 24;
  for (let i = 0; i < 24; i++) {
    pos = orbitCameraSpherical(pos, target, { deltaAzimuth: step });
    assert.ok(pos[0] >= CAMERA_BOUNDS.camMinX && pos[0] <= CAMERA_BOUNDS.camMaxX);
    assert.ok(pos[1] >= getMinSafeCameraY(pos[2]) && pos[1] <= CAMERA_BOUNDS.camMaxY);
    assert.ok(pos[2] >= CAMERA_BOUNDS.camMinZ && pos[2] <= CAMERA_BOUNDS.camMaxZ);

    if (pos[0] - target[0] > 4) sawPosX = true;
    if (pos[0] - target[0] < -4) sawNegX = true;
    if (pos[2] - target[2] < -4) sawNegZ = true;
    if (pos[2] - target[2] > 4) sawPosZ = true;
  }

  assert.ok(sawPosX && sawNegX && sawNegZ && sawPosZ, 'Camera did not visit all 4 quadrants');

  // Verify wide polar clamping [0.08, Math.PI * 0.49] & sloped rear floor clamping
  const overhead = orbitCameraSpherical([0, 6, 2], [0, 2, -2], { deltaPolar: -10 });
  const overheadRadius = Math.hypot(overhead[0] - 0, overhead[1] - 2, overhead[2] + 2);
  const overheadPhi = Math.acos((overhead[1] - 2) / overheadRadius);
  assert.ok(overheadPhi >= 0.079 && overheadPhi <= 0.09);

  const lowRear = orbitCameraSpherical([0, 8.8, 13.2], [0, 2.8, -2.0], { deltaPolar: 10 });
  assert.ok(lowRear[1] >= getMinSafeCameraY(lowRear[2]), 'Camera dipped beneath rear terrace floor');

  const zoomedIn = orbitCameraSpherical([0, 4, 3], [0, 2, -2], { zoomScale: 0.05, minDistance: 2.5 });
  const zoomedDist = Math.hypot(zoomedIn[0] - 0, zoomedIn[1] - 2, zoomedIn[2] + 2);
  assert.ok(zoomedDist >= 2.49);
});

test('computeSeatPovPose stays inside bounds across all 204 seats and adjusts posture cleanly per recline mode', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const l10 = seats.find((s) => s.id === 'L10')!;

  const upright = computeSeatPovPose(l10, 'upright');
  const lounge = computeSeatPovPose(l10, 'lounge');
  const full = computeSeatPovPose(l10, 'full');

  // Leaning further back lowers eye height and shifts Z slightly backward toward headrest
  assert.ok(upright.position[1] > lounge.position[1]);
  assert.ok(lounge.position[1] > full.position[1]);
  assert.ok(full.position[2] > lounge.position[2]);
  assert.ok(lounge.position[2] > upright.position[2]);
  assert.ok(RECLINE_CONFIGS.full.backrestTiltRad > RECLINE_CONFIGS.lounge.backrestTiltRad);
  assert.ok(RECLINE_CONFIGS.lounge.backrestTiltRad > RECLINE_CONFIGS.upright.backrestTiltRad);

  // Every seat's POV target is 1.8m forward along the sightline toward the screen inside bounds
  for (const seat of seats) {
    const pose = computeSeatPovPose(seat, 'lounge');
    assert.ok(pose.position[0] >= CAMERA_BOUNDS.camMinX && pose.position[0] <= CAMERA_BOUNDS.camMaxX);
    assert.ok(pose.position[1] >= CAMERA_BOUNDS.camMinY && pose.position[1] <= CAMERA_BOUNDS.camMaxY);
    assert.ok(pose.position[2] >= CAMERA_BOUNDS.camMinZ && pose.position[2] <= CAMERA_BOUNDS.camMaxZ);
    assert.ok(pose.target[2] < pose.position[2], `${seat.id} target must look forward toward -Z screen`);
  }
});

test('computeSeatViewingStats classifies center, front immersion, and wide-angle seats accurately', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const g9 = seats.find((s) => s.id === 'G9')!;
  const a9 = seats.find((s) => s.id === 'A9')!;
  const a1 = seats.find((s) => s.id === 'A1')!;
  const l10 = seats.find((s) => s.id === 'L10')!;

  const g9Stats = computeSeatViewingStats(g9);
  assert.equal(g9Stats.qualityBadge, 'Prime Center');
  assert.ok(g9Stats.offCenterDeg <= 5);
  assert.ok(g9Stats.distanceMeters > 10 && g9Stats.distanceMeters < 20);
  assert.ok(g9Stats.qualityPercent >= 90 && g9Stats.qualityPercent <= 99);

  const a9Stats = computeSeatViewingStats(a9);
  assert.equal(a9Stats.qualityBadge, 'Front Immersion');
  assert.ok(a9Stats.qualityPercent >= 64 && a9Stats.qualityPercent < g9Stats.qualityPercent);

  const a1Stats = computeSeatViewingStats(a1);
  assert.equal(a1Stats.qualityBadge, 'Wide Angle');
  assert.ok(a1Stats.offCenterDeg > 25);
  assert.ok(a1Stats.qualityPercent >= 64 && a1Stats.qualityPercent < g9Stats.qualityPercent);

  const l10Stats = computeSeatViewingStats(l10);
  assert.ok(l10Stats.distanceMeters > 20);
  assert.ok(l10Stats.qualityBadge === 'Prime Center' || l10Stats.qualityBadge === 'Sweet Spot');
  assert.ok(l10Stats.qualityPercent >= 80 && l10Stats.qualityPercent <= 99);
});

test('calculateBookingSummary includes F&B add-ons and toShowtimeDocId produces safe Firestore IDs', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const g9 = seats.find((s) => s.id === 'G9')!; // 300

  assert.equal(FOOD_ADDONS.length, 3);
  const withAddons = calculateBookingSummary([g9], {
    'salted-popcorn': 1, // 220
    'caramel-coke-combo': 1, // 380
  });
  // 300 + 600 addons + 35 fee + 6 GST = 941
  assert.equal(withAddons.ticketSubtotal, 300);
  assert.equal(withAddons.addonsSubtotal, 600);
  assert.equal(withAddons.convenienceFee, 35);
  assert.equal(withAddons.gstAmount, 6);
  assert.equal(withAddons.total, 941);

  const key = getShowtimeKey('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const docId = toShowtimeDocId(key);
  assert.ok(/^[a-zA-Z0-9_-]+$/.test(docId));
});

test('multi-city venues cover Bengaluru default, Mumbai, Hyderabad, and Delhi NCR with past-showtime detection', () => {
  assert.equal(CITIES[0].id, 'bengaluru');
  for (const city of CITIES) {
    const cityVenues = VENUES.filter((v) => v.cityId === city.id);
    assert.ok(cityVenues.length >= 3, `Expected 3 venue tiers in ${city.name}`);
  }

  const midday = new Date(2026, 11, 19, 15, 0, 0); // 3:00 PM local
  assert.equal(isShowtimeInPast('2026-12-19', '10:15 AM', midday), true);
  assert.equal(isShowtimeInPast('2026-12-19', '01:45 PM', midday), true);
  assert.equal(isShowtimeInPast('2026-12-19', '06:30 PM', midday), false);
  assert.equal(isShowtimeInPast('2026-12-20', '10:15 AM', midday), false);
  assert.equal(getFirstAvailableShowtime('2026-12-19', midday), '06:30 PM');

  const lateNight = new Date(2026, 11, 19, 23, 30, 0);
  assert.equal(getFirstAvailableShowtime('2026-12-19', lateNight), null);
});

test('evaluatePromoCode validates WELCOME100, POPCORN50, thresholds, and invalid codes', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const g9 = seats.find((s) => s.id === 'G9')!; // 300
  const l10 = seats.find((s) => s.id === 'L10')!; // 600

  assert.ok(evaluatePromoCode('WELCOME100', 300, 0).error);
  assert.equal(evaluatePromoCode('welcome100', 900, 0).discount, 100);
  assert.ok(evaluatePromoCode('POPCORN50', 900, 0).error);
  assert.equal(evaluatePromoCode('POPCORN50', 300, 220).discount, 50);
  assert.ok(evaluatePromoCode('FAKE999', 900, 220).error);

  // Integrated into summary: 900 tickets + 220 popcorn - 100 WELCOME100 + 70 fee + 13 GST = 1103
  const discounted = calculateBookingSummary(
    [g9, l10],
    { 'salted-popcorn': 1 },
    'WELCOME100',
  );
  assert.equal(discounted.promoCode, 'WELCOME100');
  assert.equal(discounted.promoDiscount, 100);
  assert.equal(discounted.total, 1103);
  assert.match(generatePickupCode('CV3D-TEST01'), /^FB-\d{4}$/);
});

test('findBestAvailableSeats picks contiguous same-row center-block seats for 2, 3, and 4 guests', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  for (const groupSize of [2, 3, 4] as const) {
    const picked = findBestAvailableSeats(seats, groupSize);
    assert.equal(picked.length, groupSize);
    const row = picked[0].row;
    const block = picked[0].block;
    for (let i = 0; i < picked.length; i++) {
      assert.equal(picked[i].isBooked, false);
      assert.equal(picked[i].row, row);
      assert.equal(picked[i].block, block);
      if (i > 0) {
        assert.equal(picked[i].number, picked[i - 1].number + 1);
      }
    }
    const stats = computeSeatViewingStats(picked[Math.floor(groupSize / 2)]);
    assert.ok(stats.comfortHeadline.includes('•'));
  }
});

test('calculateBoxOfficeAnalytics aggregates ticket, F&B, fee, GST, promo, and occupancy totals accurately', () => {
  const seats = generateSeats('pvr-luxe', 'avengers-doomsday', '2026-12-17', '06:30 PM');
  const g9 = seats.find((s) => s.id === 'G9')!;
  const g10 = seats.find((s) => s.id === 'G10')!;
  const summary = calculateBookingSummary([g9, g10], { 'salted-popcorn': 1 }, 'WELCOME100');
  // 600 tickets + 220 popcorn - 100 promo + 70 fee + 13 GST = 803
  const mockTicket: ConfirmedTicket = {
    bookingCode: 'CV3D-ANL001',
    showtimeKey: 'pvr-luxe::avengers-doomsday::2026-12-17::06:30 PM',
    venueId: 'pvr-luxe',
    venueName: 'PVR Luxe Lounge (Koramangala)',
    movieId: 'avengers-doomsday',
    movieTitle: 'Avengers: Doomsday — IMAX 3D',
    hallName: 'Audi 01 • Grand Laser Dome',
    dateId: '2026-12-17',
    dateLabel: 'Today · Thu, Dec 17',
    showtime: '06:30 PM',
    seats: [g9, g10],
    reclineMode: 'lounge',
    addons: [{ id: 'salted-popcorn', name: 'Classic Salted Popcorn', unitPrice: 220, quantity: 1, lineTotal: 220 }],
    pickupCode: 'FB-4321',
    summary,
    guest: { fullName: 'Aarav Sharma', email: 'aarav@example.in', phone: '+91 98765 43210' },
    paymentMethod: 'UPI (GPay / PhonePe / Paytm)',
    issuedAt: new Date().toISOString(),
  };

  const analytics = calculateBoxOfficeAnalytics([mockTicket], {
    [mockTicket.showtimeKey]: ['G9', 'G10'],
  });
  assert.equal(analytics.totalBookings, 1);
  assert.equal(analytics.totalSeatsSold, 2);
  assert.equal(analytics.grossTicketSales, 600);
  assert.equal(analytics.fnbRevenue, 220);
  assert.equal(analytics.platformConvenienceFees, 70);
  assert.equal(analytics.gstCollected, 13);
  assert.equal(analytics.promoDiscountsGiven, 100);
  assert.equal(analytics.totalNetRevenue, 803);
  assert.equal(analytics.occupancyPercent, 1);
  assert.equal(analytics.byVenue.length, 1);
  assert.equal(analytics.byMovie.length, 1);
  assert.equal(analytics.byPaymentMethod.length, 1);
});



