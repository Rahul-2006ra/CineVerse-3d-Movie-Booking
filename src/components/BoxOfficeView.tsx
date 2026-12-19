import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Coffee,
  CreditCard,
  Film,
  IndianRupee,
  MapPin,
  Percent,
  PlusCircle,
  Receipt,
  ScanLine,
  ShieldCheck,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import type { MovieOption } from '../data/movies';
import {
  PLATFORM_TICKET_COMMISSION_RATE,
  THEATER_FNB_SHARE_RATE,
  calculateBoxOfficeAnalytics,
  type RevenueBreakdownItem,
} from '../utils/analytics';
import type { CustomMovieInput, GateScanResult } from '../utils/operations';
import { formatCurrency, type ConfirmedTicket } from '../utils/seating';
import { GateScannerPanel } from './GateScannerPanel';
import { ProgramMoviePanel } from './ProgramMoviePanel';

type OpsTabId = 'analytics' | 'settlement' | 'scanner' | 'program';

interface BoxOfficeViewProps {
  bookings: ConfirmedTicket[];
  bookedByShowtime: Record<string, string[]>;
  customMovies: MovieOption[];
  onScanTicket: (bookingCode: string) => Promise<GateScanResult>;
  onPublishMovie: (input: CustomMovieInput) => Promise<MovieOption>;
  onJumpToMovie: (movieId: string) => void;
  onClose: () => void;
}

function BreakdownCard({
  title,
  icon: Icon,
  items,
  barClass,
}: {
  title: string;
  icon: typeof MapPin;
  items: RevenueBreakdownItem[];
  barClass: string;
}) {
  const maxAmount = Math.max(1, ...items.map((i) => i.amount));
  return (
    <section className="rounded-xl border border-white/10 bg-[#0d121d] p-5">
      <div className="mb-4 flex items-center gap-2">
        <Icon className="h-4 w-4 text-cyan-300" aria-hidden="true" />
        <h2 className="font-display text-sm font-semibold text-white">{title}</h2>
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-white/10 bg-[#090d16] px-3 py-5 text-center text-xs text-slate-400">
          No active revenue recorded yet. Complete a booking to populate live breakdowns.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const widthPct = Math.max(4, Math.round((item.amount / maxAmount) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-200">{item.label}</span>
                  <span className="shrink-0 font-mono font-semibold text-white tabular-nums">
                    {formatCurrency(item.amount)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full ${barClass} transition-all duration-300`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>
                    {item.bookings} {item.bookings === 1 ? 'order' : 'orders'} · {item.seats}{' '}
                    {item.seats === 1 ? 'seat' : 'seats'}
                  </span>
                  <span className="font-mono">{item.sharePercent}% share</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function BoxOfficeView({
  bookings,
  bookedByShowtime,
  customMovies,
  onScanTicket,
  onPublishMovie,
  onJumpToMovie,
  onClose,
}: BoxOfficeViewProps) {
  const [activeTab, setActiveTab] = useState<OpsTabId>('analytics');

  const analytics = useMemo(
    () => calculateBoxOfficeAnalytics(bookings, bookedByShowtime),
    [bookings, bookedByShowtime],
  );

  const kpis = [
    {
      label: 'Total Net Revenue',
      value: formatCurrency(analytics.totalNetRevenue),
      sub: `Avg order ${formatCurrency(analytics.avgOrderValue)}`,
      icon: TrendingUp,
      accent: 'text-emerald-300',
      border: 'border-emerald-400/30 bg-emerald-500/8',
    },
    {
      label: 'Gross Ticket Sales',
      value: formatCurrency(analytics.grossTicketSales),
      sub: `${analytics.totalSeatsSold} active seats · ${analytics.checkedInBookings} checked in`,
      icon: IndianRupee,
      accent: 'text-cyan-300',
      border: 'border-cyan-400/25 bg-[#0d121d]',
    },
    {
      label: 'F&B Revenue',
      value: formatCurrency(analytics.fnbRevenue),
      sub: 'Popcorn, combos & nachos',
      icon: Coffee,
      accent: 'text-amber-300',
      border: 'border-white/10 bg-[#0d121d]',
    },
    {
      label: 'Convenience Fees',
      value: formatCurrency(analytics.platformConvenienceFees),
      sub: `GST collected: ${formatCurrency(analytics.gstCollected)}`,
      icon: Receipt,
      accent: 'text-violet-300',
      border: 'border-white/10 bg-[#0d121d]',
    },
    {
      label: 'Confirmed Bookings',
      value: String(analytics.totalBookings),
      sub:
        analytics.cancelledBookings > 0
          ? `${analytics.cancelledBookings} cancelled · Refunded ${formatCurrency(analytics.totalRefunded)}`
          : `Promo discounts: -${formatCurrency(analytics.promoDiscountsGiven)}`,
      icon: Ticket,
      accent: 'text-sky-300',
      border: 'border-white/10 bg-[#0d121d]',
    },
    {
      label: 'Occupancy Rate',
      value: `${analytics.occupancyPercent}%`,
      sub: 'Active showtime seat utilization',
      icon: Percent,
      accent: 'text-rose-300',
      border: 'border-white/10 bg-[#0d121d]',
    },
  ];

  const tabs: { id: OpsTabId; label: string; icon: typeof BarChart3 }[] = [
    { id: 'analytics', label: 'Revenue Analytics', icon: BarChart3 },
    { id: 'settlement', label: 'Settlement & GST', icon: Receipt },
    { id: 'scanner', label: 'Gate Scanner (Staff)', icon: ScanLine },
    { id: 'program', label: 'Program Show / Movie', icon: PlusCircle },
  ];

  return (
    <main
      data-testid="box-office-view"
      className="flex-1 overflow-y-auto bg-[#080b12] px-4 py-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Box Office &amp; Cinema Operations
              </h1>
              <p className="text-sm text-slate-400">
                Revenue analytics, staff gate QR check-in &amp; live partner movie programming
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0d121d] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Booking</span>
          </button>
        </div>

        {/* Operations Tab Strip */}
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0b101b] p-1.5"
          role="tablist"
          aria-label="Box Office Operations"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ops-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'scanner' && (
          <GateScannerPanel bookings={bookings} onScanTicket={onScanTicket} />
        )}

        {activeTab === 'program' && (
          <ProgramMoviePanel
            customMovies={customMovies}
            onPublishMovie={onPublishMovie}
            onJumpToMovie={onJumpToMovie}
          />
        )}

        {activeTab === 'settlement' && (
          <div className="space-y-5" data-testid="settlement-gst-panel">
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-cyan-400/25 bg-[#0d121d] p-4">
                <span className="text-[11px] font-medium text-slate-400">Gross Ticket Revenue</span>
                <p
                  data-testid="settlement-gross-ticket"
                  className="mt-1.5 font-mono text-xl font-bold text-cyan-300 tabular-nums"
                >
                  {formatCurrency(analytics.grossTicketSales)}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  Less {Math.round(PLATFORM_TICKET_COMMISSION_RATE * 100)}% commission:{' '}
                  -{formatCurrency(analytics.platformTicketCommission)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-400/25 bg-[#0d121d] p-4">
                <span className="text-[11px] font-medium text-slate-400">
                  F&amp;B Theater Share ({Math.round(THEATER_FNB_SHARE_RATE * 100)}%)
                </span>
                <p
                  data-testid="settlement-fnb-share"
                  className="mt-1.5 font-mono text-xl font-bold text-amber-300 tabular-nums"
                >
                  {formatCurrency(analytics.fnbTheaterShare)}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  Gross F&amp;B: {formatCurrency(analytics.fnbRevenue)}
                </p>
              </div>
              <div className="rounded-xl border border-violet-400/25 bg-[#0d121d] p-4">
                <span className="text-[11px] font-medium text-slate-400">
                  Convenience Fee Earnings
                </span>
                <p
                  data-testid="settlement-conv-fee"
                  className="mt-1.5 font-mono text-xl font-bold text-violet-300 tabular-nums"
                >
                  {formatCurrency(analytics.platformConvenienceFees)}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  18% GST collected: {formatCurrency(analytics.gstCollected)}
                </p>
              </div>
              <div className="rounded-xl border border-sky-400/25 bg-[#0d121d] p-4">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  Refund Shield Revenue
                </span>
                <p
                  data-testid="settlement-refund-shield"
                  className="mt-1.5 font-mono text-xl font-bold text-sky-300 tabular-nums"
                >
                  {formatCurrency(analytics.refundShieldRevenue)}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  Active shield-protected orders
                </p>
              </div>
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4">
                <span className="text-[11px] font-semibold text-emerald-200">
                  Net Theater Payout (₹)
                </span>
                <p
                  data-testid="settlement-net-payout"
                  className="mt-1.5 font-mono text-xl font-bold text-emerald-300 tabular-nums"
                >
                  {formatCurrency(analytics.netTheaterPayout)}
                </p>
                <p className="mt-1 text-[10px] text-emerald-300/80">
                  Ticket net + F&amp;B share
                </p>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0d121d]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Partner Theater Settlement &amp; GST Ledger
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Reconciles ticket payout (95%), F&amp;B counter share (90%), platform fees, Refund Shield, and 18% GST on convenience fees.
                  </p>
                </div>
                <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                  {analytics.venueSettlements.length} venues
                </span>
              </div>

              {analytics.venueSettlements.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-400">
                  No settlement activity yet. Complete a booking to calculate live theater payouts and GST liabilities.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#090d16] text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5">Partner Venue</th>
                        <th className="px-4 py-2.5 text-right">Active Seats</th>
                        <th className="px-4 py-2.5 text-right">Gross Tickets</th>
                        <th className="px-4 py-2.5 text-right">F&amp;B Share</th>
                        <th className="px-4 py-2.5 text-right">Platform Fee</th>
                        <th className="px-4 py-2.5 text-right">Refund Shield</th>
                        <th className="px-4 py-2.5 text-right">GST (18%)</th>
                        <th className="px-4 py-2.5 text-right">Net Payout</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {analytics.venueSettlements.map((row) => (
                        <tr key={row.venueName} className="hover:bg-white/[0.02]">
                          <td className="whitespace-nowrap px-4 py-2.5 font-medium text-white">
                            {row.venueName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-300">
                            {row.activeSeats}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-cyan-200">
                            {formatCurrency(row.grossTicketRevenue)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-amber-200">
                            {formatCurrency(row.fnbTheaterShare)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-violet-200">
                            {formatCurrency(row.platformConvenienceFee)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-sky-200">
                            {formatCurrency(row.refundShieldRevenue)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-300">
                            {formatCurrency(row.gstCollected)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-bold tabular-nums text-emerald-300">
                            {formatCurrency(row.netTheaterPayout)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'analytics' && (
          <>
            {/* KPI Cards */}
            <section
              aria-label="Key revenue metrics"
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {kpis.map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className={`rounded-xl border p-4 ${kpi.border}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                      <Icon className={`h-4 w-4 ${kpi.accent}`} aria-hidden="true" />
                    </div>
                    <p
                      data-testid={`kpi-${kpi.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      className={`mt-2 font-mono text-2xl font-bold tabular-nums ${kpi.accent}`}
                    >
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400 tabular-nums">{kpi.sub}</p>
                  </div>
                );
              })}
            </section>

            {/* Breakdown Charts */}
            <div className="grid gap-4 lg:grid-cols-3">
              <BreakdownCard
                title="Revenue by Venue"
                icon={MapPin}
                items={analytics.byVenue}
                barClass="bg-gradient-to-r from-cyan-500 to-sky-400"
              />
              <BreakdownCard
                title="Revenue by Movie"
                icon={Film}
                items={analytics.byMovie}
                barClass="bg-gradient-to-r from-amber-500 to-orange-400"
              />
              <BreakdownCard
                title="Revenue by Payment Method"
                icon={CreditCard}
                items={analytics.byPaymentMethod}
                barClass="bg-gradient-to-r from-emerald-500 to-teal-400"
              />
            </div>

            {/* Ledger Table */}
            <section className="overflow-hidden rounded-xl border border-white/10 bg-[#0d121d]">
              <div className="border-b border-white/10 px-5 py-3.5">
                <h2 className="font-display text-sm font-semibold text-white">
                  Recent Box Office Orders ({bookings.length})
                </h2>
              </div>
              {bookings.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-400">
                  No orders yet. Once a customer completes checkout, their verified ledger entry appears here.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#090d16] text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5">Ref ID</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Movie &amp; Venue</th>
                        <th className="px-4 py-2.5">Seats</th>
                        <th className="px-4 py-2.5 text-right">Tickets</th>
                        <th className="px-4 py-2.5 text-right">F&amp;B</th>
                        <th className="px-4 py-2.5 text-right">Fee + GST</th>
                        <th className="px-4 py-2.5 text-right">Promo</th>
                        <th className="px-4 py-2.5 text-right">Net Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {bookings.slice(0, 15).map((b) => {
                        const statusLabel =
                          b.status === 'cancelled'
                            ? 'CANCELLED'
                            : b.checkedInAt
                              ? 'CHECKED_IN'
                              : 'CONFIRMED';
                        const statusClass =
                          statusLabel === 'CANCELLED'
                            ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                            : statusLabel === 'CHECKED_IN'
                              ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                              : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';

                        return (
                          <tr key={b.bookingCode} className="hover:bg-white/[0.02]">
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-amber-300">
                              {b.bookingCode}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${statusClass}`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="max-w-[220px] truncate font-medium text-white">
                                {b.movieTitle}
                              </div>
                              <div className="max-w-[220px] truncate text-[11px] text-slate-400">
                                {b.venueName} · {b.showtime}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-cyan-300">
                              {b.seats.map((s) => s.id).join(', ')}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-200">
                              {formatCurrency(b.summary.ticketSubtotal)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-200">
                              {formatCurrency(b.summary.addonsSubtotal)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-slate-400">
                              {formatCurrency(b.summary.convenienceFee + b.summary.gstAmount)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-emerald-300">
                              {b.summary.promoDiscount > 0
                                ? `-${formatCurrency(b.summary.promoDiscount)}`
                                : '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-bold tabular-nums text-white">
                              {b.status === 'cancelled'
                                ? `Refund ${formatCurrency(b.refundAmount ?? 0)}`
                                : formatCurrency(b.summary.total)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
