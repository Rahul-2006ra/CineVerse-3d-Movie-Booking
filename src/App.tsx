import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  isBookingVerificationPathname,
  parseBookingCodeFromPathname,
} from './config/appConfig';
import {
  MOVIES,
  SHOWTIMES,
  VENUES,
  generateRollingShowDates,
  getFirstAvailableShowtime,
  getLocalDateKey,
  type BookingStepId,
  type MovieOption,
  type ShowDateOption,
  type ShowtimeOption,
} from './data/movies';
import {
  SeatConflictError,
  acquireSeatHold,
  askAiConcierge,
  cancelBookingAndRefund,
  claimTicketTransfer,
  loadInitialBookingState,
  manageTicketTransfer,
  preparePaymentOrder,
  publishProgrammedMovie,
  refreshShowtimeFromCloud,
  releaseSeatHold,
  resetDemoSeatsPersistence,
  scanTicketAtGate,
  submitMovieReview,
  syncUserBookingsFromCloud,
  toggleMovieWatchlist,
  verifyAndCommitPayment,
  type PaymentOrderResponse,
  type SeatHoldSession,
} from './lib/bookingApi';
import type { ConciergeRecommendation } from './utils/concierge';
import type {
  CustomMovieInput,
  GateScanResult,
  MovieReview,
  WalletTransaction,
} from './utils/operations';
import {
  signInWithGoogleCloud,
  signOutFromCloud,
  subscribeToFirebaseAuth,
} from './lib/firebase';
import {
  findBestAvailableSeats,
  type ReclineMode,
  type ScreenDisplayMode,
} from './utils/cameraPresets';
import {
  calculateBookingSummary,
  evaluatePromoCode,
  generateSeats,
  getShowtimeKey,
  resolveAddonSelections,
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
import { TrailerModal } from './components/TrailerModal';
import { BoxOfficeView } from './components/BoxOfficeView';
import { AdminResetModal } from './components/AdminResetModal';
import { CancelRefundModal } from './components/CancelRefundModal';
import { TransferTicketModal } from './components/TransferTicketModal';
import { ConciergeDrawer } from './components/ConciergeDrawer';
import { BookingVerificationView } from './components/BookingVerificationView';
import { OnboardingGuide } from './components/OnboardingGuide';
import {
  ONBOARDING_SEEN_KEY,
  clampOnboardingStep,
  getBrowserStorage,
  safeWriteStorageFlag,
  shouldAutoOpenOnboarding,
} from './utils/onboarding';

interface VerificationRouteState {
  active: boolean;
  bookingCode: string | null;
  rawSegment: string;
}

function readVerificationRouteFromWindow(): VerificationRouteState {
  if (typeof window === 'undefined') {
    return { active: false, bookingCode: null, rawSegment: '' };
  }
  const pathname = window.location.pathname;
  const bookingCode = parseBookingCodeFromPathname(pathname);
  if (bookingCode) {
    return { active: true, bookingCode, rawSegment: bookingCode };
  }
  if (isBookingVerificationPathname(pathname)) {
    const rawSegment = pathname.replace(/^\/bookings\//i, '').replace(/\/+$/, '');
    return { active: true, bookingCode: null, rawSegment };
  }
  return { active: false, bookingCode: null, rawSegment: '' };
}

export default function App() {
  const [showDates, setShowDates] = useState<ShowDateOption[]>(() =>
    generateRollingShowDates(new Date()),
  );
  const initialSchedule = useMemo(() => {
    const today = showDates[0];
    const openToday = today ? getFirstAvailableShowtime(today.id) : null;
    if (openToday && today) {
      return { dateId: today.id, showtime: openToday };
    }
    const tomorrow = showDates[1] ?? showDates[0];
    return { dateId: tomorrow.id, showtime: SHOWTIMES[0] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedCityId, setSelectedCityId] = useState<string>('bengaluru');
  const [selectedVenueId, setSelectedVenueId] = useState<string>('pvr-luxe'); // PVR Luxe Lounge (Bengaluru)
  const [selectedMovieId, setSelectedMovieId] = useState<string>(MOVIES[0].id);
  const [selectedDateId, setSelectedDateId] = useState<string>(initialSchedule.dateId);
  const [selectedShowtime, setSelectedShowtime] = useState<ShowtimeOption>(
    initialSchedule.showtime,
  );
  const [activeStep, setActiveStep] = useState<BookingStepId>('seat'); // Default active step: 2. Seat

  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);
  const [limitWarning, setLimitWarning] = useState(false);
  const [povSeatId, setPovSeatId] = useState<string>('G9');
  const [reclineMode, setReclineMode] = useState<ReclineMode>('lounge');
  const [screenMode, setScreenMode] = useState<ScreenDisplayMode>('motion');
  const [povVersion, setPovVersion] = useState(0);
  const [trailerFocusVersion, setTrailerFocusVersion] = useState(0);

  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({});
  const [promoCode, setPromoCode] = useState<string>('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [refundShieldEnabled, setRefundShieldEnabled] = useState<boolean>(false);
  const [seatHold, setSeatHold] = useState<SeatHoldSession | null>(null);
  const [holdRemainingSeconds, setHoldRemainingSeconds] = useState<number | null>(null);

  const [bookedExtraByShowtime, setBookedExtraByShowtime] = useState<Record<string, string[]>>({});
  const [bookingsHistory, setBookingsHistory] = useState<ConfirmedTicket[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [customMovies, setCustomMovies] = useState<MovieOption[]>([]);
  const [reviewsByMovie, setReviewsByMovie] = useState<Record<string, MovieReview[]>>({});
  const [watchlistMovieIds, setWatchlistMovieIds] = useState<string[]>([]);
  const [confirmedTicket, setConfirmedTicket] = useState<ConfirmedTicket | null>(null);
  const [cancelTargetTicket, setCancelTargetTicket] = useState<ConfirmedTicket | null>(null);
  const [transferTargetTicket, setTransferTargetTicket] = useState<ConfirmedTicket | null>(null);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isMyBookingsOpen, setIsMyBookingsOpen] = useState(false);
  const [isBoxOfficeOpen, setIsBoxOfficeOpen] = useState(false);
  const [isAdminResetOpen, setIsAdminResetOpen] = useState(false);
  const [isConciergeOpen, setIsConciergeOpen] = useState(false);
  const [trailerMovie, setTrailerMovie] = useState<MovieOption | null>(null);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [paymentMode, setPaymentMode] = useState<'live' | 'sandbox'>('sandbox');
  const [paymentProviderLabel, setPaymentProviderLabel] = useState<string>(
    'Simulated Demo Payment · No Actual Money Charged',
  );
  const [verificationRoute, setVerificationRoute] = useState<VerificationRouteState>(() =>
    readVerificationRouteFromWindow(),
  );
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() =>
    shouldAutoOpenOnboarding(readVerificationRouteFromWindow().active, getBrowserStorage()),
  );
  const [onboardingStep, setOnboardingStep] = useState(0);

  const allMovies = useMemo(() => [...customMovies, ...MOVIES], [customMovies]);

  useEffect(() => {
    const handlePopState = () => {
      setVerificationRoute(readVerificationRouteFromWindow());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleOpenVerificationPage = useCallback((bookingCode: string) => {
    const normalized = bookingCode.trim().toUpperCase();
    const nextPath = `/bookings/${encodeURIComponent(normalized)}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setVerificationRoute({ active: true, bookingCode: normalized, rawSegment: normalized });
  }, []);

  const handleCloseVerificationPage = useCallback(() => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setVerificationRoute({ active: false, bookingCode: null, rawSegment: '' });
  }, []);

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
      setWalletBalance(state.walletBalance);
      setWalletTransactions(state.walletTransactions);
      setCustomMovies(state.customMovies);
      if (state.reviewsByMovie) setReviewsByMovie(state.reviewsByMovie);
      if (state.watchlistMovieIds) setWatchlistMovieIds(state.watchlistMovieIds);
      if (state.bookings.length > 0) {
        setConfirmedTicket((prev) => prev ?? state.bookings[0]);
      }
      if (state.paymentMode) setPaymentMode(state.paymentMode);
      if (state.paymentProviderLabel) setPaymentProviderLabel(state.paymentProviderLabel);
    });
    return () => {
      active = false;
    };
  }, []);

  // Rehydrate user passes from Cloud Firestore when signed in with a verified Google account
  useEffect(() => {
    if (!cloudUser || !cloudUser.emailVerified) return;
    let active = true;
    syncUserBookingsFromCloud(cloudUser.uid, {
      bookedByShowtime: bookedExtraByShowtime,
      bookings: bookingsHistory,
      walletBalance,
      walletTransactions,
      customMovies,
    })
      .then((cloudState) => {
        if (!active || cloudState.bookings.length === 0) return;
        setBookedExtraByShowtime((prev) => {
          const next = { ...prev };
          for (const [k, ids] of Object.entries(cloudState.bookedByShowtime)) {
            next[k] = Array.from(new Set([...(next[k] ?? []), ...ids]));
          }
          return next;
        });
        setBookingsHistory((prev) => {
          const byCode = new Map(prev.map((t) => [t.bookingCode, t]));
          for (const cloudTicket of cloudState.bookings) {
            const existing = byCode.get(cloudTicket.bookingCode);
            if (!existing) {
              byCode.set(cloudTicket.bookingCode, cloudTicket);
            } else if (!existing.syncedToCloud) {
              byCode.set(cloudTicket.bookingCode, { ...existing, syncedToCloud: true });
            }
          }
          return Array.from(byCode.values()).sort(
            (a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime(),
          );
        });
        setConfirmedTicket((prev) => prev ?? cloudState.bookings[0]);
      })
      .catch(() => {
        // Keep local/server bookings if cloud query is temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, [cloudUser?.uid, cloudUser?.emailVerified]);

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
    () => allMovies.find((m) => m.id === selectedMovieId) ?? allMovies[0],
    [allMovies, selectedMovieId],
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
    () =>
      calculateBookingSummary(selectedSeats, addonQuantities, promoCode, refundShieldEnabled),
    [selectedSeats, addonQuantities, promoCode, refundShieldEnabled],
  );

  // Manage automatic 7-minute seat hold lock when entering Checkout (Step 4)
  useEffect(() => {
    if (activeStep !== 'preview' || selectedSeats.length === 0) return;

    const currentSeatIdsKey = selectedSeats.map((s) => s.id).sort().join(',');
    const holdMatches =
      seatHold &&
      seatHold.showtimeKey === showtimeKey &&
      [...seatHold.seatIds].sort().join(',') === currentSeatIdsKey &&
      seatHold.expiresAt > Date.now();

    if (holdMatches) return;

    let cancelled = false;
    acquireSeatHold({
      venueId: selectedVenueId,
      movieId: selectedMovieId,
      dateId: selectedDateId,
      showtime: selectedShowtime,
      seatIds: selectedSeats.map((s) => s.id),
      holdId: seatHold?.holdId ?? null,
    })
      .then((session) => {
        if (!cancelled) {
          setSeatHold(session);
          setHoldRemainingSeconds(Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000)));
        }
      })
      .catch((err) => {
        if (!cancelled && err instanceof SeatConflictError) {
          setBookingError(err.message);
          setSelectedSeatIds((prev) =>
            prev.filter((id) => !err.conflictedSeats.includes(id)),
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeStep,
    selectedVenueId,
    selectedMovieId,
    selectedDateId,
    selectedShowtime,
    showtimeKey,
    selectedSeats,
    seatHold,
  ]);

  // Countdown tick for active 7-minute seat hold; auto-releases on expiry
  useEffect(() => {
    if (!seatHold) {
      setHoldRemainingSeconds(null);
      return;
    }

    const updateTimer = () => {
      const remaining = Math.ceil((seatHold.expiresAt - Date.now()) / 1000);
      if (remaining <= 0) {
        const expiredHoldId = seatHold.holdId;
        setSeatHold(null);
        setHoldRemainingSeconds(null);
        releaseSeatHold(expiredHoldId);
        if (activeStep === 'preview') {
          setBookingError(
            'Your 7-minute seat hold expired and seats were released. Please reselect to continue.',
          );
          setSelectedSeatIds([]);
          setActiveStep('seat');
        }
      } else {
        setHoldRemainingSeconds(remaining);
      }
    };

    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [seatHold, activeStep]);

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

  const clearActiveHold = useCallback(() => {
    if (seatHold) {
      releaseSeatHold(seatHold.holdId);
      setSeatHold(null);
      setHoldRemainingSeconds(null);
    }
  }, [seatHold]);

  const handleApplyPromoCode = useCallback(
    (rawCode: string) => {
      const trimmed = rawCode.trim().toUpperCase();
      if (!trimmed) {
        setPromoCode('');
        setPromoError(null);
        return;
      }
      const ticketSubtotal = selectedSeats.reduce((sum, s) => sum + s.price, 0);
      const addonsSubtotal = resolveAddonSelections(addonQuantities).reduce(
        (sum, a) => sum + a.lineTotal,
        0,
      );
      const check = evaluatePromoCode(trimmed, ticketSubtotal, addonsSubtotal);
      if (check.error) {
        setPromoCode('');
        setPromoError(check.error);
      } else {
        setPromoCode(check.code ?? '');
        setPromoError(null);
      }
    },
    [selectedSeats, addonQuantities],
  );

  const handleRecommendBestSeats = useCallback(
    (groupSize: 2 | 3 | 4) => {
      const best = findBestAvailableSeats(seats, groupSize);
      if (best.length === 0) {
        setBookingError(`No ${groupSize} contiguous seats remain open in this showtime.`);
        return;
      }
      setBookingError(null);
      setLimitWarning(false);
      setSelectedSeatIds(best.map((s) => s.id));
      setPovSeatId(best[Math.floor(best.length / 2)].id);
    },
    [seats],
  );

  const handleSelectCity = (cityId: string) => {
    if (cityId === selectedCityId) return;
    setSelectedCityId(cityId);
    const cityVenues = VENUES.filter((v) => v.cityId === cityId);
    const preferred =
      cityVenues.find((v) => v.tierBadge === 'Premium Recliner') ?? cityVenues[0];
    if (preferred) {
      handleSelectVenue(preferred.id);
    }
  };

  // Switching venue updates all seat tiers & ₹ prices instantaneously while keeping valid selected seats
  const handleSelectVenue = (venueId: string) => {
    if (venueId === selectedVenueId) return;
    clearActiveHold();
    const matchedVenue = VENUES.find((v) => v.id === venueId);
    if (matchedVenue && matchedVenue.cityId !== selectedCityId) {
      setSelectedCityId(matchedVenue.cityId);
    }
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
    clearActiveHold();
    setSelectedMovieId(movieId);
    setSelectedSeatIds([]);
    setLimitWarning(false);
    setBookingError(null);
  };

  const handleWatchTrailerIn3D = useCallback(
    (movieId: string) => {
      setIsBoxOfficeOpen(false);
      if (movieId !== selectedMovieId) {
        clearActiveHold();
        setSelectedMovieId(movieId);
        setSelectedSeatIds([]);
        setLimitWarning(false);
        setBookingError(null);
      }
      setScreenMode('trailer');
      setTrailerFocusVersion((v) => v + 1);
      setActiveStep('seat');
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [selectedMovieId, clearActiveHold],
  );

  const handleExitTrailer = useCallback(() => {
    setScreenMode('motion');
  }, []);

  const handleSelectDate = (dateId: string) => {
    if (dateId === selectedDateId) return;
    clearActiveHold();
    setSelectedDateId(dateId);
    const firstAvailable = getFirstAvailableShowtime(dateId);
    if (dateId === showDates[0]?.id && firstAvailable) {
      const stillOpen = SHOWTIMES.find((s) => s === selectedShowtime);
      const firstOpenIndex = SHOWTIMES.indexOf(firstAvailable);
      if (stillOpen && SHOWTIMES.indexOf(stillOpen) < firstOpenIndex) {
        setSelectedShowtime(firstAvailable);
      }
    }
    setSelectedSeatIds([]);
    setLimitWarning(false);
    setBookingError(null);
  };

  const handleSelectShowtime = (showtime: ShowtimeOption) => {
    if (showtime === selectedShowtime) return;
    clearActiveHold();
    setSelectedShowtime(showtime);
    setSelectedSeatIds([]);
    setLimitWarning(false);
    setBookingError(null);
  };

  const openSeatPovForSeat = useCallback((seat: SeatData) => {
    setIsBoxOfficeOpen(false);
    setPovSeatId(seat.id);
    setReclineMode(seat.tier === 'recliner' ? 'lounge' : 'upright');
    setPovVersion((v) => v + 1);
    setActiveStep('view');
  }, []);

  const handleContinueToSeatView = () => {
    setIsBoxOfficeOpen(false);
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
    setIsBoxOfficeOpen(false);
    if (step === 'view') {
      handleContinueToSeatView();
      return;
    }
    setActiveStep(step);
  };

  const handleDismissOnboarding = useCallback(() => {
    safeWriteStorageFlag(getBrowserStorage(), ONBOARDING_SEEN_KEY, true);
    setIsOnboardingOpen(false);
  }, []);

  const handleOpenGuide = useCallback(() => {
    setIsBoxOfficeOpen(false);
    setActiveStep((prev) => (prev === 'view' ? 'view' : 'seat'));
    setOnboardingStep(0);
    setIsOnboardingOpen(true);
  }, []);

  const handleCreatePaymentOrder = async (
    guest: GuestDetails,
    paymentMethod: string,
    paymentDetailsLabel: string,
    walletOptions?: { useWallet: boolean; walletAmountRequested?: number },
  ): Promise<{ order: PaymentOrderResponse; cloudExtra: string[] } | null> => {
    if (selectedSeats.length === 0) return null;

    setIsSubmittingBooking(true);
    setBookingError(null);

    try {
      const prepared = await preparePaymentOrder({
        venueId: selectedVenueId,
        venueName: selectedVenue.name,
        cityName: selectedVenue.cityName,
        audiNumber: selectedVenue.audiNumber,
        hallName: selectedVenue.hallName,
        movieId: selectedMovieId,
        movieTitle: selectedMovie.title,
        dateId: selectedDateId,
        dateLabel: selectedDate.label,
        showtime: selectedShowtime,
        seatIds: selectedSeats.map((s) => s.id),
        reclineMode,
        addonQuantities,
        promoCode: checkoutSummary.promoCode || null,
        refundShieldEnabled,
        useWallet: walletOptions?.useWallet ?? false,
        walletAmountRequested: walletOptions?.walletAmountRequested,
        holdId: seatHold?.holdId ?? null,
        guest,
        paymentMethod,
        paymentDetailsLabel,
      });
      setPaymentMode(prepared.order.mode);
      setPaymentProviderLabel(prepared.order.displayName);
      return prepared;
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
          err instanceof Error ? err.message : 'Unable to create payment order right now.',
        );
      }
      return null;
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleVerifyPaymentOrder = async (
    order: PaymentOrderResponse,
    cloudExtra: string[],
    deferStepTransition = false,
  ): Promise<ConfirmedTicket | null> => {
    if (!order.sandboxPaymentId || !order.sandboxSignature) {
      setBookingError(
        `Complete authorization via ${order.displayName} before verifying your booking.`,
      );
      return null;
    }

    setIsSubmittingBooking(true);
    setBookingError(null);

    try {
      const result = await verifyAndCommitPayment({
        order,
        paymentId: order.sandboxPaymentId,
        signature: order.sandboxSignature,
        cloudExtra,
        firebaseUser: cloudUser,
        currentCustomMovies: customMovies,
      });

      setBookedExtraByShowtime(result.bookedByShowtime);
      setBookingsHistory(result.bookings);
      setWalletBalance(result.walletBalance);
      setWalletTransactions(result.walletTransactions);
      setConfirmedTicket(result.ticket);
      setSelectedSeatIds([]);
      setAddonQuantities({});
      setPromoCode('');
      setPromoError(null);
      setRefundShieldEnabled(false);
      setSeatHold(null);
      setHoldRemainingSeconds(null);
      setLimitWarning(false);
      if (!deferStepTransition) {
        setActiveStep('ticket');
      }
      return result.ticket;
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
          err instanceof Error ? err.message : 'Unable to verify payment right now.',
        );
      }
      return null;
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleConfirmCancelRefund = async (
    bookingCode: string,
    refundMethod: 'wallet' | 'original',
  ) => {
    const result = await cancelBookingAndRefund({
      bookingCode,
      refundMethod,
      firebaseUser: cloudUser,
      currentCustomMovies: customMovies,
    });
    setBookedExtraByShowtime(result.bookedByShowtime);
    setBookingsHistory(result.bookings);
    setWalletBalance(result.walletBalance);
    setWalletTransactions(result.walletTransactions);
    setConfirmedTicket((prev) =>
      prev?.bookingCode === result.ticket.bookingCode ? result.ticket : prev,
    );
  };

  const handleManageTransfer = async (bookingCode: string, action: 'create' | 'revoke') => {
    const result = await manageTicketTransfer({ bookingCode, action });
    setBookingsHistory(result.bookings);
    setConfirmedTicket((prev) =>
      prev?.bookingCode === result.ticket.bookingCode ? result.ticket : prev,
    );
    setTransferTargetTicket((prev) =>
      prev?.bookingCode === result.ticket.bookingCode ? result.ticket : prev,
    );
  };

  const handleClaimTransfer = async (transferCode: string, recipient: GuestDetails) => {
    const result = await claimTicketTransfer({ transferCode, recipient });
    setBookingsHistory(result.bookings);
    setConfirmedTicket((prev) =>
      prev?.bookingCode === result.ticket.bookingCode ? result.ticket : prev,
    );
    setTransferTargetTicket((prev) =>
      prev?.bookingCode === result.ticket.bookingCode ? result.ticket : prev,
    );
  };

  const handleGateScan = async (bookingCode: string): Promise<GateScanResult> => {
    const result = await scanTicketAtGate(bookingCode);
    setBookingsHistory(result.bookings);
    if (result.status === 'VALID_ENTRY' || result.status === 'ALREADY_SCANNED') {
      setConfirmedTicket((prev) =>
        prev?.bookingCode === result.ticket.bookingCode ? result.ticket : prev,
      );
    }
    return result;
  };

  const handlePublishMovie = async (input: CustomMovieInput): Promise<MovieOption> => {
    const result = await publishProgrammedMovie(input);
    setCustomMovies(result.customMovies);
    return result.movie;
  };

  const handleResetDemoSeats = async (confirmText: string = 'RESET', adminToken: string = '') => {
    const emptyState = await resetDemoSeatsPersistence(confirmText, adminToken);
    clearActiveHold();
    setBookedExtraByShowtime(emptyState.bookedByShowtime);
    setBookingsHistory(emptyState.bookings);
    setWalletBalance(0);
    setWalletTransactions([]);
    setCustomMovies([]);
    setReviewsByMovie({});
    setWatchlistMovieIds([]);
    setConfirmedTicket(null);
    setCancelTargetTicket(null);
    setTransferTargetTicket(null);
    setSelectedMovieId(MOVIES[0].id);
    setSelectedSeatIds([]);
    setAddonQuantities({});
    setPromoCode('');
    setPromoError(null);
    setRefundShieldEnabled(false);
    setLimitWarning(false);
    setBookingError(null);
  };

  const handleToggleWatchlist = useCallback(async (movieId: string) => {
    try {
      const result = await toggleMovieWatchlist(movieId);
      setWatchlistMovieIds(result.watchlistMovieIds);
    } catch {
      // Keep previous watchlist state if request fails
    }
  }, []);

  const handleSubmitReview = useCallback(
    async (params: {
      movieId: string;
      reviewerName: string;
      rating: number;
      comment: string;
      bookingCode?: string;
    }) => {
      const result = await submitMovieReview(params);
      setReviewsByMovie(result.reviewsByMovie);
    },
    [],
  );

  const handleApplyConciergeRecommendation = useCallback(
    (rec: ConciergeRecommendation) => {
      clearActiveHold();
      setIsBoxOfficeOpen(false);
      setSelectedCityId(rec.cityId);
      setSelectedVenueId(rec.venueId);
      setSelectedMovieId(rec.movieId);
      const validShowtime = SHOWTIMES.find((s) => s === rec.showtime) ?? SHOWTIMES[0];
      setSelectedShowtime(validShowtime);
      setSelectedSeatIds(rec.seatIds);
      const midSeat = rec.seatIds[Math.floor(rec.seatIds.length / 2)] ?? rec.seatIds[0];
      if (midSeat) setPovSeatId(midSeat);
      setAddonQuantities(rec.addonQuantities ?? {});
      setPromoCode(rec.promoCode ?? '');
      setPromoError(null);
      setLimitWarning(false);
      setBookingError(null);
      setActiveStep('seat');
    },
    [clearActiveHold],
  );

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
    clearActiveHold();
    setSelectedSeatIds([]);
    setAddonQuantities({});
    setPromoCode('');
    setPromoError(null);
    setRefundShieldEnabled(false);
    setLimitWarning(false);
    setBookingError(null);
    setIsBoxOfficeOpen(false);
    setActiveStep('seat');
  };

  useEffect(() => {
    document.body.dataset.step = activeStep;
  }, [activeStep]);

  if (verificationRoute.active) {
    return (
      <BookingVerificationView
        bookingCode={verificationRoute.bookingCode}
        rawPathSegment={verificationRoute.rawSegment}
        movies={allMovies}
        onBackToApp={handleCloseVerificationPage}
      />
    );
  }

  const show3DScene = !isBoxOfficeOpen && (activeStep === 'seat' || activeStep === 'view');

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#080b12] text-slate-100 lg:h-screen lg:overflow-hidden">
      <HeaderBar
        movies={allMovies}
        walletBalance={walletBalance}
        selectedCityId={selectedCityId}
        selectedVenue={selectedVenue}
        selectedMovie={selectedMovie}
        showDates={showDates}
        selectedDateId={selectedDateId}
        selectedShowtime={selectedShowtime}
        activeStep={activeStep}
        isBoxOfficeOpen={isBoxOfficeOpen}
        hasConfirmedTicket={Boolean(confirmedTicket)}
        bookingsCount={bookingsHistory.length}
        cloudUserEmail={cloudUser?.email ?? null}
        holdRemainingSeconds={holdRemainingSeconds}
        onSelectCity={handleSelectCity}
        onSelectVenue={handleSelectVenue}
        onSelectMovie={handleSelectMovie}
        onSelectDate={handleSelectDate}
        onSelectShowtime={handleSelectShowtime}
        onSelectStep={handleSelectStep}
        onToggleBoxOffice={() => setIsBoxOfficeOpen((open) => !open)}
        onOpenMyBookings={() => setIsMyBookingsOpen(true)}
        onOpenConcierge={() => setIsConciergeOpen(true)}
        onOpenGuide={handleOpenGuide}
        onToggleCloudSignIn={handleToggleCloudSignIn}
      />

      {isBoxOfficeOpen && (
        <BoxOfficeView
          bookings={bookingsHistory}
          bookedByShowtime={bookedExtraByShowtime}
          customMovies={customMovies}
          onScanTicket={handleGateScan}
          onPublishMovie={handlePublishMovie}
          onJumpToMovie={(movieId) => {
            handleSelectMovie(movieId);
            setIsBoxOfficeOpen(false);
            setActiveStep('time');
          }}
          onClose={() => setIsBoxOfficeOpen(false)}
        />
      )}

      {!isBoxOfficeOpen && activeStep === 'time' && (
        <TimeSelectionView
          movies={allMovies}
          selectedCityId={selectedCityId}
          selectedVenue={selectedVenue}
          selectedMovie={selectedMovie}
          showDates={showDates}
          selectedDateId={selectedDateId}
          selectedShowtime={selectedShowtime}
          bookedExtraByShowtime={bookedExtraByShowtime}
          reviewsByMovie={reviewsByMovie}
          watchlistMovieIds={watchlistMovieIds}
          onSelectCity={handleSelectCity}
          onSelectVenue={handleSelectVenue}
          onSelectMovie={handleSelectMovie}
          onSelectDate={handleSelectDate}
          onSelectShowtime={handleSelectShowtime}
          onWatchTrailerIn3D={(movie) => handleWatchTrailerIn3D(movie.id)}
          onOpenTrailer={(movie) => setTrailerMovie(movie)}
          onToggleWatchlist={handleToggleWatchlist}
          onContinueToSeats={() => {
            if (screenMode === 'trailer') setScreenMode('motion');
            setActiveStep('seat');
          }}
        />
      )}

      {show3DScene && (
        <main className="relative flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
          <div className="flex flex-col lg:relative lg:h-full lg:w-[70%] lg:flex-1">
            <div className="relative h-[320px] sm:h-[400px] lg:h-full lg:w-full">
              <AuditoriumCanvas
                movie={selectedMovie}
                allMovies={allMovies}
                seats={seats}
                selectedIds={selectedSeatIds}
                focusedSeatId={
                  selectedSeats.length > 0 ? selectedSeats[selectedSeats.length - 1].id : null
                }
                hoveredSeatId={hoveredSeatId}
                onToggleSeat={handleToggleSeat}
                onHoverSeatIdChange={setHoveredSeatId}
                onOpenSeatPov={openSeatPovForSeat}
                onSelectMovie={handleSelectMovie}
                isSeatViewStep={activeStep === 'view'}
                povSeat={activeStep === 'view' ? activePovSeat : null}
                reclineMode={reclineMode}
                screenMode={screenMode}
                povVersion={povVersion}
                trailerFocusVersion={trailerFocusVersion}
                onSelectScreenMode={setScreenMode}
                onExitTrailer={handleExitTrailer}
                onRecenterSeatView={() => setPovVersion((v) => v + 1)}
              />
              <OnboardingGuide
                isOpen={isOnboardingOpen}
                stepIndex={onboardingStep}
                isSeatViewStep={activeStep === 'view'}
                onStepChange={(idx) => setOnboardingStep(clampOnboardingStep(idx))}
                onDismiss={handleDismissOnboarding}
                onTrySeatPov={handleContinueToSeatView}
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
                clearActiveHold();
                setSelectedSeatIds([]);
                setLimitWarning(false);
              }}
              onOpenSeatPov={openSeatPovForSeat}
              onRecommendBestSeats={handleRecommendBestSeats}
              onContinueToSeatView={handleContinueToSeatView}
              onContinueToPreview={() => setActiveStep('preview')}
            />
          </div>
        </main>
      )}

      {!isBoxOfficeOpen && activeStep === 'preview' && (
        <PreviewCheckoutView
          venue={selectedVenue}
          movie={selectedMovie}
          dateLabel={selectedDate.label}
          showtime={selectedShowtime}
          selectedSeats={selectedSeats}
          reclineMode={reclineMode}
          addonQuantities={addonQuantities}
          promoCode={promoCode}
          promoError={promoError}
          refundShieldEnabled={refundShieldEnabled}
          holdRemainingSeconds={holdRemainingSeconds}
          summary={checkoutSummary}
          walletBalance={walletBalance}
          paymentProviderLabel={paymentProviderLabel}
          paymentMode={paymentMode}
          isSubmitting={isSubmittingBooking}
          bookingError={bookingError}
          onChangeAddonQty={handleChangeAddonQty}
          onApplyPromoCode={handleApplyPromoCode}
          onToggleRefundShield={setRefundShieldEnabled}
          onRemoveSeat={handleToggleSeat}
          onPreviewSeatView={handleContinueToSeatView}
          onBackToSeats={() => setActiveStep('seat')}
          onCreatePaymentOrder={handleCreatePaymentOrder}
          onVerifyPaymentOrder={handleVerifyPaymentOrder}
          onOpenConfirmedTicket={() => setActiveStep('ticket')}
        />
      )}

      {!isBoxOfficeOpen && activeStep === 'ticket' && (
        <TicketPassView
          ticket={confirmedTicket}
          movies={allMovies}
          onGoToPreview={() => setActiveStep('preview')}
          onBackTo3DHall={() => setActiveStep('seat')}
          onBookAnother={handleBookAnother}
          onOpenCancelModal={(ticket) => setCancelTargetTicket(ticket)}
          onOpenTransferModal={(ticket) => setTransferTargetTicket(ticket)}
          onOpenVerificationPage={handleOpenVerificationPage}
        />
      )}

      {/* Discreet Utility Footer */}
      <footer className="flex flex-none items-center justify-between border-t border-white/[0.06] bg-[#070a12] px-4 py-1.5 text-[11px] text-slate-500 print:hidden">
        <span>CineVerse 3D · Indian Multiplex Booking</span>
        <button
          type="button"
          data-testid="footer-admin-reset-btn"
          onClick={() => setIsAdminResetOpen(true)}
          className="text-slate-500 underline decoration-slate-700 underline-offset-2 transition-colors hover:text-rose-300"
        >
          Admin Reset
        </button>
      </footer>

      <MyBookingsModal
        isOpen={isMyBookingsOpen}
        bookings={bookingsHistory}
        walletBalance={walletBalance}
        walletTransactions={walletTransactions}
        cloudUserEmail={cloudUser?.email ?? null}
        onClose={() => setIsMyBookingsOpen(false)}
        onOpenTicket={(ticket) => {
          setIsBoxOfficeOpen(false);
          setConfirmedTicket(ticket);
          setActiveStep('ticket');
        }}
        onOpenCancelModal={(ticket) => setCancelTargetTicket(ticket)}
        onOpenTransferModal={(ticket) => setTransferTargetTicket(ticket)}
        onOpenVerificationPage={(bookingCode) => {
          setIsMyBookingsOpen(false);
          handleOpenVerificationPage(bookingCode);
        }}
        onClaimTransfer={handleClaimTransfer}
        onOpenAdminReset={() => setIsAdminResetOpen(true)}
      />

      <CancelRefundModal
        ticket={cancelTargetTicket}
        onClose={() => setCancelTargetTicket(null)}
        onConfirmCancel={handleConfirmCancelRefund}
      />

      <TransferTicketModal
        ticket={transferTargetTicket}
        onClose={() => setTransferTargetTicket(null)}
        onManageTransfer={handleManageTransfer}
        onClaimTransfer={handleClaimTransfer}
      />

      <TrailerModal
        movie={trailerMovie}
        reviews={trailerMovie ? (reviewsByMovie[trailerMovie.id] ?? []) : []}
        isWatchlisted={trailerMovie ? watchlistMovieIds.includes(trailerMovie.id) : false}
        bookings={bookingsHistory}
        onClose={() => setTrailerMovie(null)}
        onWatchTrailerIn3D={(movieId) => handleWatchTrailerIn3D(movieId)}
        onSelectAndBook={(movieId) => {
          handleSelectMovie(movieId);
          setIsBoxOfficeOpen(false);
          setScreenMode('motion');
          setActiveStep('seat');
        }}
        onToggleWatchlist={handleToggleWatchlist}
        onSubmitReview={handleSubmitReview}
      />

      <ConciergeDrawer
        isOpen={isConciergeOpen}
        cityId={selectedCityId}
        dateId={selectedDateId}
        onClose={() => setIsConciergeOpen(false)}
        onAsk={askAiConcierge}
        onApplyRecommendation={handleApplyConciergeRecommendation}
      />

      <AdminResetModal
        isOpen={isAdminResetOpen}
        onClose={() => setIsAdminResetOpen(false)}
        onConfirmReset={handleResetDemoSeats}
      />
    </div>
  );
}
