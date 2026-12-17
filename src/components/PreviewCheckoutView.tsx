import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Coffee,
  CreditCard,
  Eye,
  Landmark,
  Loader2,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type { MovieOption, VenueOption } from '../data/movies';
import { RECLINE_CONFIGS, type ReclineMode } from '../utils/cameraPresets';
import {
  CONVENIENCE_FEE_PER_TICKET_INR,
  FOOD_ADDONS,
  formatCurrency,
  resolveAddonSelections,
  validateGuestForm,
  type BookingSummary,
  type GuestDetails,
  type GuestValidationErrors,
  type SeatData,
} from '../utils/seating';

interface PreviewCheckoutViewProps {
  venue: VenueOption;
  movie: MovieOption;
  dateLabel: string;
  showtime: string;
  selectedSeats: SeatData[];
  reclineMode: ReclineMode;
  addonQuantities: Record<string, number>;
  summary: BookingSummary;
  isSubmitting: boolean;
  bookingError: string | null;
  onChangeAddonQty: (addonId: string, delta: number) => void;
  onRemoveSeat: (seat: SeatData) => void;
  onPreviewSeatView: () => void;
  onBackToSeats: () => void;
  onConfirmBooking: (
    guest: GuestDetails,
    paymentMethod: string,
    paymentDetailsLabel: string,
  ) => Promise<void>;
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

const DEMO_UPI_IDS = ['rahul@okaxis', 'aarav@ybl', 'cineverse@paytm'];
const INDIAN_BANKS = [
  'HDFC Bank NetBanking',
  'ICICI Bank NetBanking',
  'State Bank of India',
  'Axis Bank NetBanking',
  'Amazon Pay / Paytm Wallet',
];

export function PreviewCheckoutView({
  venue,
  movie,
  dateLabel,
  showtime,
  selectedSeats,
  reclineMode,
  addonQuantities,
  summary,
  isSubmitting,
  bookingError,
  onChangeAddonQty,
  onRemoveSeat,
  onPreviewSeatView,
  onBackToSeats,
  onConfirmBooking,
}: PreviewCheckoutViewProps) {
  const [guest, setGuest] = useState<GuestDetails>({
    fullName: '',
    email: '',
    phone: '',
  });
  const [errors, setErrors] = useState<GuestValidationErrors>({});
  const [paymentTab, setPaymentTab] = useState<PaymentTabId>('upi');
  const [upiId, setUpiId] = useState<string>('rahul@okaxis');
  const [cardLast4, setCardLast4] = useState<string>('4821');
  const [cardExpiry, setCardExpiry] = useState<string>('08/29');
  const [cardHolder, setCardHolder] = useState<string>('');
  const [selectedBank, setSelectedBank] = useState<string>(INDIAN_BANKS[0]);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const selectedAddons = resolveAddonSelections(addonQuantities);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedSeats.length === 0 || isSubmitting) return;

    const nextErrors = validateGuestForm(guest);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    let methodTitle = 'UPI (GPay / PhonePe / Paytm)';
    let detailsLabel = `UPI · ${upiId.trim()}`;

    if (paymentTab === 'upi') {
      const cleanedUpi = upiId.trim();
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(cleanedUpi)) {
        setPaymentError('Enter a valid UPI ID (e.g., rahul@okaxis) or pick a quick demo ID.');
        return;
      }
      methodTitle = 'UPI (GPay / PhonePe / Paytm)';
      detailsLabel = `UPI · ${cleanedUpi}`;
    } else if (paymentTab === 'card') {
      const digits = cardLast4.replace(/\D/g, '');
      if (digits.length < 4) {
        setPaymentError('Enter at least the last 4 card digits for checkout simulation.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setPaymentError('Enter expiry in MM/YY format.');
        return;
      }
      methodTitle = 'Credit / Debit Card';
      detailsLabel = `Card •••• ${digits.slice(-4)}`;
    } else {
      methodTitle = 'NetBanking / Wallets';
      detailsLabel = selectedBank;
    }

    setPaymentError(null);
    await onConfirmBooking(guest, methodTitle, detailsLabel);
  };

  if (selectedSeats.length === 0) {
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
                      {movie.formatBadge}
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
              <div>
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
                        ? ` (${selectedAddons.reduce((s, a) => s + a.quantity, 0)} items)`
                        : ''}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(summary.addonsSubtotal)}
                    </span>
                  </div>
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
                  <div className="flex justify-between border-t border-white/10 pt-3 text-base font-bold text-white">
                    <span>Grand Total Payable</span>
                    <span className="font-mono text-lg text-cyan-300 tabular-nums">
                      {formatCurrency(summary.total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Indian Payment Method Selector Tabs */}
              <div className="border-t border-white/10 pt-4 space-y-3">
                <span className="block text-xs font-semibold text-slate-300">
                  Select Indian Payment Method
                </span>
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
                        onClick={() => {
                          setPaymentTab(tab.id);
                          setPaymentError(null);
                        }}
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

                {/* Method-Specific Fields */}
                {paymentTab === 'upi' && (
                  <div className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-2.5">
                    <label
                      htmlFor="upi-id-input"
                      className="block text-xs font-medium text-slate-300"
                    >
                      UPI ID / VPA
                    </label>
                    <input
                      id="upi-id-input"
                      type="text"
                      value={upiId}
                      onChange={(e) => {
                        setUpiId(e.target.value);
                        if (paymentError) setPaymentError(null);
                      }}
                      placeholder="yourname@okaxis"
                      className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">Quick demo UPI:</span>
                      {DEMO_UPI_IDS.map((demoId) => (
                        <button
                          key={demoId}
                          type="button"
                          onClick={() => {
                            setUpiId(demoId);
                            setPaymentError(null);
                          }}
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                            upiId === demoId
                              ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {demoId}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {paymentTab === 'card' && (
                  <div className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-3">
                    <p className="text-[11px] text-slate-400">
                      Demo checkout preview only — do not enter real card credentials.
                    </p>
                    <div>
                      <label
                        htmlFor="card-digits"
                        className="mb-1 block text-xs font-medium text-slate-300"
                      >
                        Last 4 Digits (Demo Card)
                      </label>
                      <input
                        id="card-digits"
                        type="text"
                        maxLength={4}
                        value={cardLast4}
                        onChange={(e) => {
                          setCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4));
                          if (paymentError) setPaymentError(null);
                        }}
                        placeholder="4821"
                        className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="card-expiry"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Expiry (MM/YY)
                        </label>
                        <input
                          id="card-expiry"
                          type="text"
                          maxLength={5}
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="08/29"
                          className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="card-holder"
                          className="mb-1 block text-xs font-medium text-slate-300"
                        >
                          Name on Card
                        </label>
                        <input
                          id="card-holder"
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder={guest.fullName || 'Aarav Sharma'}
                          className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentTab === 'netbanking' && (
                  <div className="rounded-lg border border-white/10 bg-[#090d16] p-3.5 space-y-2">
                    <label
                      htmlFor="bank-select"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Choose Bank or Wallet
                    </label>
                    <select
                      id="bank-select"
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#0d121d] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    >
                      {INDIAN_BANKS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {paymentError && (
                  <p className="text-xs text-rose-400">{paymentError}</p>
                )}
              </div>

              {bookingError && (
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

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Verifying Seats & Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Pay {formatCurrency(summary.total)} & Confirm Booking</span>
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Atomic double-booking guard locks your seats across reloads</span>
              </p>
            </section>
          </div>
        </form>
      </div>
    </main>
  );
}
