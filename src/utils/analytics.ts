import type { ConfirmedTicket } from './seating';

export interface RevenueBreakdownItem {
  label: string;
  amount: number;
  bookings: number;
  seats: number;
  sharePercent: number;
}

export interface BoxOfficeAnalytics {
  totalBookings: number;
  cancelledBookings: number;
  checkedInBookings: number;
  totalRefunded: number;
  totalSeatsSold: number;
  grossTicketSales: number;
  fnbRevenue: number;
  platformConvenienceFees: number;
  gstCollected: number;
  promoDiscountsGiven: number;
  totalNetRevenue: number;
  activeShowtimesCount: number;
  occupancyPercent: number;
  avgOrderValue: number;
  byVenue: RevenueBreakdownItem[];
  byMovie: RevenueBreakdownItem[];
  byPaymentMethod: RevenueBreakdownItem[];
}

export const SEATS_PER_AUDITORIUM = 204;

function buildBreakdown(
  map: Map<string, { amount: number; bookings: number; seats: number }>,
  totalRevenue: number,
): RevenueBreakdownItem[] {
  const denom = Math.max(1, totalRevenue);
  return Array.from(map.entries())
    .map(([label, stats]) => ({
      label,
      amount: Math.round(stats.amount),
      bookings: stats.bookings,
      seats: stats.seats,
      sharePercent: Math.round((stats.amount / denom) * 100),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function calculateBoxOfficeAnalytics(
  bookings: ConfirmedTicket[],
  bookedByShowtime: Record<string, string[]> = {},
): BoxOfficeAnalytics {
  let grossTicketSales = 0;
  let fnbRevenue = 0;
  let platformConvenienceFees = 0;
  let gstCollected = 0;
  let promoDiscountsGiven = 0;
  let totalNetRevenue = 0;
  let totalSeatsSold = 0;
  let totalBookings = 0;
  let cancelledBookings = 0;
  let checkedInBookings = 0;
  let totalRefunded = 0;

  const venueMap = new Map<string, { amount: number; bookings: number; seats: number }>();
  const movieMap = new Map<string, { amount: number; bookings: number; seats: number }>();
  const paymentMap = new Map<string, { amount: number; bookings: number; seats: number }>();
  const showtimeSet = new Set<string>(Object.keys(bookedByShowtime));

  for (const booking of bookings) {
    if (booking.status === 'cancelled') {
      cancelledBookings += 1;
      totalRefunded += booking.refundAmount ?? 0;
      // Platform retains convenience fee + GST on cancelled orders
      platformConvenienceFees += booking.summary.convenienceFee ?? 0;
      gstCollected += booking.summary.gstAmount ?? 0;
      continue;
    }

    totalBookings += 1;
    if (booking.checkedInAt) checkedInBookings += 1;

    const seatsCount = booking.seats?.length ?? booking.summary.count ?? 0;
    const netTotal = booking.summary.total ?? 0;
    grossTicketSales += booking.summary.ticketSubtotal ?? 0;
    fnbRevenue += booking.summary.addonsSubtotal ?? 0;
    platformConvenienceFees += booking.summary.convenienceFee ?? 0;
    gstCollected += booking.summary.gstAmount ?? 0;
    promoDiscountsGiven += booking.summary.promoDiscount ?? 0;
    totalNetRevenue += netTotal;
    totalSeatsSold += seatsCount;

    if (booking.showtimeKey) showtimeSet.add(booking.showtimeKey);

    const addTo = (
      map: Map<string, { amount: number; bookings: number; seats: number }>,
      key: string,
    ) => {
      const existing = map.get(key) ?? { amount: 0, bookings: 0, seats: 0 };
      existing.amount += netTotal;
      existing.bookings += 1;
      existing.seats += seatsCount;
      map.set(key, existing);
    };

    addTo(venueMap, booking.venueName || booking.venueId);
    addTo(movieMap, booking.movieTitle || booking.movieId);
    addTo(paymentMap, booking.paymentMethod || 'UPI');
  }

  const activeShowtimesCount = showtimeSet.size;
  const totalCapacity = Math.max(SEATS_PER_AUDITORIUM, activeShowtimesCount * SEATS_PER_AUDITORIUM);
  const occupancyPercent =
    totalSeatsSold === 0
      ? 0
      : Math.min(100, Number(((totalSeatsSold / totalCapacity) * 100).toFixed(1)));

  const avgOrderValue = totalBookings > 0 ? Math.round(totalNetRevenue / totalBookings) : 0;

  return {
    totalBookings,
    cancelledBookings,
    checkedInBookings,
    totalRefunded: Math.round(totalRefunded),
    totalSeatsSold,
    grossTicketSales: Math.round(grossTicketSales),
    fnbRevenue: Math.round(fnbRevenue),
    platformConvenienceFees: Math.round(platformConvenienceFees),
    gstCollected: Math.round(gstCollected),
    promoDiscountsGiven: Math.round(promoDiscountsGiven),
    totalNetRevenue: Math.round(totalNetRevenue),
    activeShowtimesCount,
    occupancyPercent,
    avgOrderValue,
    byVenue: buildBreakdown(venueMap, totalNetRevenue),
    byMovie: buildBreakdown(movieMap, totalNetRevenue),
    byPaymentMethod: buildBreakdown(paymentMap, totalNetRevenue),
  };
}
