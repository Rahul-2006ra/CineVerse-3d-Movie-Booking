import {
  BarChart3,
  Calendar,
  ChevronDown,
  Clock,
  Cloud,
  Film,
  HelpCircle,
  MapPin,
  Sparkles,
  Ticket,
  Wallet,
} from 'lucide-react';
import {
  BOOKING_STEPS,
  CITIES,
  SHOWTIMES,
  VENUES,
  isShowtimeInPast,
  type BookingStepId,
  type MovieOption,
  type ShowDateOption,
  type ShowtimeOption,
  type VenueOption,
} from '../data/movies';

interface HeaderBarProps {
  movies: MovieOption[];
  walletBalance: number;
  selectedCityId: string;
  selectedVenue: VenueOption;
  selectedMovie: MovieOption;
  showDates: ShowDateOption[];
  selectedDateId: string;
  selectedShowtime: ShowtimeOption;
  activeStep: BookingStepId;
  isBoxOfficeOpen: boolean;
  hasConfirmedTicket: boolean;
  bookingsCount: number;
  cloudUserEmail: string | null;
  holdRemainingSeconds: number | null;
  onSelectCity: (cityId: string) => void;
  onSelectVenue: (venueId: string) => void;
  onSelectMovie: (movieId: string) => void;
  onSelectDate: (dateId: string) => void;
  onSelectShowtime: (showtime: ShowtimeOption) => void;
  onSelectStep: (step: BookingStepId) => void;
  onToggleBoxOffice: () => void;
  onOpenMyBookings: () => void;
  onOpenConcierge: () => void;
  onOpenGuide: () => void;
  onToggleCloudSignIn: () => void;
}

function formatCountdown(totalSec: number): string {
  const clamped = Math.max(0, totalSec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HeaderBar({
  movies,
  walletBalance,
  selectedCityId,
  selectedVenue,
  selectedMovie,
  showDates,
  selectedDateId,
  selectedShowtime,
  activeStep,
  isBoxOfficeOpen,
  hasConfirmedTicket,
  bookingsCount,
  cloudUserEmail,
  holdRemainingSeconds,
  onSelectCity,
  onSelectVenue,
  onSelectMovie,
  onSelectDate,
  onSelectShowtime,
  onSelectStep,
  onToggleBoxOffice,
  onOpenMyBookings,
  onOpenConcierge,
  onOpenGuide,
  onToggleCloudSignIn,
}: HeaderBarProps) {
  const cityVenues = VENUES.filter((v) => v.cityId === selectedCityId);
  const venueOptions = cityVenues.length > 0 ? cityVenues : VENUES;
  return (
    <header className="flex-none border-b border-white/10 bg-[#0b101b]/95 shadow-lg print:hidden">
      {/* Top Bar: Brand, Movie, Indian Theater Venue, Date & Showtime Chips */}
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 sm:px-4 sm:py-3 lg:px-6">
        {/* Brand, Movie Selector & Theater Venue Selector */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex w-full sm:w-auto items-center justify-between gap-1.5 sm:gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
              <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                <Film className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-[15px] sm:text-lg font-bold tracking-tight text-white">
                CineVerse 3D
              </span>
            </div>

            <div className="flex items-center gap-1 sm:hidden">
              <button
                type="button"
                onClick={onOpenConcierge}
                data-testid="mobile-concierge-btn"
                title="CineVerse AI Concierge"
                className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-1 text-[11px] font-semibold text-cyan-200 whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>AI</span>
              </button>
              <button
                type="button"
                onClick={onToggleBoxOffice}
                aria-pressed={isBoxOfficeOpen}
                title="Box Office & Revenue Analytics"
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                  isBoxOfficeOpen
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/12 bg-[#121826] text-slate-300'
                }`}
              >
                <BarChart3 className="h-3 w-3" aria-hidden="true" />
                <span>Revenue</span>
              </button>
              <button
                type="button"
                onClick={onOpenMyBookings}
                className="inline-flex items-center gap-1 rounded-md border border-cyan-400/35 bg-cyan-500/12 px-1.5 py-1 text-[11px] font-semibold text-cyan-200 whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Ticket className="h-3 w-3" aria-hidden="true" />
                <span>Passes{bookingsCount > 0 ? ` (${bookingsCount})` : ''}</span>
              </button>
              <button
                type="button"
                onClick={onOpenGuide}
                data-testid="mobile-guide-btn"
                title="3D Cinema Guide"
                aria-label="Open cinema guide"
                className="inline-flex items-center justify-center rounded-md border border-white/12 bg-[#121826] p-1 text-slate-300 transition-colors hover:border-cyan-400/40 hover:text-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden h-5 w-px bg-white/10 sm:block" aria-hidden="true" />

          {/* Movie Selector */}
          <div className="relative flex min-w-0 items-center">
            <label htmlFor="movie-selector" className="sr-only">
              Select movie
            </label>
            <select
              id="movie-selector"
              value={selectedMovie.id}
              onChange={(e) => onSelectMovie(e.target.value)}
              className="max-w-[195px] sm:max-w-[245px] truncate appearance-none rounded-lg border border-white/12 bg-[#131a2a] py-1 sm:py-1.5 pl-2.5 sm:pl-3 pr-7 sm:pr-8 text-xs sm:text-sm font-medium text-slate-100 transition-colors hover:border-white/25 focus:border-cyan-400 focus:outline-none"
            >
              {movies.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#111827] text-slate-100">
                  {m.title}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* City Selector */}
          <div className="relative flex min-w-0 items-center">
            <label htmlFor="city-selector" className="sr-only">
              Select city
            </label>
            <select
              id="city-selector"
              data-testid="city-selector"
              value={selectedCityId}
              onChange={(e) => onSelectCity(e.target.value)}
              className="appearance-none rounded-lg border border-white/12 bg-[#131a2a] py-1 sm:py-1.5 pl-2.5 pr-6 sm:pr-7 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 focus:border-cyan-400 focus:outline-none"
            >
              {CITIES.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#111827] text-slate-100">
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-1.5 sm:right-2 h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Theater / Venue Selector */}
          <div className="relative flex min-w-0 items-center">
            <MapPin
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-amber-400"
              aria-hidden="true"
            />
            <label htmlFor="venue-selector" className="sr-only">
              Select theater venue
            </label>
            <select
              id="venue-selector"
              data-testid="venue-selector"
              value={selectedVenue.id}
              onChange={(e) => onSelectVenue(e.target.value)}
              className="max-w-[190px] sm:max-w-[250px] truncate appearance-none rounded-lg border border-amber-400/25 bg-[#131a2a] py-1 sm:py-1.5 pl-8 pr-7 sm:pr-8 text-xs sm:text-sm font-medium text-amber-100 transition-colors hover:border-amber-400/50 focus:border-cyan-400 focus:outline-none"
            >
              {venueOptions.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#111827] text-slate-100">
                  {v.shortName}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400"
              aria-hidden="true"
            />
          </div>

          {/* Hall & Movie Metadata */}
          <div className="hidden 2xl:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
            <span className="font-medium text-slate-300">{selectedVenue.hallName}</span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>{selectedMovie.runtime}</span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span>{selectedMovie.rating}</span>
          </div>
        </div>

        {/* Date Selector & Showtime Chips */}
        <div className="flex w-full sm:w-auto flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3">
          <div className="relative flex items-center">
            <Calendar
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="date-selector" className="sr-only">
              Select show date
            </label>
            <select
              id="date-selector"
              value={selectedDateId}
              onChange={(e) => onSelectDate(e.target.value)}
              className="appearance-none rounded-lg border border-white/12 bg-[#131a2a] py-1 sm:py-1.5 pl-8 pr-7 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 focus:border-cyan-400 focus:outline-none"
            >
              {showDates.map((d) => (
                <option key={d.id} value={d.id} className="bg-[#111827] text-slate-100">
                  {d.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
          </div>

          <div
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#101624] p-0.5 sm:p-1 overflow-x-auto"
            role="group"
            aria-label="Showtime selector"
          >
            {SHOWTIMES.map((time) => {
              const active = selectedShowtime === time;
              const pastShow = isShowtimeInPast(selectedDateId, time);
              return (
                <button
                  key={time}
                  type="button"
                  disabled={pastShow}
                  title={pastShow ? `${time} — Show Ended` : `Select ${time} show`}
                  onClick={() => {
                    if (!pastShow) onSelectShowtime(time);
                  }}
                  aria-pressed={active}
                  className={`rounded-md px-2 sm:px-2.5 py-1 font-mono text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    pastShow
                      ? 'cursor-not-allowed text-slate-600 line-through opacity-60'
                      : active
                        ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5-Step Progress Bar + My Bookings & Cloud Sync Actions */}
      <div className="border-t border-white/[0.07] bg-[#080c15]">
        <nav
          aria-label="Booking progress"
          className="mx-auto flex max-w-[1680px] items-center justify-between gap-2 px-2 py-1.5 sm:px-4 sm:py-2 lg:px-6"
        >
          <div className="flex min-w-0 flex-1 items-center justify-between sm:justify-start gap-0.5 sm:gap-2 overflow-x-auto">
            {BOOKING_STEPS.map((step, index) => {
              const isActive = activeStep === step.id && !isBoxOfficeOpen;
              const activeIdx = BOOKING_STEPS.findIndex((s) => s.id === activeStep);
              const isCompleted = index < activeIdx || (step.id === 'ticket' && hasConfirmedTicket);

              return (
                <div key={step.id} className="flex items-center gap-0.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid={`step-btn-${step.id}`}
                    onClick={() => onSelectStep(step.id)}
                    aria-current={isActive ? 'step' : undefined}
                    title={
                      isActive
                        ? `${step.label} (current step)`
                        : isCompleted
                          ? `${step.label} (completed — click to revisit)`
                          : `Go to ${step.label}`
                    }
                    className={`rounded-md px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                      isActive
                        ? 'border border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                        : isCompleted
                          ? 'text-slate-200 hover:bg-white/8 hover:text-white'
                          : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <span className="sm:hidden">
                      {step.number}. {step.shortLabel}
                    </span>
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                  {index < BOOKING_STEPS.length - 1 && (
                    <span className="hidden sm:inline text-xs text-slate-700" aria-hidden="true">
                      /
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden sm:flex shrink-0 items-center gap-2">
            {holdRemainingSeconds !== null && holdRemainingSeconds > 0 && (
              <span
                data-testid="header-hold-timer"
                className={`hidden md:inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                  holdRemainingSeconds <= 120
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                }`}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>{formatCountdown(holdRemainingSeconds)}</span>
              </span>
            )}

            <button
              type="button"
              onClick={onOpenConcierge}
              data-testid="header-concierge-btn"
              title="CineVerse AI Concierge & Smart Seat Matchmaker"
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 whitespace-nowrap transition-colors hover:bg-cyan-500/25"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>AI Concierge</span>
            </button>

            <button
              type="button"
              onClick={onToggleBoxOffice}
              data-testid="box-office-toggle"
              aria-pressed={isBoxOfficeOpen}
              title="Box Office & Revenue Analytics"
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                isBoxOfficeOpen
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-white/12 bg-[#121826] text-slate-300 hover:border-amber-400/40 hover:text-amber-200'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Box Office</span>
            </button>

            <button
              type="button"
              onClick={onToggleCloudSignIn}
              title={
                cloudUserEmail
                  ? `Signed in as ${cloudUserEmail} (click to sign out)`
                  : 'Sign in with Google to sync passes to Cloud Firestore'
              }
              className={`hidden md:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                cloudUserEmail
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-white/12 bg-[#121826] text-slate-300 hover:border-cyan-400/40 hover:text-white'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cloudUserEmail ? 'Cloud Synced' : 'Cloud Sync'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenMyBookings}
              data-testid="my-bookings-button"
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-1 text-xs font-semibold text-cyan-200 whitespace-nowrap transition-colors hover:bg-cyan-500/22"
            >
              <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My Bookings{bookingsCount > 0 ? ` (${bookingsCount})` : ''}</span>
            </button>

            {walletBalance > 0 && (
              <button
                type="button"
                onClick={onOpenMyBookings}
                data-testid="header-wallet-pill"
                title="CineVerse Cash Wallet Balance"
                className="hidden lg:inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-300 whitespace-nowrap transition-colors hover:bg-emerald-500/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <Wallet className="h-3 w-3" aria-hidden="true" />
                <span>₹{Math.round(walletBalance).toLocaleString('en-IN')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenGuide}
              data-testid="header-guide-btn"
              title="3D Cinema Guide"
              aria-label="Open cinema guide"
              className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#121826] px-2 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap transition-colors hover:border-cyan-400/40 hover:text-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Guide</span>
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
