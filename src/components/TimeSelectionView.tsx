import { useMemo, useRef } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  PlayCircle,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  CITIES,
  SHOWTIMES,
  VENUES,
  isShowtimeInPast,
  type MovieOption,
  type ShowDateOption,
  type ShowtimeOption,
  type VenueOption,
} from '../data/movies';
import { calculateReviewSummary, type MovieReview } from '../utils/operations';
import { formatCurrency, generateSeats, getShowtimeKey } from '../utils/seating';
import { MoviePosterCard } from './MoviePosterCard';

interface TimeSelectionViewProps {
  movies: MovieOption[];
  selectedCityId: string;
  selectedVenue: VenueOption;
  selectedMovie: MovieOption;
  showDates: ShowDateOption[];
  selectedDateId: string;
  selectedShowtime: ShowtimeOption;
  bookedExtraByShowtime: Record<string, string[]>;
  reviewsByMovie: Record<string, MovieReview[]>;
  watchlistMovieIds: string[];
  onSelectCity: (cityId: string) => void;
  onSelectVenue: (venueId: string) => void;
  onSelectMovie: (movieId: string) => void;
  onSelectDate: (dateId: string) => void;
  onSelectShowtime: (showtime: ShowtimeOption) => void;
  onWatchTrailerIn3D: (movie: MovieOption) => void;
  onOpenTrailer: (movie: MovieOption) => void;
  onToggleWatchlist: (movieId: string) => void;
  onContinueToSeats: () => void;
}

export function TimeSelectionView({
  movies,
  selectedCityId,
  selectedVenue,
  selectedMovie,
  showDates,
  selectedDateId,
  selectedShowtime,
  bookedExtraByShowtime,
  reviewsByMovie,
  watchlistMovieIds,
  onSelectCity,
  onSelectVenue,
  onSelectMovie,
  onSelectDate,
  onSelectShowtime,
  onWatchTrailerIn3D,
  onOpenTrailer,
  onToggleWatchlist,
  onContinueToSeats,
}: TimeSelectionViewProps) {
  const dateStripRef = useRef<HTMLDivElement>(null);
  const cityVenues = useMemo(
    () => VENUES.filter((v) => v.cityId === selectedCityId),
    [selectedCityId],
  );

  const scrollDateStrip = (dir: 'left' | 'right') => {
    const el = dateStripRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir === 'left' ? -280 : 280,
      behavior: 'smooth',
    });
  };

  // Precompute live open seat counts across all features × 4 showtimes for the active venue + date
  const openSeatsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const movie of movies) {
      for (const time of SHOWTIMES) {
        const key = getShowtimeKey(selectedVenue.id, movie.id, selectedDateId, time);
        const extra = new Set(bookedExtraByShowtime[key] ?? []);
        const openCount = generateSeats(
          selectedVenue.id,
          movie.id,
          selectedDateId,
          time,
          extra,
        ).filter((s) => !s.isBooked).length;
        map[`${movie.id}::${time}`] = openCount;
      }
    }
    return map;
  }, [movies, selectedVenue.id, selectedDateId, bookedExtraByShowtime]);

  const activeDateOption =
    showDates.find((d) => d.id === selectedDateId) ?? showDates[0];

  return (
    <main className="flex-1 overflow-y-auto bg-[#080b12] px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Select Cinema, Date, Feature & Showtime
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {selectedVenue.name} · {selectedVenue.hallName} · {activeDateOption?.label}
            </p>
          </div>
          <button
            type="button"
            onClick={onContinueToSeats}
            className="flex items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <span>Proceed to 3D Seat Map</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* City & Indian Cinema Venue Strip */}
        <section aria-label="City and theater venues" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wider text-slate-400">
              City & Multiplex Tier
            </h2>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select city">
              {CITIES.map((city) => {
                const active = city.id === selectedCityId;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => onSelectCity(city.id)}
                    aria-pressed={active}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                        : 'border-white/10 bg-[#0d121d] text-slate-400 hover:border-white/25 hover:text-slate-200'
                    }`}
                  >
                    {city.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {cityVenues.map((venue) => {
              const active = venue.id === selectedVenue.id;
              return (
                <button
                  key={venue.id}
                  type="button"
                  onClick={() => onSelectVenue(venue.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-amber-400/60 bg-amber-500/10 text-white'
                      : 'border-white/10 bg-[#0d121d] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                      <span className="truncate font-display text-sm font-semibold text-white">
                        {venue.shortName}
                      </span>
                    </div>
                    <span className="shrink-0 rounded border border-white/12 bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                      {venue.tierBadge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {venue.area}, {venue.cityName} · {venue.audiNumber}
                  </p>
                  <p className="mt-1.5 font-mono text-xs text-cyan-300 tabular-nums">
                    {formatCurrency(venue.pricing.frontStandardPrice)} –{' '}
                    {formatCurrency(venue.pricing.reclinerRowLPrice)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{venue.specs}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Horizontal 15-Day Rolling Date Strip */}
        <section aria-label="Show dates">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-semibold tracking-wider text-slate-400">
                15-Day Rolling Schedule
              </h2>
              {showDates.length > 0 && (
                <span className="text-xs text-slate-500 tabular-nums">
                  ({showDates[0].dateNum} – {showDates[showDates.length - 1].dateNum})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollDateStrip('left')}
                aria-label="Scroll dates left"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-[#0d121d] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollDateStrip('right')}
                aria-label="Scroll dates right"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-[#0d121d] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={dateStripRef}
            data-testid="rolling-15-day-strip"
            className="flex items-stretch gap-2 overflow-x-auto pb-2"
          >
            {showDates.map((d) => {
              const active = d.id === selectedDateId;
              return (
                <button
                  key={d.id}
                  type="button"
                  data-date-id={d.id}
                  aria-pressed={active}
                  onClick={() => onSelectDate(d.id)}
                  className={`relative flex min-w-[78px] shrink-0 flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition-colors ${
                    active
                      ? 'border-cyan-400/70 bg-cyan-500/15 text-white shadow-sm'
                      : 'border-white/10 bg-[#0d121d] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {d.isToday ? (
                    <span className="mb-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-300">
                      Today
                    </span>
                  ) : (
                    <span className="mb-1 text-[11px] font-medium text-slate-400">
                      {d.shortDay}
                    </span>
                  )}
                  <span className="font-mono text-lg font-bold leading-none tabular-nums">
                    {d.dateNumber}
                  </span>
                  <span className="mt-1 text-[11px] font-medium text-slate-400">
                    {d.monthShort}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 8-Movie Catalog Cards + 4 Live Showtime Slots */}
        <section aria-label="Now showing movies" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold tracking-wider text-slate-400">
              Now Showing · {movies.length} Features Running Across All {showDates.length} Days
            </h2>
            <span className="text-xs text-slate-500">
              Showing availability for {activeDateOption?.label}
            </span>
          </div>

          <div className="grid gap-4">
            {movies.map((movie) => {
              const isSelected = movie.id === selectedMovie.id;
              const isSaved = watchlistMovieIds.includes(movie.id);
              const revSummary = calculateReviewSummary(reviewsByMovie[movie.id] ?? []);
              return (
                <div
                  key={movie.id}
                  data-movie-id={movie.id}
                  className={`rounded-xl border p-4 sm:p-5 transition-colors ${
                    isSelected
                      ? 'border-cyan-400/50 bg-[#0f1726]'
                      : 'border-white/10 bg-[#0d121d] hover:border-white/20'
                  }`}
                >
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <MoviePosterCard
                        movie={movie}
                        onClick={() => onSelectMovie(movie.id)}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-lg font-semibold text-white">
                            {movie.subtitle}
                          </h3>
                          <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                            {movie.rating}
                          </span>
                          {revSummary.count > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                              <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                              {revSummary.averageRating} ({revSummary.count})
                            </span>
                          )}
                          {movie.isPartnerProgrammed && (
                            <span className="rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                              Partner Premiere
                            </span>
                          )}
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              Active Feature
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-xs text-slate-400">
                          <span className="text-slate-200">{movie.origin}</span> · {movie.releaseDate} ·{' '}
                          {movie.format} · {movie.genre} · {movie.runtime} · {movie.languages.join(', ')}
                        </p>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-300">
                          {movie.synopsis}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`watch-trailer-btn-${movie.id}`}
                            onClick={() => onWatchTrailerIn3D(movie)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-[11px] font-semibold text-rose-100 transition-colors hover:bg-rose-500/35"
                          >
                            <PlayCircle className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                            <span>Watch Trailer</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`book-tickets-btn-${movie.id}`}
                            onClick={() => {
                              onSelectMovie(movie.id);
                              onContinueToSeats();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                          >
                            <span>Book Tickets</span>
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-testid={`trailer-btn-${movie.id}`}
                            onClick={() => onOpenTrailer(movie)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition-colors hover:border-cyan-400/45 hover:bg-cyan-500/15"
                          >
                            <Star className="h-3 w-3 text-amber-300" aria-hidden="true" />
                            <span>Details &amp; Reviews</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`watchlist-btn-${movie.id}`}
                            aria-pressed={isSaved}
                            onClick={() => onToggleWatchlist(movie.id)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              isSaved
                                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                                : 'border-white/12 bg-white/[0.03] text-slate-300 hover:border-amber-400/40 hover:text-amber-200'
                            }`}
                          >
                            {isSaved ? (
                              <BookmarkCheck className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                            ) : (
                              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{isSaved ? 'Watchlisted' : 'Remind Me'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center shrink-0">
                      {SHOWTIMES.map((time) => {
                        const openCount = openSeatsMap[`${movie.id}::${time}`] ?? 0;
                        const activeSlot = isSelected && selectedShowtime === time;
                        const isFillingFast = openCount < 105;
                        const pastShow = isShowtimeInPast(selectedDateId, time);

                        return (
                          <button
                            key={time}
                            type="button"
                            disabled={pastShow}
                            data-testid={`showtime-${movie.id}-${time.replace(/\s+/g, '')}`}
                            onClick={() => {
                              if (pastShow) return;
                              onSelectMovie(movie.id);
                              onSelectShowtime(time);
                            }}
                            className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                              pastShow
                                ? 'cursor-not-allowed border-white/8 bg-[#090d16]/60 text-slate-500 opacity-65'
                                : activeSlot
                                  ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                                  : 'border-white/12 bg-[#090d16] text-slate-200 hover:border-cyan-400/50 hover:bg-[#121929]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              <span>{time}</span>
                            </div>
                            <div
                              className={`mt-1 flex items-center gap-1.5 text-[11px] tabular-nums ${
                                pastShow
                                  ? 'text-rose-300/80'
                                  : activeSlot
                                    ? 'text-slate-900 font-semibold'
                                    : 'text-slate-400'
                              }`}
                            >
                              {pastShow ? (
                                <span>Show Ended</span>
                              ) : (
                                <>
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      activeSlot
                                        ? 'bg-slate-950'
                                        : isFillingFast
                                          ? 'bg-amber-400'
                                          : 'bg-emerald-400'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span>{openCount} open</span>
                                </>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
