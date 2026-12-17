export type BookingStepId = 'time' | 'seat' | 'view' | 'preview' | 'ticket';

export interface BookingStep {
  id: BookingStepId;
  number: number;
  label: string;
  shortLabel: string;
}

export const BOOKING_STEPS: BookingStep[] = [
  { id: 'time', number: 1, label: '1. Time', shortLabel: 'Time' },
  { id: 'seat', number: 2, label: '2. Seat', shortLabel: 'Seat' },
  { id: 'view', number: 3, label: '3. View', shortLabel: 'View' },
  { id: 'preview', number: 4, label: '4. Preview', shortLabel: 'Preview' },
  { id: 'ticket', number: 5, label: '5. Ticket', shortLabel: 'Ticket' },
];

export interface VenueTierPricing {
  frontStandardLabel: string;
  frontStandardPrice: number;
  primeStandardLabel: string;
  primeStandardPrice: number;
  reclinerRowKLabel: string;
  reclinerRowKPrice: number;
  reclinerRowLLabel: string;
  reclinerRowLPrice: number;
  deckBannerText: string;
  legendReclinerLabel: string;
}

export interface VenueOption {
  id: string;
  name: string;
  shortName: string;
  hallName: string;
  specs: string;
  pricing: VenueTierPricing;
}

export const VENUES: VenueOption[] = [
  {
    id: 'city-classic',
    name: 'City Classic Cinema (Local Screen)',
    shortName: 'City Classic Cinema',
    hallName: 'Hall 01 • Grand Laser Dome',
    specs: 'Laser Projection · Dolby 7.1 · 204 Seats',
    pricing: {
      frontStandardLabel: 'Standard Front/Mid',
      frontStandardPrice: 250,
      primeStandardLabel: 'Standard Prime',
      primeStandardPrice: 300,
      reclinerRowKLabel: 'Recliner Seat',
      reclinerRowKPrice: 500,
      reclinerRowLLabel: 'Recliner Seat',
      reclinerRowLPrice: 500,
      deckBannerText: 'RECLINER DECK · ₹500',
      legendReclinerLabel: 'Recliner (₹500)',
    },
  },
  {
    id: 'pvr-luxe',
    name: 'PVR Luxe Lounge',
    shortName: 'PVR Luxe Lounge',
    hallName: 'Hall 01 • Grand Laser Dome',
    specs: 'Dual 4K Laser · Dolby Atmos · 204 Seats',
    pricing: {
      frontStandardLabel: 'Standard Seat',
      frontStandardPrice: 300,
      primeStandardLabel: 'Standard Seat',
      primeStandardPrice: 300,
      reclinerRowKLabel: 'Lounge Recliner',
      reclinerRowKPrice: 550,
      reclinerRowLLabel: 'Lounge Recliner+',
      reclinerRowLPrice: 600,
      deckBannerText: 'LOUNGE RECLINER DECK · ₹550 – ₹600',
      legendReclinerLabel: 'Lounge Recliner',
    },
  },
  {
    id: 'orion-imax-gold',
    name: 'Orion Mall IMAX & Gold Class',
    shortName: 'Orion Mall IMAX & Gold',
    hallName: 'Hall 01 • Grand Laser Dome',
    specs: 'IMAX 3D Laser · Gold Class · 204 Seats',
    pricing: {
      frontStandardLabel: 'Executive Seat',
      frontStandardPrice: 800,
      primeStandardLabel: 'Executive Seat',
      primeStandardPrice: 800,
      reclinerRowKLabel: 'Gold Recliner',
      reclinerRowKPrice: 1000,
      reclinerRowLLabel: 'Gold Recliner',
      reclinerRowLPrice: 1000,
      deckBannerText: 'GOLD RECLINER DECK · ₹1,000',
      legendReclinerLabel: 'Gold Recliner',
    },
  },
];

export type MoviePosterCode =
  | 'doomsday'
  | 'dune'
  | 'mysaa'
  | 'golmaal'
  | 'mahakali'
  | 'lovewar'
  | 'ramjanmabhoomi'
  | 'janaadesh';

export interface MovieOption {
  id: string;
  title: string;
  subtitle: string;
  format: string;
  rating: string;
  runtime: string;
  genre: string;
  languages: string[];
  director: string;
  tagline: string;
  synopsis: string;
  accentHex: string;
  secondaryHex: string;
  posterCode: MoviePosterCode;
}

export const MOVIES: MovieOption[] = [
  {
    id: 'avengers-doomsday',
    title: 'Avengers: Doomsday — IMAX 3D',
    subtitle: 'Avengers: Doomsday',
    format: 'IMAX 3D',
    rating: 'UA 13+',
    runtime: '2h 48m',
    genre: 'Action / Sci-Fi',
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'Anthony & Joe Russo',
    tagline: 'THE MULTIVERSE COLLIDES IN GRAND LASER 3D',
    synopsis:
      'Earth’s mightiest heroes reunite across fractured timelines when Victor von Doom unleashes a multiversal incursion.',
    accentHex: '#10b981',
    secondaryHex: '#06b6d4',
    posterCode: 'doomsday',
  },
  {
    id: 'dune-part-three',
    title: 'Dune: Part Three — 4DX / Laser',
    subtitle: 'Dune: Part Three',
    format: '4DX / Laser',
    rating: 'UA 13+',
    runtime: '2h 56m',
    genre: 'Sci-Fi / Adventure',
    languages: ['English', 'Hindi'],
    director: 'Denis Villeneuve',
    tagline: 'THE GOLDEN PATH DEMANDS ITS PRICE',
    synopsis:
      'Paul Atreides confronts the unforgiving fallout of his galactic jihad while a hidden conspiracy rises across Arrakis.',
    accentHex: '#f59e0b',
    secondaryHex: '#ea580c',
    posterCode: 'dune',
  },
  {
    id: 'mysaa',
    title: 'Mysaa — Action Thriller',
    subtitle: 'Mysaa',
    format: '2D / Dolby Atmos',
    rating: 'UA 16+',
    runtime: '2h 24m',
    genre: 'Action Thriller',
    languages: ['Telugu', 'Hindi', 'Tamil'],
    director: 'Ravindra Pulle',
    tagline: 'FEARLESS. UNBROKEN. UNSTOPPABLE.',
    synopsis:
      'A fierce tribal warrior-turned-protector takes on an entrenched syndicate in a high-octane battle for survival.',
    accentHex: '#f43f5e',
    secondaryHex: '#fb7185',
    posterCode: 'mysaa',
  },
  {
    id: 'golmaal-5',
    title: 'Golmaal 5 — Comedy',
    subtitle: 'Golmaal 5',
    format: '2D / Laser',
    rating: 'U',
    runtime: '2h 28m',
    genre: 'Comedy',
    languages: ['Hindi'],
    director: 'Rohit Shetty',
    tagline: 'FIVE TIMES THE CHAOS, NON-STOP LAUGHTER',
    synopsis:
      'Gopal and his mischievous crew accidentally inherit a haunted coastal mansion, sparking hilarious mistaken identities.',
    accentHex: '#eab308',
    secondaryHex: '#38bdf8',
    posterCode: 'golmaal',
  },
  {
    id: 'mahakali',
    title: 'Mahakali — Mythology / Fantasy',
    subtitle: 'Mahakali',
    format: 'IMAX 3D / Atmos',
    rating: 'UA 13+',
    runtime: '2h 38m',
    genre: 'Mythology / Fantasy',
    languages: ['Hindi', 'Telugu', 'Tamil', 'Kannada'],
    director: 'Puja Aparna Kolluru',
    tagline: 'WHEN DARKNESS REIGNS, DIVINE FURY AWAKENS',
    synopsis:
      'An epic mythological spectacle tracing the cosmic emergence of Goddess Mahakali to restore dharma across realms.',
    accentHex: '#d946ef',
    secondaryHex: '#f59e0b',
    posterCode: 'mahakali',
  },
  {
    id: 'love-and-war',
    title: 'Love & War — Drama / Romance',
    subtitle: 'Love & War',
    format: '2D / Dolby Atmos',
    rating: 'UA 13+',
    runtime: '2h 52m',
    genre: 'Drama / Romance',
    languages: ['Hindi'],
    director: 'Sanjay Leela Bhansali',
    tagline: 'HEARTS TORN BETWEEN DUTY AND DESIRE',
    synopsis:
      'Set against turbulent skies and grand ballrooms, two officers and a celebrated singer navigate love and sacrifice.',
    accentHex: '#fb7185',
    secondaryHex: '#f59e0b',
    posterCode: 'lovewar',
  },
  {
    id: 'shri-ram-janmabhoomi',
    title: 'Shri Ram Janmabhoomi — Historical Drama',
    subtitle: 'Shri Ram Janmabhoomi',
    format: '2D / Grand Laser',
    rating: 'U',
    runtime: '2h 30m',
    genre: 'Historical Drama',
    languages: ['Hindi', 'Tamil', 'Sanskrit'],
    director: 'Sanoj Mishra',
    tagline: 'CENTURIES OF FAITH, COURAGE AND DEVOTION',
    synopsis:
      'A sweeping historical chronicle portraying decades of cultural perseverance, devotion, and landmark moments in Ayodhya.',
    accentHex: '#f97316',
    secondaryHex: '#fbbf24',
    posterCode: 'ramjanmabhoomi',
  },
  {
    id: 'janaadesh',
    title: 'Janaadesh - The Broken Verdict — Political Thriller',
    subtitle: 'Janaadesh - The Broken Verdict',
    format: '2D / Dolby 7.1',
    rating: 'UA 16+',
    runtime: '2h 22m',
    genre: 'Courtroom / Political Thriller',
    languages: ['Hindi', 'Marathi'],
    director: 'Anubhav Sinha',
    tagline: 'ONE VERDICT CAN SHATTER AN EMPIRE',
    synopsis:
      'A principled public prosecutor uncovers buried election-rigging evidence that puts both his career and life on trial.',
    accentHex: '#6366f1',
    secondaryHex: '#38bdf8',
    posterCode: 'janaadesh',
  },
];

export interface ShowDateOption {
  id: string; // YYYY-MM-DD in local time
  dayIndex: number; // 0 = Today through 14 = 14 days ahead
  isToday: boolean;
  label: string;
  shortDay: string;
  dateNumber: string;
  monthShort: string;
  dateNum: string;
}

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const ROLLING_CALENDAR_DAYS = 15;

export function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Dynamically generates 15 consecutive local calendar days starting from baseDate
 * (Day 0 = Today through Day 14 = 14 days ahead). Never uses hardcoded dates.
 */
export function generateRollingShowDates(
  baseDate: Date = new Date(),
  daysCount: number = ROLLING_CALENDAR_DAYS,
): ShowDateOption[] {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const dates: ShowDateOption[] = [];

  for (let offset = 0; offset < daysCount; offset++) {
    const current = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    const shortDay = WEEKDAYS_SHORT[current.getDay()];
    const monthShort = MONTHS_SHORT[current.getMonth()];
    const dateNumber = String(current.getDate()).padStart(2, '0');
    const dateNum = `${monthShort} ${current.getDate()}`;
    const isToday = offset === 0;

    const label =
      offset === 0
        ? `Today · ${shortDay}, ${dateNum}`
        : offset === 1
          ? `Tomorrow · ${shortDay}, ${dateNum}`
          : `${shortDay}, ${dateNum}`;

    dates.push({
      id: getLocalDateKey(current),
      dayIndex: offset,
      isToday,
      label,
      shortDay,
      dateNumber,
      monthShort,
      dateNum,
    });
  }

  return dates;
}

export const SHOWTIMES = ['10:15 AM', '01:45 PM', '06:30 PM', '10:00 PM'] as const;
export type ShowtimeOption = (typeof SHOWTIMES)[number];
