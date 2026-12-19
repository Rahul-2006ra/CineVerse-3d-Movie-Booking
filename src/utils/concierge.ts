import { CITIES, SHOWTIMES, VENUES, type MovieOption, type ShowtimeOption } from '../data/movies.ts';
import { findBestAvailableSeats } from './cameraPresets.ts';
import {
  calculateBookingSummary,
  generateSeats,
  getShowtimeKey,
} from './seating.ts';

export interface ConciergeRecommendation {
  id: string;
  movieId: string;
  movieTitle: string;
  movieFormat: string;
  cityId: string;
  cityName: string;
  venueId: string;
  venueName: string;
  venueTier: string;
  dateId: string;
  showtime: ShowtimeOption;
  seatIds: string[];
  addonQuantities: Record<string, number>;
  addonsLabel: string | null;
  promoCode: string | null;
  estimatedTotal: number;
  reason: string;
  sightlineTip: string;
}

export interface ConciergeResponse {
  reply: string;
  source: 'gemini' | 'smart_matchmaker';
  recommendations: ConciergeRecommendation[];
}

export interface ConciergeParsedIntent {
  cityId: string;
  maxBudget: number | null;
  groupSize: 1 | 2 | 3 | 4;
  wantsSnacks: boolean;
  wantsRecliner: boolean;
  preferredShowtime: ShowtimeOption | null;
  genreKeyword: string | null;
  languageKeyword: string | null;
  formatKeyword: string | null;
}

export function parseConciergeQuery(query: string, defaultCityId: string = 'bengaluru'): ConciergeParsedIntent {
  const lower = (query || '').toLowerCase();

  let cityId = defaultCityId;
  for (const city of CITIES) {
    if (lower.includes(city.name.toLowerCase()) || lower.includes(city.id)) {
      cityId = city.id;
      break;
    }
  }
  if (lower.includes('bangalore') || lower.includes('blr')) cityId = 'bengaluru';
  if (lower.includes('delhi') || lower.includes('gurgaon') || lower.includes('ncr')) cityId = 'delhi-ncr';

  let maxBudget: number | null = null;
  const budgetMatch = /(?:under|below|within|max|budget|upto|up to)\s*(?:₹|rs\.?|inr)?\s*([\d,]{3,5})/i.exec(lower)
    ?? /(?:₹|rs\.?\s*)([\d,]{3,5})/i.exec(lower);
  if (budgetMatch) {
    const parsed = Number(budgetMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed >= 200 && parsed <= 20000) {
      maxBudget = parsed;
    }
  }

  let groupSize: 1 | 2 | 3 | 4 = 1;
  const ticketMatch = /\b([1-4])\s*(?:-|\s)?(?:ticket|tickets|seat|seats|people|person|friends|couple)\b/i.exec(lower);
  if (ticketMatch) {
    groupSize = Number(ticketMatch[1]) as 1 | 2 | 3 | 4;
  } else if (lower.includes('couple') || lower.includes('date') || lower.includes('pair') || lower.includes('two')) {
    groupSize = 2;
  } else if (lower.includes('family')) {
    groupSize = 4;
  } else if (lower.includes('combo') && !lower.includes('1 ')) {
    groupSize = 2;
  }

  const wantsSnacks = /\b(snack|snacks|popcorn|combo|food|nachos|coke|drink|drinks|f&b)\b/i.test(lower);
  const wantsRecliner = /\b(recliner|lounge|gold|luxury|vip|bed)\b/i.test(lower);

  let preferredShowtime: ShowtimeOption | null = null;
  if (/\b(morning|10:15|early)\b/i.test(lower)) preferredShowtime = '10:15 AM';
  else if (/\b(afternoon|matinee|1:45|lunch)\b/i.test(lower)) preferredShowtime = '01:45 PM';
  else if (/\b(late|night owl|10:00|10 pm)\b/i.test(lower)) preferredShowtime = '10:00 PM';
  else if (/\b(tonight|evening|6:30|prime)\b/i.test(lower)) preferredShowtime = '06:30 PM';

  const genres = ['sci-fi', 'action', 'comedy', 'thriller', 'mythology', 'romance', 'drama', 'historical', 'political'];
  const genreKeyword = genres.find((g) => lower.includes(g)) ?? null;

  const languages = ['hindi', 'kannada', 'telugu', 'tamil', 'english', 'marathi'];
  const languageKeyword = languages.find((l) => lower.includes(l)) ?? null;

  const formatKeyword = lower.includes('imax')
    ? 'imax'
    : lower.includes('4dx')
      ? '4dx'
      : lower.includes('atmos')
        ? 'atmos'
        : null;

  return {
    cityId,
    maxBudget,
    groupSize,
    wantsSnacks,
    wantsRecliner,
    preferredShowtime,
    genreKeyword,
    languageKeyword,
    formatKeyword,
  };
}

export function buildSmartConciergeRecommendations(params: {
  query: string;
  movies: MovieOption[];
  dateId: string;
  defaultCityId?: string;
  bookedByShowtime?: Record<string, string[]>;
}): ConciergeResponse {
  const { query, movies, dateId, defaultCityId = 'bengaluru', bookedByShowtime = {} } = params;
  const intent = parseConciergeQuery(query, defaultCityId);
  const cityVenues = VENUES.filter((v) => v.cityId === intent.cityId);
  const candidateVenues = cityVenues.length > 0 ? cityVenues : VENUES.slice(0, 3);
  const cityName = candidateVenues[0]?.cityName ?? 'Bengaluru';

  const scoredMovies = [...movies]
    .map((movie) => {
      let score = 10;
      const haystack = `${movie.title} ${movie.genre} ${movie.languages.join(' ')} ${movie.format} ${movie.synopsis}`.toLowerCase();
      if (intent.genreKeyword && haystack.includes(intent.genreKeyword)) score += 30;
      if (intent.languageKeyword && haystack.includes(intent.languageKeyword)) score += 25;
      if (intent.formatKeyword && haystack.includes(intent.formatKeyword)) score += 20;
      if (movie.isPartnerProgrammed) score += 8;
      if (query.toLowerCase().includes(movie.subtitle.toLowerCase())) score += 50;
      return { movie, score };
    })
    .sort((a, b) => b.score - a.score);

  const orderedVenues = [...candidateVenues].sort((a, b) => {
    if (intent.wantsRecliner) {
      return b.pricing.reclinerRowLPrice - a.pricing.reclinerRowLPrice;
    }
    if (intent.maxBudget && intent.maxBudget <= 650 && intent.groupSize === 1) {
      return a.pricing.frontStandardPrice - b.pricing.frontStandardPrice;
    }
    return a.pricing.frontStandardPrice - b.pricing.frontStandardPrice;
  });

  const recs: ConciergeRecommendation[] = [];
  const usedPairs = new Set<string>();

  for (const { movie } of scoredMovies) {
    if (recs.length >= 3) break;
    for (const venue of orderedVenues) {
      if (recs.length >= 3) break;
      const showtime: ShowtimeOption = intent.preferredShowtime ?? '06:30 PM';
      const pairKey = `${movie.id}::${venue.id}`;
      if (usedPairs.has(pairKey)) continue;

      const showKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);
      const extraBooked = new Set(bookedByShowtime[showKey] ?? []);
      const allSeats = generateSeats(venue.id, movie.id, dateId, showtime, extraBooked);

      const bestSeats = intent.wantsRecliner
        ? allSeats
            .filter((s) => !s.isBooked && s.tier === 'recliner' && s.block === 'center')
            .slice(0, intent.groupSize)
        : findBestAvailableSeats(
            allSeats,
            (intent.groupSize === 1 ? 2 : intent.groupSize) as 2 | 3 | 4,
          ).slice(0, intent.groupSize);

      const pickedSeats = bestSeats.length >= intent.groupSize
        ? bestSeats
        : allSeats.filter((s) => !s.isBooked && s.block === 'center').slice(0, intent.groupSize);

      if (pickedSeats.length === 0) continue;

      const addonQuantities: Record<string, number> = {};
      let addonsLabel: string | null = null;
      let promoCode: string | null = null;

      if (intent.wantsSnacks) {
        const comboCostWithPopcorn = calculateBookingSummary(
          pickedSeats,
          { 'salted-popcorn': 1 },
          'POPCORN50',
        );
        const comboCostWithBestseller = calculateBookingSummary(
          pickedSeats,
          { 'caramel-coke-combo': 1 },
          'POPCORN50',
        );
        if (!intent.maxBudget || comboCostWithBestseller.total <= intent.maxBudget) {
          addonQuantities['caramel-coke-combo'] = 1;
          addonsLabel = 'Caramel Popcorn & Coke Combo × 1';
          promoCode = 'POPCORN50';
        } else if (!intent.maxBudget || comboCostWithPopcorn.total <= intent.maxBudget) {
          addonQuantities['salted-popcorn'] = 1;
          addonsLabel = 'Classic Salted Popcorn × 1';
          promoCode = 'POPCORN50';
        } else {
          addonQuantities['salted-popcorn'] = 1;
          addonsLabel = 'Classic Salted Popcorn × 1';
          promoCode = 'POPCORN50';
        }
      }

      const summary = calculateBookingSummary(pickedSeats, addonQuantities, promoCode);
      if (intent.maxBudget && summary.total > intent.maxBudget) {
        // Try Classic tier or skip if there are still cheaper options
        if (venue.tierBadge !== 'Local Multiplex' && candidateVenues.some((v) => v.tierBadge === 'Local Multiplex')) {
          continue;
        }
      }

      usedPairs.add(pairKey);
      const seatIds = pickedSeats.map((s) => s.id);
      const withinBudgetNote =
        intent.maxBudget && summary.total <= intent.maxBudget
          ? `fits comfortably under your ₹${intent.maxBudget.toLocaleString('en-IN')} budget`
          : `best available center-axis match`;

      recs.push({
        id: `rec_${movie.id}_${venue.id}_${showtime.replace(/\s+/g, '')}`,
        movieId: movie.id,
        movieTitle: movie.title,
        movieFormat: movie.format,
        cityId: venue.cityId,
        cityName: venue.cityName,
        venueId: venue.id,
        venueName: venue.shortName,
        venueTier: venue.tierBadge,
        dateId,
        showtime,
        seatIds,
        addonQuantities,
        addonsLabel,
        promoCode,
        estimatedTotal: summary.total,
        reason: `${movie.genre} in ${movie.format} (${movie.languages[0]}) — ${withinBudgetNote}${promoCode ? ` using ${promoCode}` : ''}.`,
        sightlineTip: intent.wantsRecliner
          ? `Elevated ${seatIds.join(', ')} recliner deck gives unobstructed full-dome sightlines.`
          : `Center-block Row ${pickedSeats[0].row} (${seatIds.join(', ')}) aligns squarely with the acoustic & laser sweet spot.`,
      });
      break;
    }
  }

  // Fallback guarantee if strict budget filter eliminated all pairs
  if (recs.length === 0 && movies.length > 0 && orderedVenues.length > 0) {
    const movie = scoredMovies[0].movie;
    const venue = orderedVenues[0];
    const showtime: ShowtimeOption = intent.preferredShowtime ?? '06:30 PM';
    const showKey = getShowtimeKey(venue.id, movie.id, dateId, showtime);
    const allSeats = generateSeats(venue.id, movie.id, dateId, showtime, new Set(bookedByShowtime[showKey] ?? []));
    const best = findBestAvailableSeats(
      allSeats,
      (intent.groupSize === 1 ? 2 : intent.groupSize) as 2 | 3 | 4,
    ).slice(0, intent.groupSize);
    const addonQuantities: Record<string, number> = intent.wantsSnacks ? { 'salted-popcorn': 1 } : {};
    const promoCode = intent.wantsSnacks ? 'POPCORN50' : null;
    const summary = calculateBookingSummary(best, addonQuantities, promoCode);
    recs.push({
      id: `rec_fallback_${movie.id}`,
      movieId: movie.id,
      movieTitle: movie.title,
      movieFormat: movie.format,
      cityId: venue.cityId,
      cityName: venue.cityName,
      venueId: venue.id,
      venueName: venue.shortName,
      venueTier: venue.tierBadge,
      dateId,
      showtime,
      seatIds: best.map((s) => s.id),
      addonQuantities,
      addonsLabel: intent.wantsSnacks ? 'Classic Salted Popcorn × 1' : null,
      promoCode,
      estimatedTotal: summary.total,
      reason: `Closest budget-friendly ${movie.format} option in ${cityName}.`,
      sightlineTip: `Center-eye-level seats ${best.map((s) => s.id).join(', ')} minimize head tilt.`,
    });
  }

  const budgetText = intent.maxBudget ? ` under ₹${intent.maxBudget.toLocaleString('en-IN')}` : '';
  const reply =
    recs.length > 0
      ? `Here are ${recs.length} curated ${cityName} picks${budgetText} for ${intent.groupSize} ${intent.groupSize === 1 ? 'guest' : 'guests'}${intent.wantsSnacks ? ' with snacks & POPCORN50 savings' : ''}. Tap any plan to auto-select the show and highlight those center seats in 3D.`
      : `I couldn’t find an exact match for that request right now—try adjusting your budget or city.`;

  return {
    reply,
    source: 'smart_matchmaker',
    recommendations: recs,
  };
}
