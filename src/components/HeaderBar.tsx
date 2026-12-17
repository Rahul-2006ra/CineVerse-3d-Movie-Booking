import { Film, Calendar, MapPin, ChevronDown, Ticket, Cloud } from 'lucide-react';
import {
  BOOKING_STEPS,
  MOVIES,
  SHOWTIMES,
  VENUES,
  type BookingStepId,
  type MovieOption,
  type ShowDateOption,
  type ShowtimeOption,
  type VenueOption,
} from '../data/movies';

interface HeaderBarProps {
  selectedVenue: VenueOption;
  selectedMovie: MovieOption;
  showDates: ShowDateOption[];
  selectedDateId: string;
  selectedShowtime: ShowtimeOption;
  activeStep: BookingStepId;
  hasConfirmedTicket: boolean;
  bookingsCount: number;
  cloudUserEmail: string | null;
  onSelectVenue: (venueId: string) => void;
  onSelectMovie: (movieId: string) => void;
  onSelectDate: (dateId: string) => void;
  onSelectShowtime: (showtime: ShowtimeOption) => void;
  onSelectStep: (step: BookingStepId) => void;
  onOpenMyBookings: () => void;
  onToggleCloudSignIn: () => void;
}

export function HeaderBar({
  selectedVenue,
  selectedMovie,
  showDates,
  selectedDateId,
  selectedShowtime,
  activeStep,
  hasConfirmedTicket,
  bookingsCount,
  cloudUserEmail,
  onSelectVenue,
  onSelectMovie,
  onSelectDate,
  onSelectShowtime,
  onSelectStep,
  onOpenMyBookings,
  onToggleCloudSignIn,
}: HeaderBarProps) {
  return (
    <header className="flex-none border-b border-white/10 bg-[#0b101b]/95 shadow-lg print:hidden">
      {/* Top Bar: Brand, Movie, Indian Theater Venue, Date & Showtime Chips */}
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 sm:px-4 sm:py-3 lg:px-6">
        {/* Brand, Movie Selector & Theater Venue Selector */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <Film className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </div>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              CineVerse 3D
            </span>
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
              {MOVIES.map((m) => (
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
              value={selectedVenue.id}
              onChange={(e) => onSelectVenue(e.target.value)}
              className="max-w-[215px] sm:max-w-[260px] truncate appearance-none rounded-lg border border-amber-400/25 bg-[#131a2a] py-1 sm:py-1.5 pl-8 pr-7 sm:pr-8 text-xs sm:text-sm font-medium text-amber-100 transition-colors hover:border-amber-400/50 focus:border-cyan-400 focus:outline-none"
            >
              {VENUES.map((v) => (
                <option key={v.id} value={v.id} className="bg-[#111827] text-slate-100">
                  {v.name}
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
              return (
                <button
                  key={time}
                  type="button"
                  onClick={() => onSelectShowtime(time)}
                  aria-pressed={active}
                  className={`rounded-md px-2 sm:px-2.5 py-1 font-mono text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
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
          className="mx-auto flex max-w-[1680px] items-center justify-between gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-4 sm:py-2 lg:px-6"
        >
          <div className="flex min-w-0 items-center gap-0.5 sm:gap-2">
            {BOOKING_STEPS.map((step, index) => {
              const isActive = activeStep === step.id;
              const activeIdx = BOOKING_STEPS.findIndex((s) => s.id === activeStep);
              const isCompleted = index < activeIdx || (step.id === 'ticket' && hasConfirmedTicket);

              return (
                <div key={step.id} className="flex items-center gap-0.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectStep(step.id)}
                    aria-current={isActive ? 'step' : undefined}
                    className={`rounded-md px-1.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden xl:inline text-xs text-slate-400 whitespace-nowrap">
              {selectedVenue.name} · {selectedVenue.specs}
            </span>

            <button
              type="button"
              onClick={onToggleCloudSignIn}
              title={
                cloudUserEmail
                  ? `Signed in as ${cloudUserEmail} (click to sign out)`
                  : 'Sign in with Google to sync passes to Cloud Firestore'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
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
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-md border border-cyan-400/35 bg-cyan-500/12 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-cyan-200 whitespace-nowrap transition-colors hover:bg-cyan-500/22"
            >
              <Ticket className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="sm:hidden">
                Passes{bookingsCount > 0 ? ` (${bookingsCount})` : ''}
              </span>
              <span className="hidden sm:inline">
                My Bookings{bookingsCount > 0 ? ` (${bookingsCount})` : ''}
              </span>
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
