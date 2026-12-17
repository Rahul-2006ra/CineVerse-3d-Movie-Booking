import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  MOVIES,
  SHOWTIMES,
  VENUES,
  generateRollingShowDates,
  getLocalDateKey,
  type BookingStepId,
  type ShowDateOption,
  type ShowtimeOption,
} from './data/movies';
import {
  SeatConflictError,
  loadInitialBookingState,
  refreshShowtimeFromCloud,
  resetDemoSeatsPersistence,
  submitBookingTransaction,
} from './lib/bookingApi';
import {
  signInWithGoogleCloud,
  signOutFromCloud,
  subscribeToFirebaseAuth,
} from './lib/firebase';
import type { ReclineMode, ScreenDisplayMode } from './utils/cameraPresets';
import {
  calculateBookingSummary,
  generateSeats,
  getShowtimeKey,
  toggleSeatSelection,
  type ConfirmedTicket,
  type GuestDetails,
  type SeatData,
} from './utils/seating';
import { HeaderBar } from './components/HeaderBar';
import { AuditoriumCanvas } from './components/three/AuditoriumCanvas';
import { BookingDrawer } from './components/BookingDrawer';
import { TimeSelectionView } from './components/TimeSelectionView';
import { SeatViewOverlay } from './components/SeatViewOverlay';
import { PreviewCheckoutView } from './components/PreviewCheckoutView';
import { TicketPassView } from './components/TicketPassView';
import { MyBookingsModal } from './components/MyBookingsModal';

export default function App() {
  const [showDates, setShowDates] = useState<ShowDateOption[]>(() =>
    generateRollingShowDates(new Date()),
  );
  const [selectedVenueId, setSelectedVenueId] = useState<string>(VENUES[1].id); // PVR Luxe Lounge
  const [selectedMovieId, setSelectedMovieId] = useState<string>(MOVIES[0].id);
  const [selectedDateId, setSelectedDateId] = useState<string>(() => showDates[0].id);
  const [selectedShowtime, setSelectedShowtime] = useState<ShowtimeOption>(SHOWTIMES[2]); // 06:30 PM
  const [activeStep, setActiveStep] = useState<BookingStepId>('seat'); // Default active step: 2. Seat

  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);
  const [limitWarning, setLimitWarning] = useState(false);
  const [povSeatId, setPovSeatId] = useState<string>('G9');
  const [reclineMode, setReclineMode] = useState<ReclineMode>('lounge');
  const [screenMode, setScreenMode] = useState<ScreenDisplayMode>('motion');
  const [povVersion, setPovVersion] = useState(0);

  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({});
  const [bookedExtraByShowtime, setBookedExtraByShowtime] = useState<Record<string, string[]>>({});
  const [bookingsHistory, setBookingsHistory] = useState<ConfirmedTicket[]>([]);
  const [confirmedTicket, setConfirmedTicket] = useState<ConfirmedTicket | null>(null);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isMyBookingsOpen, setIsMyBookingsOpen] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);

  // Subscribe to Firebase Auth for optional Google Cloud Sync
  useEffect(() => {
    const unsubscribe = subscribeToFirebaseAuth((user) => {
      setCloudUser(user);
    });
    return unsubscribe;
  }, []);

  // Load persisted booked seats & booking records from backend API (with local fallback)
  useEffect(() => {
    let active = true;
    loadInitialBookingState().then((state) => {
      if (!active) return;
      setBookedExtraByShowtime(state.bookedByShowtime);
      setBookingsHistory(state.bookings);
      if (state.bookings.length > 0 && !confirmedTicket) {
        setConfirmedTicket(state.bookings[0]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Automatically shift the rolling 15-day window forward when the local calendar day changes
  useEffect(() => {
    const syncRollingDates = () => {
      const todayKey = getLocalDateKey(new Date());
      setShowDates((prev) => {
        if (prev[0]?.id === todayKey) return prev;
        const next = generateRollingShowDates(new Date());
        setSelectedDateId((curr) =>
          next.some((d) => d.id === curr) ? curr : next[0].id,
        );
        return next;
      });
    };

    const intervalId = window.setInterval(syncRollingDates, 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncRollingDates();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const selectedVenue = useMemo(
    () => VENUES.find((v) => v.id === selectedVenueId) ?? VENUES[0],
    [selectedVenueId],
  );
  const selectedMovie = useMemo(
    () => MOVIES.find((m) => m.id === selectedMovieId) ?? MOVIES[0],
    [selectedMovieId],
  );
  const selectedDate = useMemo(
    () => showDates.find((d) => d.id === selectedDateId) ?? showDates[0],
    [showDates, selectedDateId],
  );

  const showtimeKey = getShowtimeKey(
    selectedVenueId,
    selectedMovieId,
    selectedDateId,
    selectedShowtime,
  );

  // Sync any cloud-booked seats for the active showtime when switching slots
  useEffect(() => {
    let active = true;
    refreshShowtimeFromCloud(showtimeKey).then((cloudSeatIds) => {
      if (!active || cloudSeatIds.length === 0) return;
      setBookedExtraByShowtime((prev) => {
        const existing = prev[showtimeKey] ?? [];
        const merged = Array.from(new Set([...existing, ...cloudSeatIds]));
        if (merged.length === existing.length) return prev;
        return { ...prev, [showtimeKey]: merged };
      });
    });
    return () => {
      active = false;
    };
  }, [showtimeKey]);

  const extraBookedSet = useMemo(
    () => new Set(bookedExtraByShowtime[showtimeKey] ?? []),
    [bookedExtraByShowtime, showtimeKey],
  );

  const seats = useMemo(
    () =>
      generateSeats(
        selectedVenueId,
        selectedMovieId,
        selectedDateId,
        selectedShowtime,
        extraBookedSet,
      ),
    [selectedVenueId, selectedMovieId, selectedDateId, selectedShowtime, extraBookedSet],
  );

  const selectedSeats = useMemo(() => {
    const set = new Set(selectedSeatIds);
    return seats.filter((s) => set.has(s.id) && !s.isBooked);
  }, [seats, selectedSeatIds]);

  const drawerSummary = useMemo(
    () => calculateBookingSummary(selectedSeats),
    [selectedSeats],
  );

  const checkoutSummary = useMemo(
    () => calculateBookingSummary(selectedSeats, addonQuantities),
    [selectedSeats, addonQuantities],
  );

  const samplePovSeats = useMemo(() => {
    const ids = ['B9', 'G9', 'L10'];
    return ids
      .map((id) => seats.find((s) => s.id === id))
      .filter((s): s is SeatData => Boolean(s));
  }, [seats]);

  const activePovSeat = useMemo(() => {
    if (selectedSeats.length > 0) {
      return selectedSeats.find((s) => s.id === povSeatId) ?? selectedSeats[0];
    }
    return (
      samplePovSeats.find((s) => s.id === povSeatId) ??
      samplePovSeats[1] ??
      seats[0]
    );
  }, [selectedSeats, samplePovSeats, povSeatId, seats]);

  const handleToggleSeat = useCallback((seat: SeatData) => {
    setBookingError(null);
    setSelectedSeatIds((prev) => {
      const { nextSelectedIds, limitReached } = toggleSeatSelection(prev, seat);
      setLimitWarning(limitReached);
      return nextSelectedIds;
    });
  }, []);

  const handleChangeAddonQty = useCallback((addonId: string, delta: number) => {
    setAddonQuantities((prev) => {
      const nextQty = Math.max(0, Math.min(10, (prev[addonId] ?? 0) + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[addonId];
        return copy;
      }
      return { ...prev, [addonId]: nextQty };
    });
  }, []);

  // Switching venue updates all seat tiers & ₹ prices instantaneously while keeping valid selected seats
  const handleSelectVenue = (venueId: string) => {
    if (venueId === selectedVenueId) return;
    setSelectedVenueId(venueId);
    setBookingError(null);
    const nextKey = getShowtimeKey(venueId, selectedMovieId, selectedDateId, selectedShowtime);
    const nextExtra = new Set(bookedExtraByShowtime[nextKey] ?? []);
    if (nextExtra.size > 0) {
      setSelectedSeatIds((prev) => prev.filter((id) => !nextExtra.has(id)));
    }
  };

  const handleSelectMovie = (movieId: string) => {
    if (movieId === selectedMovieId) return;
    setSelectedMovieId(movieId);
    setSelectedSeatIds([]);
    setLimitWarning(false);
    setBookingError(null);
  };

  const handleSelectDate = (dateId: string) => {
    if (dateId === selectedDateId) return;
    setSelectedDateId(dateId);
    setSelectedSeatIds([]);
    setLimitWarning(false);
    setBookingError(null);
  };

  const handleSelectShowtime = (showtime: ShowtimeOption) => {
    if (showtime === selectedShowtime) return;
    setSelectedShowtime(showtime);
    setSelectedSeatIds([]);
    setLimitWarning(false);
    setBookingError(null);
  };

  const openSeatPovForSeat = useCallback((seat: SeatData) => {
    setPovSeatId(seat.id);
    setReclineMode(seat.tier === 'recliner' ? 'lounge' : 'upright');
    setPovVersion((v) => v + 1);
    setActiveStep('view');
  }, []);

  const handleContinueToSeatView = () => {
    const targetSeat =
      selectedSeats.length > 0
        ? selectedSeats[selectedSeats.length - 1]
        : samplePovSeats[1] ?? seats[0];
    if (targetSeat) {
      openSeatPovForSeat(targetSeat);
    } else {
      setActiveStep('view');
    }
  };

  const handleSelectStep = (step: BookingStepId) => {
    if (step === 'view') {
      handleContinueToSeatView();
      return;
    }
    setActiveStep(step);
  };

  const handleConfirmBooking = async (
    guest: GuestDetails,
    paymentMethod: string,
    paymentDetailsLabel: string,
  ) => {
    if (selectedSeats.length === 0) return;

    setIsSubmittingBooking(true);
    setBookingError(null);

    try {
      const result = await submitBookingTransaction(
        {
          venueId: selectedVenueId,
          venueName: selectedVenue.name,
          hallName: selectedVenue.hallName,
          movieId: selectedMovieId,
          movieTitle: selectedMovie.title,
          dateId: selectedDateId,
          dateLabel: selectedDate.label,
          showtime: selectedShowtime,
          seatIds: selectedSeats.map((s) => s.id),
          reclineMode,
          addonQuantities,
          guest,
          paymentMethod,
          paymentDetailsLabel,
        },
        bookedExtraByShowtime,
        cloudUser,
      );

      setBookedExtraByShowtime(result.bookedByShowtime);
      setBookingsHistory(result.bookings);
      setConfirmedTicket(result.ticket);
      setSelectedSeatIds([]);
      setAddonQuantities({});
      setLimitWarning(false);
      setActiveStep('ticket');
    } catch (err) {
      if (err instanceof SeatConflictError) {
        setBookingError(err.message);
        const latest = await loadInitialBookingState();
        setBookedExtraByShowtime(latest.bookedByShowtime);
        setSelectedSeatIds((prev) =>
          prev.filter((id) => !err.conflictedSeats.includes(id)),
        );
      } else {
        setBookingError(
          err instanceof Error ? err.message : 'Unable to confirm booking right now.',
        );
      }
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleResetDemoSeats = async () => {
    const emptyState = await resetDemoSeatsPersistence();
    setBookedExtraByShowtime(emptyState.bookedByShowtime);
    setBookingsHistory(emptyState.bookings);
    setConfirmedTicket(null);
    setSelectedSeatIds([]);
    setAddonQuantities({});
    setLimitWarning(false);
    setBookingError(null);
  };

  const handleToggleCloudSignIn = async () => {
    try {
      if (cloudUser) {
        await signOutFromCloud();
      } else {
        await signInWithGoogleCloud();
      }
    } catch {
      // Ignore user-cancelled sign-in popup
    }
  };

  const handleBookAnother = () => {
    setSelectedSeatIds([]);
    setAddonQuantities({});
    setLimitWarning(false);
    setBookingError(null);
    setActiveStep('seat');
  };

  useEffect(() => {
    document.body.dataset.step = activeStep;
  }, [activeStep]);

  const show3DScene = activeStep === 'seat' || activeStep === 'view';

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#080b12] text-slate-100 lg:h-screen lg:overflow-hidden">
      <HeaderBar
        selectedVenue={selectedVenue}
        selectedMovie={selectedMovie}
        showDates={showDates}
        selectedDateId={selectedDateId}
        selectedShowtime={selectedShowtime}
        activeStep={activeStep}
        hasConfirmedTicket={Boolean(confirmedTicket)}
        bookingsCount={bookingsHistory.length}
        cloudUserEmail={cloudUser?.email ?? null}
        onSelectVenue={handleSelectVenue}
        onSelectMovie={handleSelectMovie}
        onSelectDate={handleSelectDate}
        onSelectShowtime={handleSelectShowtime}
        onSelectStep={handleSelectStep}
        onOpenMyBookings={() => setIsMyBookingsOpen(true)}
        onToggleCloudSignIn={handleToggleCloudSignIn}
      />

      {activeStep === 'time' && (
        <TimeSelectionView
          selectedVenue={selectedVenue}
          selectedMovie={selectedMovie}
          showDates={showDates}
          selectedDateId={selectedDateId}
          selectedShowtime={selectedShowtime}
          bookedExtraByShowtime={bookedExtraByShowtime}
          onSelectVenue={handleSelectVenue}
          onSelectMovie={handleSelectMovie}
          onSelectDate={handleSelectDate}
          onSelectShowtime={handleSelectShowtime}
          onContinueToSeats={() => setActiveStep('seat')}
        />
      )}

      {show3DScene && (
        <main className="relative flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
          <div className="flex flex-col lg:relative lg:h-full lg:w-[70%] lg:flex-1">
            <div className="relative h-[320px] sm:h-[400px] lg:h-full lg:w-full">
              <AuditoriumCanvas
                movie={selectedMovie}
                seats={seats}
                selectedIds={selectedSeatIds}
                focusedSeatId={
                  selectedSeats.length > 0 ? selectedSeats[selectedSeats.length - 1].id : null
                }
                hoveredSeatId={hoveredSeatId}
                onToggleSeat={handleToggleSeat}
                onHoverSeatIdChange={setHoveredSeatId}
                onOpenSeatPov={openSeatPovForSeat}
                isSeatViewStep={activeStep === 'view'}
                povSeat={activeStep === 'view' ? activePovSeat : null}
                reclineMode={reclineMode}
                screenMode={screenMode}
                povVersion={povVersion}
                onSelectScreenMode={setScreenMode}
                onRecenterSeatView={() => setPovVersion((v) => v + 1)}
              />
            </div>

            {activeStep === 'view' && (
              <SeatViewOverlay
                selectedSeats={selectedSeats}
                sampleSeats={samplePovSeats}
                activePovSeat={activePovSeat}
                isActivePovSelected={selectedSeatIds.includes(activePovSeat.id)}
                reclineMode={reclineMode}
                onSelectPovSeat={(id) => {
                  setPovSeatId(id);
                  setPovVersion((v) => v + 1);
                }}
                onSelectReclineMode={setReclineMode}
                onToggleSeat={handleToggleSeat}
                onBackToSeatMap={() => setActiveStep('seat')}
                onContinueToPreview={() => setActiveStep('preview')}
              />
            )}
          </div>

          <div className="w-full shrink-0 lg:h-full lg:w-[30%] lg:min-w-[360px] lg:max-w-[440px]">
            <BookingDrawer
              venue={selectedVenue}
              seats={seats}
              selectedIds={selectedSeatIds}
              hoveredSeatId={hoveredSeatId}
              summary={drawerSummary}
              limitWarning={limitWarning}
              isSeatViewStep={activeStep === 'view'}
              activePovSeatId={activeStep === 'view' ? activePovSeat.id : null}
              onToggleSeat={handleToggleSeat}
              onHoverSeatIdChange={setHoveredSeatId}
              onClearSeats={() => {
                setSelectedSeatIds([]);
                setLimitWarning(false);
              }}
              onOpenSeatPov={openSeatPovForSeat}
              onContinueToSeatView={handleContinueToSeatView}
              onContinueToPreview={() => setActiveStep('preview')}
            />
          </div>
        </main>
      )}

      {activeStep === 'preview' && (
        <PreviewCheckoutView
          venue={selectedVenue}
          movie={selectedMovie}
          dateLabel={selectedDate.label}
          showtime={selectedShowtime}
          selectedSeats={selectedSeats}
          reclineMode={reclineMode}
          addonQuantities={addonQuantities}
          summary={checkoutSummary}
          isSubmitting={isSubmittingBooking}
          bookingError={bookingError}
          onChangeAddonQty={handleChangeAddonQty}
          onRemoveSeat={handleToggleSeat}
          onPreviewSeatView={handleContinueToSeatView}
          onBackToSeats={() => setActiveStep('seat')}
          onConfirmBooking={handleConfirmBooking}
        />
      )}

      {activeStep === 'ticket' && (
        <TicketPassView
          ticket={confirmedTicket}
          onGoToPreview={() => setActiveStep('preview')}
          onBackTo3DHall={() => setActiveStep('seat')}
          onBookAnother={handleBookAnother}
        />
      )}

      {/* Discreet Utility Footer */}
      <footer className="flex flex-none items-center justify-between border-t border-white/[0.06] bg-[#070a12] px-4 py-1.5 text-[11px] text-slate-500 print:hidden">
        <span>CineVerse 3D · Indian Multiplex Booking</span>
        <button
          type="button"
          onClick={handleResetDemoSeats}
          className="text-slate-400 underline decoration-slate-600 underline-offset-2 transition-colors hover:text-rose-300"
        >
          Reset Demo Seats
        </button>
      </footer>

      <MyBookingsModal
        isOpen={isMyBookingsOpen}
        bookings={bookingsHistory}
        cloudUserEmail={cloudUser?.email ?? null}
        onClose={() => setIsMyBookingsOpen(false)}
        onOpenTicket={(ticket) => {
          setConfirmedTicket(ticket);
          setActiveStep('ticket');
        }}
        onResetDemoSeats={handleResetDemoSeats}
      />
    </div>
  );
}
