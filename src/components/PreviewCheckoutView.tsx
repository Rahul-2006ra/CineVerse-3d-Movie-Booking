import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  CreditCard,
  Eye,
  Landmark,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import type { MovieOption, VenueOption } from '../data/movies';
import type { PaymentOrderResponse } from '../lib/bookingApi';
import { RECLINE_CONFIGS, type ReclineMode } from '../utils/cameraPresets';
import { calculateWalletCashback, computeWalletApplication } from '../utils/operations';
import {
  CONVENIENCE_FEE_PER_TICKET_INR,
  FOOD_ADDONS,
  PROMO_CODES,
  REFUND_SHIELD_PER_TICKET_INR,
  formatCurrency,
  resolveAddonSelections,
  validateGuestForm,
  type BookingSummary,
  type ConfirmedTicket,
  type GuestDetails,
  type GuestValidationErrors,
  type SeatData,
} from '../utils/seating';

interface DemoPaymentOverlayState {
  phase: 'processing' | 'success' | 'error';
  stepIndex: 0 | 1 | 2;
  methodTitle: string;
  detailsLabel: string;
  amountInr: number;
  orderId?: string;
  paymentId?: string;
  bookingCode?: string;
  errorMessage?: string;
}

interface PreviewCheckoutViewProps {
  venue: VenueOption;
  movie: MovieOption;
  dateLabel: string;
  showtime: string;
  selectedSeats: SeatData[];
  reclineMode: ReclineMode;
  addonQuantities: Record<string, number>;
  promoCode: string;
  promoError: string | null;
  refundShieldEnabled: boolean;
  holdRemainingSeconds: number | null;
  summary: BookingSummary;
  walletBalance: number;
  paymentProviderLabel: string;
  paymentMode: 'live' | 'sandbox';
  isSubmitting: boolean;
  bookingError: string | null;
  onChangeAddonQty: (addonId: string, delta: number) => void;
  onApplyPromoCode: (code: string) => void;
  onToggleRefundShield: (enabled: boolean) => void;
  onRemoveSeat: (seat: SeatData) => void;
  onPreviewSeatView: () => void;
  onBackToSeats: () => void;
  onCreatePaymentOrder: (
    guest: GuestDetails,
    paymentMethod: string,
    paymentDetailsLabel: string,
    walletOptions?: { useWallet: boolean; walletAmountRequested?: number },
  ) => Promise<{ order: PaymentOrderResponse; cloudExtra: string[] } | null>;
  onVerifyPaymentOrder: (
    order: PaymentOrderResponse,
    cloudExtra: string[],
    deferStepTransition?: boolean,
  ) => Promise<ConfirmedTicket | null>;
  onOpenConfirmedTicket: () => void;
}

function formatHoldClock(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

type PaymentTabId = 'upi' | 'card' | 'netbanking';

const PAYMENT_TABS: { id: PaymentTabId; title: string; label: string; icon: typeof Smartphone }[] = [
  {
    id: 'upi',
    title: 'UPI (GPay / PhonePe / Paytm)',
    label: 'UPI (GPay / PhonePe / Paytm)',
    icon: Smartphone,
  },
  {
    id: 'card',
    title: 'Credit / Debit Card',
    label: 'Credit / Debit Card',
    icon: CreditCard,
  },
  {
    id: 'netbanking',
    title: 'NetBanking / Wallets',
    label: 'NetBanking / Wallets',
    icon: Landmark,
  },
];

const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay (Demo)', short: 'GPay', handle: 'Instant UPI Demo', accent: 'text-sky-300' },
  { id: 'phonepe', name: 'PhonePe (Demo)', short: 'PhonePe', handle: 'Instant UPI Demo', accent: 'text-violet-300' },
  { id: 'paytm', name: 'Paytm (Demo)', short: 'Paytm', handle: 'Instant UPI Demo', accent: 'text-cyan-300' },
] as const;

type UpiAppId = (typeof UPI_APPS)[number]['id'];

const DEMO_CARD_PRESETS = [
  { id: 'visa', label: 'HDFC Visa (Demo)', tag: 'No card details needed' },
  { id: 'rupay', label: 'RuPay Select (Demo)', tag: 'No card details needed' },
] as const;

const INDIAN_BANKS = [
  { id: 'hdfc', name: 'HDFC Bank', label: 'HDFC Bank (Demo NetBanking)', code: 'HDFC' },
  { id: 'icici', name: 'ICICI Bank', label: 'ICICI Bank (Demo NetBanking)', code: 'ICICI' },
  { id: 'sbi', name: 'SBI', label: 'State Bank of India (Demo)', code: 'SBI' },
  { id: 'axis', name: 'Axis Bank', label: 'Axis Bank (Demo NetBanking)', code: 'AXIS' },
  { id: 'kotak', name: 'Kotak / Wallet', label: 'Kotak Bank / Wallet (Demo)', code: 'KOTAK' },
];

const DEMO_PROCESSING_STEPS = [
  'Creating server-verified booking order',
  'Simulating instant demo payment authorization',
  'Locking seats & generating your Digital Ticket',
] as const;

export function PreviewCheckoutView({
  venue,
  movie,
  dateLabel,
  showtime,
  selectedSeats,
  reclineMode,
  addonQuantities,
  promoCode,
  promoError,
  refundShieldEnabled,
  holdRemainingSeconds,
  summary,
  walletBalance,
  paymentProviderLabel,
  paymentMode,
  isSubmitting,
  bookingError,
  onChangeAddonQty,
  onApplyPromoCode,
  onToggleRefundShield,
  onRemoveSeat,
  onPreviewSeatView,
  onBackToSeats,
  onCreatePaymentOrder,
  onVerifyPaymentOrder,
  onOpenConfirmedTicket,
}: PreviewCheckoutViewProps) {
  const [guest, setGuest] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phone: '',
  });
  const [errors, setErrors] = useState<GuestValidationErrors>({});
  const [paymentTab, setPaymentTab] = useState<PaymentTabId>('upi');
  const [selectedUpiApp, setSelectedUpiApp] = useState<UpiAppId>('gpay');
  const [selectedCardPreset, setSelectedCardPreset] = useState<string>(DEMO_CARD_PRESETS[0].label);
  const [selectedBank, setSelectedBank] = useState<string>(INDIAN_BANKS[0].label);
  const [promoDraft, setPromoDraft] = useState<string>(promoCode);
  const [demoOverlay, setDemoOverlay] = useState<DemoPaymentOverlayState | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const flowBusyRef = useRef(false);
  const autoRedirectTimerRef = useRef<number | null>(null);

  const selectedAddons = resolveAddonSelections(addonQuantities);
  const walletCalc = computeWalletApplication(summary.total, walletBalance, useWallet);
  const estimatedCashback = calculateWalletCashback(summary);

  useEffect(() => {
    return () => {
      if (autoRedirectTimerRef.current !== null) {
        window.clearTimeout(autoRedirectTimerRef.current);
      }
    };
  }, []);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedSeats.length === 0 || isSubmitting || flowBusyRef.current) return;

    const nextErrors = validateGuestForm(guest);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    let methodTitle = 'Simulated Demo UPI';
    let detailsLabel = 'Demo UPI · No Real Money Charged';

    if (walletCalc.isFullyCovered) {
      methodTitle = 'CineVerse Cash Wallet';
      detailsLabel = `CineVerse Cash (${formatCurrency(walletCalc.walletApplied)})`;
    } else if (paymentTab === 'upi') {
      const appObj = UPI_APPS.find((a) => a.id === selectedUpiApp);
      methodTitle = `Demo UPI (${appObj?.short ?? 'UPI'})`;
      detailsLabel = `${appObj?.short ?? 'UPI'} Demo · Simulated Payment`;
    } else if (paymentTab === 'card') {
      methodTitle = 'Demo Card Checkout';
      detailsLabel = `${selectedCardPreset} · Simulated`;
    } else {
      methodTitle = 'Demo NetBanking';
      detailsLabel = selectedBank;
    }

    flowBusyRef.current = true;
    const displayAmount = walletCalc.isFullyCovered ? walletCalc.walletApplied : walletCalc.remainingPayable;

    setDemoOverlay({
      phase: 'processing',
      stepIndex: 0,
      methodTitle,
      detailsLabel,
      amountInr: displayAmount,
    });

    try {
      const created = await onCreatePaymentOrder(guest, methodTitle, detailsLabel, {
        useWallet: useWallet && walletBalance > 0,
        walletAmountRequested: walletCalc.walletApplied,
      });
      if (!created) {
        setDemoOverlay({
          phase: 'error',
          stepIndex: 0,
          methodTitle,
          detailsLabel,
          amountInr: displayAmount,
          errorMessage: 'Could not initialize your booking order. Please review your seats and try again.',
        });
        return;
      }

      setDemoOverlay({
        phase: 'processing',
        stepIndex: 1,
        methodTitle,
        detailsLabel,
        amountInr: created.order.amountInr || displayAmount,
        orderId: created.order.orderId,
        paymentId: created.order.sandboxPaymentId,
      });

      await sleep(750);

      setDemoOverlay({
        phase: 'processing',
        stepIndex: 2,
        methodTitle,
        detailsLabel,
        amountInr: created.order.amountInr || displayAmount,
        orderId: created.order.orderId,
        paymentId: created.order.sandboxPaymentId,
      });

      const [ticket] = await Promise.all([
        onVerifyPaymentOrder(created.order, created.cloudExtra, true),
        sleep(550),
      ]);

      if (!ticket) {
        setDemoOverlay({
          phase: 'error',
          stepIndex: 2,
          methodTitle,
          detailsLabel,
          amountInr: created.order.amountInr || displayAmount,
          orderId: created.order.orderId,
          errorMessage: 'Payment verification could not lock those seats. Please try again or pick another seat.',
        });
        return;
      }

      setDemoOverlay({
        phase: 'success',
        stepIndex: 2,
        methodTitle,
        detailsLabel,
        amountInr: ticket.summary.total,
        orderId: created.order.orderId,
        paymentId: ticket.paymentId ?? created.order.sandboxPaymentId,
        bookingCode: ticket.bookingCode,
      });

      autoRedirectTimerRef.current = window.setTimeout(() => {
        onOpenConfirmedTicket();
      }, 1500);
    } finally {
      flowBusyRef.current = false;
    }
  };

  if (selectedSeats.length === 0 && !demoOverlay) {
    return (
      <main className="flex flex-1 items-center justify-center bg-[#080b12] p-6">
        <div className="max-w-md rounded-xl border border-white/10 bg-[#0d121d] p-6 text-center">
          <h1 className="font-display text-xl font-bold text-white">
            No Seats Selected Yet
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Choose at least one seat in the 3D auditorium before reviewing your booking.
          </p>
          <button
            type="button"
            onClick={onBackToSeats}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to 3D Seat Map</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto bg-[#080b12] px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Checkout & Indian Payment Options
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {movie.subtitle} ({movie.format}) · {venue.name} · {dateLabel} · {showtime}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPreviewSeatView}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Preview Seat View</span>
            </button>
            <button
              type="button"
              onClick={onBackToSeats}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0d121d] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Modify Seats</span>
            </button>
          </div>
        </div>

        {/* Live 7-Minute Seat Hold Countdown Banner */}
        {holdRemainingSeconds !== null && (
          <div
            data-testid="seat-hold-banner"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              holdRemainingSeconds <= 120
                ? 'border-amber-400/50 bg-amber-500/12 text-amber-200'
                : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Seats <strong className="font-mono">{selectedSeats.map((s) => s.id).join(', ')}</strong>{' '}
                are temporarily locked for your checkout session.
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums">
              <span>{holdRemainingSeconds <= 120 ? 'Expiring soon:' : 'Time left:'}</span>
              <span data-testid="seat-hold-countdown">{formatHoldClock(holdRemainingSeconds)}</span>
            </div>
            {holdRemainingSeconds <= 120 && (
              <span className="sr-only" role="status" aria-live="polite">
                Seat hold expiring soon. Complete payment to keep your seats.
              </span>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN: Show Summary + Food Add-ons + Attendee Form */}
          <div className="space-y-5 lg:col-span-7">
            {/* Movie & Show Summary Card */}
            <section
              aria-label="Movie and Show Summary"
              className="rounded-xl border border-white/10 bg-[#0d121d] p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-white">
                      {movie.subtitle}
                    </h2>
                    <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-200">
                      {movie.format}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-amber-200/90">
                    {venue.name} · {venue.hallName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {dateLabel} · <span className="font-mono text-slate-200">{showtime}</span> ·
                    Recline:{' '}
                    <span className="text-cyan-300">
                      {RECLINE_CONFIGS[reclineMode].label} ({RECLINE_CONFIGS[reclineMode].angleLabel})
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onPreviewSeatView}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview Seat View</span>
                </button>
              </div>

              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Selected Seats ({selectedSeats.length})
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Click × to remove a seat
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedSeats.map((seat) => (
                    <div
                      key={seat.id}
                      className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#090d16] pl-3 pr-1.5 py-1.5 text-xs"
                    >
                      <span className="font-mono font-bold text-cyan-300 tabular-nums">
                        {seat.id}
                      </span>
                      <span className="text-slate-400">Row {seat.row}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-200">{seat.tierLabel}</span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono font-semibold text-amber-300 tabular-nums">
                        {formatCurrency(seat.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveSeat(seat)}
                        aria-label={`Remove seat ${seat.id}`}
                        className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Optional Cinema Food & Beverage Add-ons */}
            <section
              aria-label="Cinema Food and Beverage Add-ons"
              className="rounded-xl border border-white/10 bg-[#0d121d] p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coffee className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-white">
                    Cinema Snacks & Beverage Add-ons
                  </h2>
                </div>
                <span className="text-xs text-slate-400">Optional</span>
              </div>

              <div className="mt-3.5 grid gap-2.5">
                {FOOD_ADDONS.map((item) => {
                  const qty = addonQuantities[item.id] ?? 0;
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                        qty > 0
                          ? 'border-amber-400/40 bg-amber-500/10'
                          : 'border-white/8 bg-[#090d16]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-100">
                            {item.name}
                          </span>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                            {item.tag}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{item.description}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                          {formatCurrency(item.price)}
                        </span>
                        <div className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-[#0d121d] p-0.5">
                          <button
                            type="button"
                            onClick={() => onChangeAddonQty(item.id, -1)}
                            disabled={qty === 0}
                            aria-label={`Remove ${item.name}`}
                            className="rounded p-1 text-slate-300 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-semibold text-white tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeAddonQty(item.id, 1)}
                            disabled={qty >= 10}
                            aria-label={`Add ${item.name}`}
                            className="rounded p-1 text-cyan-300 transition-colors hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Attendee Details Form */}
            <section
              aria-label="Attendee Details"
              className="rounded-xl border border-white/10 bg-[#0d121d] p-5"
            >
              <h2 className="font-display text-base font-semibold text-white">
                Attendee Details
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Your digital cinema pass will be issued under these details.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="guest-name"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Full Name
                  </label>
                  <input
                    id="guest-name"
                    type="text"
                    value={guest.fullName}
                    onChange={(e) => {
                      setGuest((g) => ({ ...g, fullName: e.target.value }));
                      if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                    }}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-rose-400">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="guest-phone"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Mobile Number (+91)
                  </label>
                  <input
                    id="guest-phone"
                    type="tel"
                    value={guest.phone}
                    onChange={(e) => {
                      setGuest((g) => ({ ...g, phone: e.target.value }));
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs text-rose-400">{errors.phone}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="guest-email"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Email Address
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    value={guest.email}
                    onChange={(e) => {
                      setGuest((g) => ({ ...g, email: e.target.value }));
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder="aarav@example.in"
                    className="w-full rounded-lg border border-white/15 bg-[#090d16] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-rose-400">{errors.email}</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Complete ₹ Bill Breakdown + Indian Payment Selector + Confirm CTA */}
          <div className="space-y-5 lg:col-span-5">
            <section
              aria-label="Bill Breakdown and Payment"
              className="rounded-xl border border-white/10 bg-[#0d121d] p-5 space-y-5"
            >
              {/* CineVerse Refund Shield (+₹49/ticket) */}
              <div
                className={`rounded-xl border p-3.5 transition-colors ${
                  refundShieldEnabled
                    ? 'border-cyan-400/55 bg-cyan-500/12'
                    : 'border-white/12 bg-[#090d16]'
                }`}
              >
                <label className="flex cursor-pointer items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      data-testid="refund-shield-checkbox"
                      checked={refundShieldEnabled}
                      onChange={(e) => onToggleRefundShield(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-cyan-500"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                        <span className="text-xs font-bold text-white">
                          CineVerse Refund Shield
                        </span>
                        <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                          100% Instant Refund
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-400">
                        Cancel up to 30 mins before showtime with zero convenience fee or GST
                        deductions.
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                    +{formatCurrency(REFUND_SHIELD_PER_TICKET_INR * selectedSeats.length)}
                  </span>
                </label>
              </div>

              {/* Bank, UPI & Promo Offer Selector */}
              <div className="border-t border-white/10 pt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="promo-code-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-300"
                  >
                    <Tag className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>Bank, UPI &amp; Promo Offers</span>
                  </label>
                  {summary.promoCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromoDraft('');
                        onApplyPromoCode('');
                      }}
                      className="text-[11px] font-medium text-rose-300 hover:text-rose-200"
                    >
                      Remove {summary.promoCode}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="promo-code-input"
                    data-testid="promo-code-input"
                    type="text"
                    value={promoDraft}
                    onChange={(e) => setPromoDraft(e.target.value.toUpperCase())}
                    placeholder="HDFC15, RUPAY50, WELCOME100"
                    className="flex-1 rounded-lg border border-white/15 bg-[#090d16] px-3 py-2 font-mono text-xs uppercase text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    data-testid="apply-promo-btn"
                    onClick={() => onApplyPromoCode(promoDraft.trim().toUpperCase())}
                    className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25"
                  >
                    Apply
                  </button>
                </div>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  {PROMO_CODES.map((rule) => {
                    const active = summary.promoCode === rule.code;
                    return (
                      <button
                        key={rule.code}
                        type="button"
                        data-testid={`promo-chip-${rule.code}`}
                        onClick={() => {
                          setPromoDraft(rule.code);
                          onApplyPromoCode(rule.code);
                        }}
                        className={`flex flex-col items-start rounded-lg border px-2.5 py-1.5 text-left text-[10px] transition-colors ${
                          active
                            ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                            : 'border-white/10 bg-[#090d16] text-slate-300 hover:border-amber-400/40 hover:text-amber-100'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="font-mono font-bold text-white">{rule.code}</span>
                          <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-medium text-amber-200">
                            {rule.offerTag}
                          </span>
                        </div>
                        <span className="mt-0.5 text-slate-400">{rule.title}</span>
                      </button>
                    );
                  })}
                </div>

                {promoError && (
                  <p role="alert" className="text-[11px] text-amber-300">
                    {promoError}
                  </p>
                )}
                {summary.promoCode && summary.promoDiscount > 0 && (
                  <p
                    data-testid="promo-applied-msg"
                    className="text-[11px] font-medium text-emerald-300"
                  >
                    Applied {summary.promoCode}: saving {formatCurrency(summary.promoDiscount)} on this order.
                  </p>
                )}
              </div>

              <div className="border-t border-white/10 pt-4">
                <h2 className="font-display text-base font-semibold text-white">
                  Bill Breakdown (₹)
                </h2>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>
                      Ticket Subtotal ({summary.count}{' '}
                      {summary.count === 1 ? 'seat' : 'seats'})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(summary.ticketSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>
                      Food & Add-ons
                      {selectedAddons.length > 0
                        ? (() => {
                            const totalQty = selectedAddons.reduce(
                              (s, a) => s + a.quantity,
                              0,
                            );
                            return ` (${totalQty} ${totalQty === 1 ? 'item' : 'items'})`;
                          })()
                        : ''}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(summary.addonsSubtotal)}
                    </span>
                  </div>
                  {summary.promoDiscount > 0 && (
                    <div
                      data-testid="bill-promo-discount"
                      className="flex justify-between text-emerald-300 font-medium"
                    >
                      <span>Promo Discount ({summary.promoCode})</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(summary.promoDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-400">
                    <span>
                      Convenience Fee ({formatCurrency(CONVENIENCE_FEE_PER_TICKET_INR)} ×{' '}
                      {summary.count})
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(summary.convenienceFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>GST (18% on convenience fee)</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(summary.gstAmount)}
                    </span>
                  </div>
                  {(summary.refundShieldFee ?? 0) > 0 && (
                    <div
                      data-testid="bill-refund-shield"
                      className="flex justify-between font-medium text-cyan-300"
                    >
                      <span>
                        Refund Shield ({formatCurrency(REFUND_SHIELD_PER_TICKET_INR)} ×{' '}
                        {summary.count})
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(summary.refundShieldFee ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-white/10 pt-3 text-base font-bold text-white">
                    <span>Grand Total Payable</span>
                    <span
                      data-testid="checkout-grand-total"
                      className="font-mono text-lg text-cyan-300 tabular-nums"
                    >
                      {formatCurrency(summary.total)}
                    </span>
                  </div>

                  {/* CineVerse Cash Wallet Toggle */}
                  <div
                    className={`mt-3 rounded-xl border p-3 transition-colors ${
                      walletCalc.walletApplied > 0
                        ? 'border-emerald-400/50 bg-emerald-500/12'
                        : 'border-white/12 bg-[#090d16]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-white">
                        <input
                          type="checkbox"
                          data-testid="use-wallet-checkbox"
                          disabled={walletBalance <= 0}
                          checked={useWallet && walletBalance > 0}
                          onChange={(e) => setUseWallet(e.target.checked)}
                          className="h-4 w-4 accent-emerald-500"
                        />
                        <Wallet className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                        <span>Use CineVerse Cash Wallet</span>
                      </label>
                      <span
                        data-testid="checkout-wallet-balance"
                        className="font-mono text-xs font-bold text-emerald-300 tabular-nums"
                      >
                        Avail: {formatCurrency(walletBalance)}
                      </span>
                    </div>

                    {walletCalc.walletApplied > 0 && (
                      <div className="mt-2 space-y-1 border-t border-emerald-400/20 pt-2 text-[11px]">
                        <div className="flex justify-between text-emerald-200">
                          <span>Wallet Credit Applied</span>
                          <span className="font-mono font-bold tabular-nums">
                            -{formatCurrency(walletCalc.walletApplied)}
                          </span>
                        </div>
                        <div className="flex justify-between font-semibold text-white">
                          <span>Remaining Payable via UPI / Card</span>
                          <span
                            data-testid="checkout-remaining-payable"
                            className="font-mono text-cyan-300 tabular-nums"
                          >
                            {formatCurrency(walletCalc.remainingPayable)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {estimatedCashback > 0 && (
                    <p className="flex items-center gap-1.5 pt-1 text-[11px] font-medium text-emerald-300">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Earn <strong>{formatCurrency(estimatedCashback)}</strong> (5%) CineVerse
                        Cashback after checkout!
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Zero-Credential Simulated Demo Payment Selector */}
              <div className="border-t border-white/10 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-slate-300">
                    Select Simulated Demo Payment Method
                  </span>
                  <span className="rounded border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
                    Zero Credentials Required
                  </span>
                </div>
                <div className="grid gap-2" role="tablist" aria-label="Payment method">
                  {PAYMENT_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = paymentTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPaymentTab(tab.id)}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                            : 'border-white/12 bg-[#090d16] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Method-Specific Safe Demo Selectors (NO real card numbers, CVV, or UPI PINs) */}
                {paymentTab === 'upi' && (
                  <div className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      {UPI_APPS.map((app) => {
                        const active = selectedUpiApp === app.id;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            data-testid={`upi-app-${app.id}`}
                            onClick={() => setSelectedUpiApp(app.id)}
                            className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2.5 text-center transition-colors ${
                              active
                                ? 'border-cyan-400 bg-cyan-500/15 text-white'
                                : 'border-white/10 bg-[#0d121d] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <span className={`text-xs font-bold ${app.accent}`}>{app.short}</span>
                            <span className="mt-0.5 text-[10px] text-slate-400">{app.handle}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                      <span>
                        One-click simulated UPI confirmation. No UPI PIN or banking login is ever requested.
                      </span>
                    </p>
                  </div>
                )}

                {paymentTab === 'card' && (
                  <div className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-2.5">
                    <span className="block text-xs font-medium text-slate-300">
                      Choose a Demo Card Profile
                    </span>
                    <div className="grid gap-2">
                      {DEMO_CARD_PRESETS.map((card) => {
                        const active = selectedCardPreset === card.label;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            data-testid={`demo-card-${card.id}`}
                            onClick={() => setSelectedCardPreset(card.label)}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                              active
                                ? 'border-cyan-400 bg-cyan-500/15 font-semibold text-white'
                                : 'border-white/10 bg-[#0d121d] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <span>{card.label}</span>
                            <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
                              {card.tag}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Simulated card checkout — never asks for real card numbers, expiry dates, or CVV.
                    </p>
                  </div>
                )}

                {paymentTab === 'netbanking' && (
                  <div className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-2.5">
                    <span className="block text-xs font-medium text-slate-300">
                      Select Demo Bank or Wallet
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {INDIAN_BANKS.map((bank) => {
                        const active = selectedBank === bank.label;
                        return (
                          <button
                            key={bank.id}
                            type="button"
                            onClick={() => setSelectedBank(bank.label)}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                              active
                                ? 'border-cyan-400 bg-cyan-500/15 font-semibold text-white'
                                : 'border-white/10 bg-[#0d121d] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                              {bank.code}
                            </span>
                            <span className="truncate">{bank.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Instant demo bank redirect simulation — zero passwords or OTPs required.
                    </p>
                  </div>
                )}
              </div>

              {bookingError && !demoOverlay && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <div className="space-y-1.5">
                    <p>{bookingError}</p>
                    <button
                      type="button"
                      onClick={onBackToSeats}
                      className="font-semibold text-cyan-300 underline hover:text-cyan-200"
                    >
                      Return to 3D Seat Map
                    </button>
                  </div>
                </div>
              )}

              <div
                data-testid="payment-mode-badge"
                className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/[0.08] px-3 py-1.5 text-[11px] font-semibold text-amber-200"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  {paymentMode === 'live'
                    ? paymentProviderLabel
                    : 'Simulated Demo Payment · No Actual Money Charged'}
                </span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || Boolean(demoOverlay)}
                data-testid="pay-verify-btn"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting || demoOverlay?.phase === 'processing' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Processing Demo Payment...</span>
                  </>
                ) : walletCalc.isFullyCovered ? (
                  <>
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                    <span>Pay with CineVerse Cash ({formatCurrency(walletCalc.walletApplied)})</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Complete Demo Payment · {formatCurrency(walletCalc.remainingPayable)}</span>
                  </>
                )}
              </button>

              <p className="text-center text-[11px] text-slate-400">
                Server-signed booking order · Instant demo confirmation · Zero real charges
              </p>
            </section>
          </div>
        </form>
      </div>

      {/* Automatic Demo Payment Processing & Confirmation Screen */}
      {demoOverlay && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Demo Payment Status"
          data-testid="payment-sheet-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0e1422] shadow-2xl">
            <div className="border-b border-white/10 bg-[#0b101b] px-5 py-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                {demoOverlay.phase === 'processing'
                  ? 'CineVerse Demo Checkout'
                  : demoOverlay.phase === 'success'
                    ? 'Payment Confirmed'
                    : 'Checkout Notice'}
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                {demoOverlay.phase === 'processing'
                  ? `Processing ${formatCurrency(demoOverlay.amountInr)}`
                  : demoOverlay.phase === 'success'
                    ? 'Booking Confirmed!'
                    : 'Unable to Complete Booking'}
              </h2>
            </div>

            <div className="space-y-4 p-5">
              {demoOverlay.phase === 'processing' && (
                <>
                  <div className="flex flex-col items-center justify-center py-3 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-cyan-400/40 bg-cyan-500/12">
                      <Loader2 className="h-7 w-7 animate-spin text-cyan-300" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-white">
                      Simulating Instant Payment...
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {demoOverlay.detailsLabel} · No actual money is charged
                    </p>
                  </div>

                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#090d16] p-3.5 text-xs">
                    {DEMO_PROCESSING_STEPS.map((label, idx) => {
                      const done = demoOverlay.stepIndex > idx;
                      const active = demoOverlay.stepIndex === idx;
                      return (
                        <div key={label} className="flex items-center gap-2.5">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                              done
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : active
                                  ? 'bg-cyan-500/20 text-cyan-300'
                                  : 'bg-white/5 text-slate-500'
                            }`}
                          >
                            {done ? (
                              <Check className="h-3 w-3" aria-hidden="true" />
                            ) : active ? (
                              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            )}
                          </span>
                          <span
                            className={
                              done
                                ? 'text-emerald-200'
                                : active
                                  ? 'font-semibold text-white'
                                  : 'text-slate-500'
                            }
                          >
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {demoOverlay.phase === 'success' && (
                <>
                  <div className="flex flex-col items-center justify-center py-2 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/15">
                      <CheckCircle2 className="h-8 w-8 text-emerald-300" aria-hidden="true" />
                    </div>
                    <p
                      data-testid="demo-payment-success-banner"
                      className="mt-3 rounded-lg border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-sm font-bold text-emerald-200"
                    >
                      Demo Payment Successful – No Actual Money Charged.
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      Opening your Digital Ticket Pass automatically...
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#090d16] p-3.5 text-xs space-y-1.5">
                    {demoOverlay.bookingCode && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Booking Reference</span>
                        <span className="font-mono font-bold text-amber-300">
                          {demoOverlay.bookingCode}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Amount (Demo INR)</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {formatCurrency(demoOverlay.amountInr)}
                      </span>
                    </div>
                    {demoOverlay.paymentId && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Demo Txn Ref</span>
                        <span className="font-mono text-cyan-300">{demoOverlay.paymentId}</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid="view-digital-ticket-btn"
                    onClick={() => {
                      if (autoRedirectTimerRef.current !== null) {
                        window.clearTimeout(autoRedirectTimerRef.current);
                      }
                      onOpenConfirmedTicket();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>View Digital Ticket</span>
                  </button>
                </>
              )}

              {demoOverlay.phase === 'error' && (
                <>
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{bookingError || demoOverlay.errorMessage}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDemoOverlay(null)}
                      className="flex-1 rounded-lg border border-white/15 bg-[#090d16] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
                    >
                      Back to Checkout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDemoOverlay(null);
                        onBackToSeats();
                      }}
                      className="flex-1 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                    >
                      Return to 3D Seats
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
