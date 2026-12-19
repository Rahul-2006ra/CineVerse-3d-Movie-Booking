import type { ConfirmedTicket } from './seating';

export interface RevenueBreakdownItem {
  label: string;
  amount: number;
  bookings: number;
  seats: number;
  sharePercent: number;
}

export interface VenueSettlementRow {
  venueName: string;
  activeBookings: number;
  activeSeats: number;
  grossTicketRevenue: number;
  fnbGross: number;
  fnbTheaterShare: number;
  platformConvenienceFee: number;
  refundShieldRevenue: number;
  gstCollected: number;
  netTheaterPayout: number;
}

export interface BoxOfficeAnalytics {
  totalBookings: number;
  cancelledBookings: number;
  checkedInBookings: number;
  totalRefunded: number;
  totalSeatsSold: number;
  grossTicketSales: number;
  fnbRevenue: number;
  fnbTheaterShare: number;
  platformConvenienceFees: number;
  refundShieldRevenue: number;
  platformTicketCommission: number;
  platformFnbCommission: number;
  gstCollected: number;
  promoDiscountsGiven: number;
  totalNetRevenue: number;
  netTheaterPayout: number;
  activeShowtimesCount: number;
  occupancyPercent: number;
  avgOrderValue: number;
  byVenue: RevenueBreakdownItem[];
  byMovie: RevenueBreakdownItem[];
  byPaymentMethod: RevenueBreakdownItem[];
  venueSettlements: VenueSettlementRow[];
}

export const SEATS_PER_AUDITORIUM = 204;
export const PLATFORM_TICKET_COMMISSION_RATE = 0.05; // 5% platform commission on ticket sales
export const THEATER_FNB_SHARE_RATE = 0.9; // 90% of F&B goes to cinema counter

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
  let refundShieldRevenue = 0;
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
  const settlementMap = new Map<
    string,
    {
      activeBookings: number;
      activeSeats: number;
      grossTicketRevenue: number;
      fnbGross: number;
      platformConvenienceFee: number;
      refundShieldRevenue: number;
      gstCollected: number;
    }
  >();
  const showtimeSet = new Set<string>(Object.keys(bookedByShowtime));

  for (const booking of bookings) {
    const venueKey = booking.venueName || booking.venueId;
    const settlement = settlementMap.get(venueKey) ?? {
      activeBookings: 0,
      activeSeats: 0,
      grossTicketRevenue: 0,
      fnbGross: 0,
      platformConvenienceFee: 0,
      refundShieldRevenue: 0,
      gstCollected: 0,
    };

    if (booking.status === 'cancelled') {
      cancelledBookings += 1;
      totalRefunded += booking.refundAmount ?? 0;
      const hadShield = Boolean(booking.summary.refundShieldEnabled);
      if (!hadShield) {
        // Platform retains convenience fee + GST on standard cancellations
        const retainedFee = booking.summary.convenienceFee ?? 0;
        const retainedGst = booking.summary.gstAmount ?? 0;
        platformConvenienceFees += retainedFee;
        gstCollected += retainedGst;
        settlement.platformConvenienceFee += retainedFee;
        settlement.gstCollected += retainedGst;
      }
      settlementMap.set(venueKey, settlement);
      continue;
    }

    totalBookings += 1;
    if (booking.checkedInAt) checkedInBookings += 1;

    const seatsCount = booking.seats?.length ?? booking.summary.count ?? 0;
    const netTotal = booking.summary.total ?? 0;
    const ticketAmt = booking.summary.ticketSubtotal ?? 0;
    const fnbAmt = booking.summary.addonsSubtotal ?? 0;
    const feeAmt = booking.summary.convenienceFee ?? 0;
    const shieldAmt = booking.summary.refundShieldFee ?? 0;
    const gstAmt = booking.summary.gstAmount ?? 0;

    grossTicketSales += ticketAmt;
    fnbRevenue += fnbAmt;
    platformConvenienceFees += feeAmt;
    refundShieldRevenue += shieldAmt;
    gstCollected += gstAmt;
    promoDiscountsGiven += booking.summary.promoDiscount ?? 0;
    totalNetRevenue += netTotal;
    totalSeatsSold += seatsCount;

    settlement.activeBookings += 1;
    settlement.activeSeats += seatsCount;
    settlement.grossTicketRevenue += ticketAmt;
    settlement.fnbGross += fnbAmt;
    settlement.platformConvenienceFee += feeAmt;
    settlement.refundShieldRevenue += shieldAmt;
    settlement.gstCollected += gstAmt;
    settlementMap.set(venueKey, settlement);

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

    addTo(venueMap, venueKey);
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

  const platformTicketCommission = Math.round(grossTicketSales * PLATFORM_TICKET_COMMISSION_RATE);
  const fnbTheaterShare = Math.round(fnbRevenue * THEATER_FNB_SHARE_RATE);
  const platformFnbCommission = Math.round(fnbRevenue - fnbTheaterShare);
  const netTheaterPayout = Math.max(0, Math.round(grossTicketSales - platformTicketCommission + fnbTheaterShare));

  const venueSettlements: VenueSettlementRow[] = Array.from(settlementMap.entries())
    .map(([venueName, s]) => {
      const ticketComm = Math.round(s.grossTicketRevenue * PLATFORM_TICKET_COMMISSION_RATE);
      const venueFnbShare = Math.round(s.fnbGross * THEATER_FNB_SHARE_RATE);
      return {
        venueName,
        activeBookings: s.activeBookings,
        activeSeats: s.activeSeats,
        grossTicketRevenue: Math.round(s.grossTicketRevenue),
        fnbGross: Math.round(s.fnbGross),
        fnbTheaterShare: venueFnbShare,
        platformConvenienceFee: Math.round(s.platformConvenienceFee),
        refundShieldRevenue: Math.round(s.refundShieldRevenue),
        gstCollected: Math.round(s.gstCollected),
        netTheaterPayout: Math.max(0, Math.round(s.grossTicketRevenue - ticketComm + venueFnbShare)),
      };
    })
    .sort((a, b) => b.netTheaterPayout - a.netTheaterPayout);

  return {
    totalBookings,
    cancelledBookings,
    checkedInBookings,
    totalRefunded: Math.round(totalRefunded),
    totalSeatsSold,
    grossTicketSales: Math.round(grossTicketSales),
    fnbRevenue: Math.round(fnbRevenue),
    fnbTheaterShare,
    platformConvenienceFees: Math.round(platformConvenienceFees),
    refundShieldRevenue: Math.round(refundShieldRevenue),
    platformTicketCommission,
    platformFnbCommission,
    gstCollected: Math.round(gstCollected),
    promoDiscountsGiven: Math.round(promoDiscountsGiven),
    totalNetRevenue: Math.round(totalNetRevenue),
    netTheaterPayout,
    activeShowtimesCount,
    occupancyPercent,
    avgOrderValue,
    byVenue: buildBreakdown(venueMap, totalNetRevenue),
    byMovie: buildBreakdown(movieMap, totalNetRevenue),
    byPaymentMethod: buildBreakdown(paymentMap, totalNetRevenue),
    venueSettlements,
  };
}
