import { VENUES } from '../data/movies.ts';
import type { ReclineMode } from './cameraPresets.ts';

export type SeatTier = 'standard' | 'recliner';

export interface SeatData {
  id: string;
  row: string;
  rowIndex: number;
  number: number;
  tier: SeatTier;
  tierLabel: string;
  price: number;
  position: [number, number, number];
  floorY: number;
  rotationY: number;
  instanceIndex: number;
  isBooked: boolean;
  aisleBreakBefore: boolean;
  block: 'left' | 'center' | 'right';
}

export interface FoodAddonOption {
  id: string;
  name: string;
  description: string;
  price: number;
  tag: string;
}

export interface AddonSelection {
  id: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface BookingSummary {
  count: number;
  ticketSubtotal: number;
  addonsSubtotal: number;
  promoCode: string | null;
  promoDiscount: number;
  convenienceFee: number;
  gstAmount: number;
  refundShieldEnabled?: boolean;
  refundShieldFee?: number;
  total: number;
}

export interface PromoCodeRule {
  code: string;
  title: string;
  description: string;
  offerTag: string;
  discountInr: number;
  discountPercent?: number;
  maxDiscountInr?: number;
  minOrderInr?: number;
  requiresAddons?: boolean;
}

export const PROMO_CODES: PromoCodeRule[] = [
  {
    code: 'HDFC15',
    title: '15% Off (up to ₹150)',
    description: '15% instant bank offer on HDFC Cards / NetBanking, up to ₹150',
    offerTag: 'Bank Offer',
    discountInr: 0,
    discountPercent: 15,
    maxDiscountInr: 150,
  },
  {
    code: 'RUPAY50',
    title: '₹50 Instant Off',
    description: 'Flat ₹50 instant discount via RuPay Credit Card on UPI',
    offerTag: 'UPI Offer',
    discountInr: 50,
  },
  {
    code: 'WELCOME100',
    title: '₹100 Off',
    description: 'Flat ₹100 off on orders of ₹700 or more',
    offerTag: 'Promo',
    discountInr: 100,
    minOrderInr: 700,
  },
  {
    code: 'POPCORN50',
    title: '₹50 Off F&B',
    description: 'Flat ₹50 off when you add snacks or beverages',
    offerTag: 'F&B Offer',
    discountInr: 50,
    requiresAddons: true,
  },
];

export interface GuestDetails {
  fullName: string;
  email: string;
  phone: string;
}

export interface GuestValidationErrors {
  fullName?: string;
  email?: string;
  phone?: string;
}

export interface ConfirmedTicket {
  bookingCode: string;
  showtimeKey: string;
  venueId: string;
  venueName: string;
  cityName?: string;
  audiNumber?: string;
  movieId: string;
  movieTitle: string;
  hallName: string;
  dateId: string;
  dateLabel: string;
  showtime: string;
  seats: SeatData[];
  reclineMode: ReclineMode;
  addons: AddonSelection[];
  pickupCode?: string;
  summary: BookingSummary;
  guest: GuestDetails;
  paymentMethod: string;
  paymentDetailsLabel?: string;
  paymentOrderId?: string;
  paymentId?: string;
  paymentProvider?: string;
  paymentMode?: 'live' | 'sandbox' | 'local';
  issuedAt: string;
  syncedToCloud?: boolean;
  // Day 3: Consumer Retention & Gate Operations
  status?: 'confirmed' | 'cancelled';
  checkedInAt?: string;
  cancelledAt?: string;
  refundMethod?: 'wallet' | 'original';
  refundAmount?: number;
  refundStatus?: 'credited_to_wallet' | 'refund_initiated';
  walletAmountUsed?: number;
  cashbackEarned?: number;
  transferCode?: string | null;
  transferStatus?: 'none' | 'pending' | 'claimed' | 'revoked';
  transferCreatedAt?: string;
  transferredFrom?: string;
  transferredAt?: string;
  // Final Sprint: Refund Shield
  refundShieldEnabled?: boolean;
  refundShieldFee?: number;
}

export const FOOD_ADDONS: FoodAddonOption[] = [
  {
    id: 'salted-popcorn',
    name: 'Classic Salted Popcorn',
    description: 'Large gourmet buttered tub',
    price: 220,
    tag: 'Veg',
  },
  {
    id: 'caramel-coke-combo',
    name: 'Caramel Popcorn & Coke Combo',
    description: 'Caramel popcorn tub + 500ml chilled cola',
    price: 380,
    tag: 'Bestseller',
  },
  {
    id: 'nachos-cheese',
    name: 'Nachos with Warm Cheese',
    description: 'Crispy corn chips, jalapeño & cheddar dip',
    price: 260,
    tag: 'Veg',
  },
];

export const AUDITORIUM_ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'] as const;

export const MAX_SEATS_PER_BOOKING = 8;
export const CONVENIENCE_FEE_PER_TICKET_INR = 35;
export const GST_RATE_ON_CONVENIENCE_FEE = 0.18;
export const REFUND_SHIELD_PER_TICKET_INR = 49;

function roundInr(value: number): number {
  return Math.round(value);
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function getShowtimeKey(
  venueId: string,
  movieId: string,
  dateId: string,
  showtime: string,
): string {
  return `${venueId}::${movieId}::${dateId}::${showtime}`;
}

export function toShowtimeDocId(showtimeKey: string): string {
  return showtimeKey
    .replace(/::/g, '__')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
}

/**
 * Generates deterministic booked seat IDs per showtime so each slot feels realistic
 * while leaving key seats (L10, G9, G10, K8, K9) open so venue switches update live selections.
 */
export function getDeterministicBookedSeatIds(
  movieId: string,
  dateId: string,
  showtime: string,
): Set<string> {
  const seed = hashSeed(`${movieId}::${dateId}::${showtime}`);
  const rand = seededRandom(seed);
  const booked = new Set<string>();

  const baseOccupancy =
    showtime === '06:30 PM'
      ? 0.36
      : showtime === '10:00 PM'
        ? 0.31
        : showtime === '01:45 PM'
          ? 0.25
          : 0.18;

  for (let r = 0; r < AUDITORIUM_ROWS.length; r++) {
    const row = AUDITORIUM_ROWS[r];
    const isRecliner = r >= 10;
    const seatCount = isRecliner ? 12 : 18;

    let seatIdx = 1;
    while (seatIdx <= seatCount) {
      const centerBias = isRecliner
        ? seatIdx >= 4 && seatIdx <= 9
          ? 1.25
          : 0.75
        : seatIdx >= 5 && seatIdx <= 14
          ? 1.35
          : 0.6;

      if (rand() < baseOccupancy * centerBias) {
        const groupLen = rand() < 0.62 ? 2 : rand() < 0.85 ? 3 : 1;
        for (let g = 0; g < groupLen && seatIdx + g <= seatCount; g++) {
          const seatId = `${row}${seatIdx + g}`;
          if (
            seatId !== 'L10' &&
            seatId !== 'G9' &&
            seatId !== 'G10' &&
            seatId !== 'K8' &&
            seatId !== 'K9'
          ) {
            booked.add(seatId);
          }
        }
        seatIdx += groupLen + 1;
      } else {
        seatIdx += 1;
      }
    }
  }

  return booked;
}

export function getRowFloorY(rowIndex: number): number {
  if (rowIndex <= 9) {
    return roundCoord(0.24 + rowIndex * 0.34);
  }
  return roundCoord(3.3 + (rowIndex - 9) * 0.44);
}

export function getRowCenterZ(rowIndex: number): number {
  if (rowIndex <= 9) {
    return roundCoord(-5.6 + rowIndex * 1.2);
  }
  return roundCoord(5.2 + (rowIndex - 9) * 1.56);
}

export function generateSeats(
  venueId: string,
  movieId: string,
  dateId: string,
  showtime: string,
  extraBookedIds: ReadonlySet<string> = new Set(),
): SeatData[] {
  const venue = VENUES.find((v) => v.id === venueId) ?? VENUES[0];
  const bookedIds = getDeterministicBookedSeatIds(movieId, dateId, showtime);
  const seats: SeatData[] = [];

  let standardIdx = 0;
  let reclinerIdx = 0;

  for (let r = 0; r < AUDITORIUM_ROWS.length; r++) {
    const row = AUDITORIUM_ROWS[r];
    const isRecliner = r >= 10; // Rows K & L
    const baseFloorY = getRowFloorY(r);
    const baseZ = getRowCenterZ(r);

    let price: number;
    let tierLabel: string;

    if (r === 11) {
      price = venue.pricing.reclinerRowLPrice;
      tierLabel = venue.pricing.reclinerRowLLabel;
    } else if (r === 10) {
      price = venue.pricing.reclinerRowKPrice;
      tierLabel = venue.pricing.reclinerRowKLabel;
    } else if (r >= 6) {
      // Prime middle/upper rows G-J
      price = venue.pricing.primeStandardPrice;
      tierLabel = venue.pricing.primeStandardLabel;
    } else {
      // Front/Mid rows A-F
      price = venue.pricing.frontStandardPrice;
      tierLabel = venue.pricing.frontStandardLabel;
    }

    if (!isRecliner) {
      const xCoords = [
        -7.24, -6.52, -5.8, -5.08,
        -3.24, -2.52, -1.8, -1.08, -0.36, 0.36, 1.08, 1.8, 2.52, 3.24,
        5.08, 5.8, 6.52, 7.24,
      ];

      for (let s = 0; s < xCoords.length; s++) {
        const seatNum = s + 1;
        const id = `${row}${seatNum}`;
        const x = xCoords[s];
        const curveZOffset = -(x * x * 0.0085);
        const z = roundCoord(baseZ + curveZOffset);
        const rotationY = Math.atan2(x, 12.5 + z) * 0.72;
        const block: SeatData['block'] =
          seatNum <= 4 ? 'left' : seatNum <= 14 ? 'center' : 'right';

        seats.push({
          id,
          row,
          rowIndex: r,
          number: seatNum,
          tier: 'standard',
          tierLabel,
          price,
          position: [x, baseFloorY, z],
          floorY: baseFloorY,
          rotationY,
          instanceIndex: standardIdx++,
          isBooked: bookedIds.has(id) || extraBookedIds.has(id),
          aisleBreakBefore: seatNum === 5 || seatNum === 15,
          block,
        });
      }
    } else {
      const xCoords = [
        -7.0, -5.92, -4.84,
        -2.7, -1.62, -0.54, 0.54, 1.62, 2.7,
        4.84, 5.92, 7.0,
      ];

      for (let s = 0; s < xCoords.length; s++) {
        const seatNum = s + 1;
        const id = `${row}${seatNum}`;
        const x = xCoords[s];
        const curveZOffset = -(x * x * 0.0085);
        const z = roundCoord(baseZ + curveZOffset);
        const rotationY = Math.atan2(x, 12.5 + z) * 0.72;
        const block: SeatData['block'] =
          seatNum <= 3 ? 'left' : seatNum <= 9 ? 'center' : 'right';

        seats.push({
          id,
          row,
          rowIndex: r,
          number: seatNum,
          tier: 'recliner',
          tierLabel,
          price,
          position: [x, baseFloorY, z],
          floorY: baseFloorY,
          rotationY,
          instanceIndex: reclinerIdx++,
          isBooked: bookedIds.has(id) || extraBookedIds.has(id),
          aisleBreakBefore: seatNum === 4 || seatNum === 10,
          block,
        });
      }
    }
  }

  return seats;
}

export function toggleSeatSelection(
  currentSelectedIds: string[],
  seat: SeatData,
  maxSeats: number = MAX_SEATS_PER_BOOKING,
): { nextSelectedIds: string[]; limitReached: boolean } {
  if (seat.isBooked) {
    return { nextSelectedIds: currentSelectedIds, limitReached: false };
  }

  if (currentSelectedIds.includes(seat.id)) {
    return {
      nextSelectedIds: currentSelectedIds.filter((id) => id !== seat.id),
      limitReached: false,
    };
  }

  if (currentSelectedIds.length >= maxSeats) {
    return { nextSelectedIds: currentSelectedIds, limitReached: true };
  }

  return {
    nextSelectedIds: [...currentSelectedIds, seat.id],
    limitReached: false,
  };
}

export function resolveAddonSelections(
  addonQuantities: Record<string, number> = {},
): AddonSelection[] {
  const items: AddonSelection[] = [];
  for (const option of FOOD_ADDONS) {
    const rawQty = addonQuantities[option.id] ?? 0;
    const quantity = Number.isFinite(rawQty)
      ? Math.max(0, Math.min(10, Math.floor(rawQty)))
      : 0;
    if (quantity > 0) {
      items.push({
        id: option.id,
        name: option.name,
        unitPrice: option.price,
        quantity,
        lineTotal: roundInr(option.price * quantity),
      });
    }
  }
  return items;
}

export function evaluatePromoCode(
  rawCode: string | null | undefined,
  ticketSubtotal: number,
  addonsSubtotal: number,
): { code: string | null; discount: number; error: string | null } {
  const normalized = (rawCode ?? '').trim().toUpperCase();
  if (!normalized) {
    return { code: null, discount: 0, error: null };
  }
  const rule = PROMO_CODES.find((p) => p.code === normalized);
  if (!rule) {
    return {
      code: null,
      discount: 0,
      error: `Promo code "${normalized}" is invalid. Try HDFC15, RUPAY50, WELCOME100, or POPCORN50.`,
    };
  }
  if (rule.requiresAddons) {
    if (addonsSubtotal <= 0) {
      return {
        code: null,
        discount: 0,
        error: 'Add at least one cinema snack or beverage to apply POPCORN50.',
      };
    }
    return {
      code: rule.code,
      discount: Math.min(rule.discountInr, addonsSubtotal),
      error: null,
    };
  }
  const orderSubtotal = ticketSubtotal + addonsSubtotal;
  if (rule.minOrderInr && orderSubtotal < rule.minOrderInr) {
    return {
      code: null,
      discount: 0,
      error: `Add ₹${(rule.minOrderInr - orderSubtotal).toLocaleString('en-IN')} more to unlock ${rule.code}.`,
    };
  }
  if (rule.discountPercent && rule.discountPercent > 0) {
    const rawPct = Math.round((orderSubtotal * rule.discountPercent) / 100);
    const capped = rule.maxDiscountInr ? Math.min(rawPct, rule.maxDiscountInr) : rawPct;
    return {
      code: rule.code,
      discount: Math.min(capped, orderSubtotal),
      error: null,
    };
  }
  return {
    code: rule.code,
    discount: Math.min(rule.discountInr, orderSubtotal),
    error: null,
  };
}

export function calculateBookingSummary(
  selectedSeats: SeatData[],
  addonQuantities: Record<string, number> = {},
  promoCodeInput?: string | null,
  refundShieldEnabled: boolean = false,
): BookingSummary {
  const count = selectedSeats.length;
  if (count === 0) {
    return {
      count: 0,
      ticketSubtotal: 0,
      addonsSubtotal: 0,
      promoCode: null,
      promoDiscount: 0,
      convenienceFee: 0,
      gstAmount: 0,
      refundShieldEnabled: false,
      refundShieldFee: 0,
      total: 0,
    };
  }

  const ticketSubtotal = roundInr(
    selectedSeats.reduce((sum, seat) => sum + seat.price, 0),
  );
  const addons = resolveAddonSelections(addonQuantities);
  const addonsSubtotal = roundInr(
    addons.reduce((sum, item) => sum + item.lineTotal, 0),
  );
  const promo = evaluatePromoCode(promoCodeInput, ticketSubtotal, addonsSubtotal);
  const convenienceFee = roundInr(count * CONVENIENCE_FEE_PER_TICKET_INR);
  const gstAmount = roundInr(convenienceFee * GST_RATE_ON_CONVENIENCE_FEE);
  const shieldActive = Boolean(refundShieldEnabled);
  const refundShieldFee = shieldActive ? roundInr(count * REFUND_SHIELD_PER_TICKET_INR) : 0;
  const total = Math.max(
    0,
    roundInr(
      ticketSubtotal +
        addonsSubtotal -
        promo.discount +
        convenienceFee +
        gstAmount +
        refundShieldFee,
    ),
  );

  return {
    count,
    ticketSubtotal,
    addonsSubtotal,
    promoCode: promo.code,
    promoDiscount: promo.discount,
    convenienceFee,
    gstAmount,
    refundShieldEnabled: shieldActive,
    refundShieldFee,
    total,
  };
}

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function validateGuestForm(guest: GuestDetails): GuestValidationErrors {
  const errors: GuestValidationErrors = {};
  const trimmedName = guest.fullName.trim();
  const trimmedEmail = guest.email.trim();
  const trimmedPhone = guest.phone.trim();

  if (trimmedName.length < 2) {
    errors.fullName = 'Please enter the ticket holder’s full name.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address for your pass.';
  }

  if (trimmedPhone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Please enter a valid 10-digit mobile number.';
  }

  return errors;
}

export function generateBookingCode(
  venueId: string,
  movieId: string,
  showtime: string,
  seatIds: string[],
): string {
  const raw = `${venueId}-${movieId}-${showtime}-${seatIds.join(',')}-${Date.now()}-${Math.random()}`;
  const hash = hashSeed(raw).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  return `CV3D-${hash}`;
}

export function generatePickupCode(bookingCode: string): string {
  const digits = String(hashSeed(`${bookingCode}-FB`) % 9000 + 1000);
  return `FB-${digits}`;
}
